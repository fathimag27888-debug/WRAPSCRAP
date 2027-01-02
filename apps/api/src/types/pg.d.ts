declare module 'pg' {
  export class Client {
    constructor(config?: { connectionString?: string; connectionTimeoutMillis?: number });
    connect(): Promise<void>;
    query(sql: string): Promise<unknown>;
    end(): Promise<void>;
  }
}
