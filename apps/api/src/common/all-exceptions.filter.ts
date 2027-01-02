import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { ErrorMonitorService } from './error-monitor.service';

/**
 * Catches every API error (even small 4xx errors), records it in the monitor,
 * and triggers automatic recovery when the error looks like a database or
 * connection problem.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  constructor(private readonly monitor: ErrorMonitorService) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse();
    const request = ctx.getRequest();

    const isHttp = exception instanceof HttpException;
    const status = isHttp ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;

    let message: string;
    let errorName: string | undefined;
    if (isHttp) {
      const body = exception.getResponse();
      if (typeof body === 'string') {
        message = body;
      } else {
        const obj = body as { message?: string | string[]; error?: string };
        message = Array.isArray(obj.message)
          ? obj.message.join(', ')
          : obj.message || exception.message;
        errorName = obj.error;
      }
    } else {
      message = exception instanceof Error ? exception.message : 'Internal server error';
    }

    const entry = this.monitor.record(exception, {
      source: status >= 500 ? 'api.5xx' : 'api.4xx',
      statusCode: status,
      path: request?.originalUrl || request?.url,
      method: request?.method,
    });

    if (response.headersSent) return;

    response.status(status).json({
      statusCode: status,
      message,
      ...(errorName ? { error: errorName } : {}),
      path: request?.originalUrl || request?.url,
      timestamp: new Date().toISOString(),
      recovered: entry.recovered,
    });
  }
}
