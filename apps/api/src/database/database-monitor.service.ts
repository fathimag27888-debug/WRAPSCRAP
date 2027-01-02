import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { env } from '../config/env';
import { startLocalDatabase } from './database-recovery';

export interface DatabaseMonitorState {
  connected: boolean;
  checking: boolean;
  lastCheckAt: string | null;
  lastConnectedAt: string | null;
  lastError: string | null;
  recoveryAttempts: number;
  recoveryInProgress: boolean;
  lastRecoveryAt: string | null;
}

@Injectable()
export class DatabaseMonitorService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger('DatabaseMonitor');
  private readonly intervalMs = Number(process.env.DB_MONITOR_INTERVAL_MS || 15000);
  private timer: NodeJS.Timeout | null = null;
  private checking = false;
  private connected = false;
  private lastCheckAt: Date | null = null;
  private lastConnectedAt: Date | null = null;
  private lastError: string | null = null;
  private recoveryAttempts = 0;
  private recoveryInProgress = false;
  private lastRecoveryAt: Date | null = null;

  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  onModuleInit(): void {
    void this.runCheck();
    this.timer = setInterval(() => void this.runCheck(), this.intervalMs);
    this.timer.unref?.();
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  getState(): DatabaseMonitorState {
    return {
      connected: this.connected,
      checking: this.checking,
      lastCheckAt: this.lastCheckAt?.toISOString() ?? null,
      lastConnectedAt: this.lastConnectedAt?.toISOString() ?? null,
      lastError: this.lastError,
      recoveryAttempts: this.recoveryAttempts,
      recoveryInProgress: this.recoveryInProgress,
      lastRecoveryAt: this.lastRecoveryAt?.toISOString() ?? null,
    };
  }

  async runCheck(): Promise<boolean> {
    if (this.checking) return this.connected;
    this.checking = true;
    try {
      if (await this.ping()) {
        this.markConnected();
        return true;
      }
      const fixed = await this.recover();
      if (fixed) {
        this.markConnected();
        return true;
      }
      this.markDisconnected(this.lastError || 'Database ping failed');
      return false;
    } finally {
      this.checking = false;
    }
  }

  private async ping(): Promise<boolean> {
    try {
      if (!this.dataSource.isInitialized) {
        await this.dataSource.initialize();
      }
      await this.dataSource.query('SELECT 1');
      return true;
    } catch (error) {
      this.lastError = error instanceof Error ? error.message : String(error);
      return false;
    }
  }

  private async recover(): Promise<boolean> {
    if (this.recoveryInProgress) return false;
    this.recoveryInProgress = true;
    this.recoveryAttempts += 1;
    this.lastRecoveryAt = new Date();
    this.logger.warn('Database is not connected. Trying to recover...');

    try {
      // 1. Re-open the TypeORM connection pool.
      try {
        if (this.dataSource.isInitialized) {
          await this.dataSource.destroy();
        }
        await this.dataSource.initialize();
        await this.dataSource.query('SELECT 1');
        this.logger.log('Database connection restored by reconnecting.');
        return true;
      } catch (error) {
        this.lastError = error instanceof Error ? error.message : String(error);
      }

      // 2. Start local PostgreSQL container when the database is local.
      const started = await startLocalDatabase(env.databaseUrl);
      if (!started) {
        this.logger.error('Could not start local database container automatically.');
        return false;
      }
      this.logger.log('Started local PostgreSQL container. Waiting for it to accept connections...');

      for (let attempt = 0; attempt < 20; attempt += 1) {
        await new Promise((r) => setTimeout(r, 1500));
        try {
          if (!this.dataSource.isInitialized) {
            await this.dataSource.initialize();
          }
          await this.dataSource.query('SELECT 1');
          this.logger.log('Database connection restored after starting PostgreSQL.');
          return true;
        } catch (error) {
          this.lastError = error instanceof Error ? error.message : String(error);
        }
      }
      return false;
    } finally {
      this.recoveryInProgress = false;
      this.lastCheckAt = new Date();
    }
  }

  private markConnected(): void {
    const wasConnected = this.connected;
    this.connected = true;
    this.lastError = null;
    this.lastCheckAt = new Date();
    this.lastConnectedAt = this.lastCheckAt;
    if (!wasConnected) this.logger.log('Database is connected.');
  }

  private markDisconnected(error: string): void {
    const wasConnected = this.connected;
    this.connected = false;
    this.lastError = error;
    this.lastCheckAt = new Date();
    if (wasConnected) this.logger.error(`Database connection lost: ${error}`);
  }
}
