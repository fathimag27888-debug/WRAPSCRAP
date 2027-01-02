import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { DatabaseMonitorService } from '../database/database-monitor.service';

export interface MonitoredError {
  id: string;
  at: string;
  source: string;
  message: string;
  name?: string;
  statusCode?: number;
  path?: string;
  method?: string;
  stack?: string;
  recovered: boolean;
  fix?: string;
}

const DB_ERROR_RE =
  /(ECONNREFUSED|ECONNRESET|ETIMEDOUT|ENOTFOUND|connection terminated|connection not established|driver not connected|QueryFailedError|timeout exceeded when trying to connect|the database system is starting up|Client has encountered a connection error|Cannot find module)/i;

@Injectable()
export class ErrorMonitorService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger('ErrorMonitor');
  private readonly errors: MonitoredError[] = [];
  private readonly intervalMs = Number(process.env.ERROR_MONITOR_INTERVAL_MS || 15000);
  private timer: NodeJS.Timeout | null = null;
  private totalErrors = 0;
  private autoRecoveries = 0;
  private lastErrorAt: Date | null = null;
  private lastRecoveryAt: Date | null = null;
  private lastRecoveryAction: string | null = null;
  private recovering = false;
  private processHandlersInstalled = false;

  constructor(private readonly databaseMonitor: DatabaseMonitorService) {}

  onModuleInit(): void {
    this.installProcessHandlers();
    this.timer = setInterval(() => void this.sweep(), this.intervalMs);
    this.timer.unref?.();
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  private installProcessHandlers(): void {
    if (this.processHandlersInstalled) return;
    this.processHandlersInstalled = true;

    process.on('unhandledRejection', (reason) => {
      this.record(reason, { source: 'unhandledRejection' });
    });
    process.on('uncaughtException', (error) => {
      this.record(error, { source: 'uncaughtException' });
      // Keep the API alive so the next request and the monitor can still run.
    });
  }

  record(
    error: unknown,
    context: { source: string; statusCode?: number; path?: string; method?: string },
  ): MonitoredError {
    const message =
      error instanceof Error
        ? error.message
        : typeof error === 'string'
          ? error
          : (() => {
              try {
                return JSON.stringify(error);
              } catch {
                return String(error);
              }
            })();
    const name = error instanceof Error ? error.name : undefined;
    const stack = error instanceof Error ? error.stack : undefined;

    const entry: MonitoredError = {
      id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      at: new Date().toISOString(),
      source: context.source,
      message: String(message || 'Unknown error').slice(0, 500),
      name,
      statusCode: context.statusCode,
      path: context.path,
      method: context.method,
      stack: stack?.split('\n').slice(0, 6).join('\n'),
      recovered: false,
    };

    this.errors.unshift(entry);
    if (this.errors.length > 100) this.errors.length = 100;
    this.totalErrors += 1;
    this.lastErrorAt = new Date();

    // Small 4xx errors (auth, validation) are expected API responses.
    if (!context.statusCode || context.statusCode >= 500) {
      this.logger.error(`[${entry.source}] ${entry.message}`);
    } else {
      this.logger.warn(`[${entry.source}] ${context.statusCode} ${entry.message}`);
    }

    if (this.isRecoverable(entry.message, context.statusCode)) {
      entry.fix = 'Triggered automatic recovery';
      void this.recoverNow('error detected').then((fixed) => {
        entry.recovered = fixed;
        entry.fix = fixed ? 'Fixed automatically: database is connected' : 'Recovery retry queued';
      });
    }

    return entry;
  }

  private isRecoverable(message: string, statusCode?: number): boolean {
    if (DB_ERROR_RE.test(message)) return true;
    // Transient 5xx issues often come from the database connection; re-check and recover it.
    return statusCode === 500 || statusCode === 503;
  }

  private async recoverNow(reason: string): Promise<boolean> {
    if (this.recovering) return false;
    this.recovering = true;
    try {
      this.lastRecoveryAt = new Date();
      this.lastRecoveryAction = `database check (${reason})`;
      const fixed = await this.databaseMonitor.runCheck();
      if (fixed) {
        this.autoRecoveries += 1;
        this.logger.log('Automatic recovery finished: database is connected.');
      }
      return fixed;
    } catch (error) {
      this.logger.error(`Automatic recovery failed: ${error instanceof Error ? error.message : String(error)}`);
      return false;
    } finally {
      this.recovering = false;
    }
  }

  /** Periodic sweep catches quiet problems and a stalled database monitor. */
  private async sweep(): Promise<void> {
    try {
      const state = this.databaseMonitor.getState();
      const lastCheckAt = state.lastCheckAt ? new Date(state.lastCheckAt).getTime() : 0;
      const stalled = lastCheckAt === 0 || Date.now() - lastCheckAt > this.intervalMs * 2;
      if (!state.connected) {
        await this.recoverNow('periodic monitor: database disconnected');
      } else if (stalled) {
        await this.recoverNow('periodic monitor: database monitor stalled');
      }
    } catch (error) {
      this.record(error, { source: 'monitor.sweep' });
    }
  }

  async runRecoveryNow(): Promise<boolean> {
    return this.recoverNow('manual request');
  }

  clear(): void {
    this.errors.length = 0;
    this.totalErrors = 0;
    this.lastErrorAt = null;
  }

  getState() {
    const db = this.databaseMonitor.getState();
    return {
      monitoring: true,
      intervalMs: this.intervalMs,
      databaseConnected: db.connected,
      totalErrors: this.totalErrors,
      recentErrorCount: this.errors.length,
      autoRecoveries: this.autoRecoveries,
      recovering: this.recovering,
      lastErrorAt: this.lastErrorAt?.toISOString() ?? null,
      lastRecoveryAt: this.lastRecoveryAt?.toISOString() ?? null,
      lastRecoveryAction: this.lastRecoveryAction,
      lastError: this.errors[0] ?? null,
      recentErrors: this.errors.slice(0, 20),
      uptimeSeconds: Math.round(process.uptime()),
    };
  }
}
