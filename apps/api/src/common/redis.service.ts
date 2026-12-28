import { Injectable } from '@nestjs/common';
import Redis from 'ioredis';
import { env } from '../config/env';

@Injectable()
export class RedisService {
  private client: Redis | null = null;
  private memory = new Map<string, { val: string; exp?: number }>();

  constructor() {
    if (env.redisUrl && env.nodeEnv !== 'test') {
      try {
        this.client = new Redis(env.redisUrl, { maxRetriesPerRequest: 1, lazyConnect: true });
        this.client.on('error', () => {
          // Graceful fallback to memory when Redis is unavailable locally
        });
      } catch {
        this.client = null;
      }
    }
  }

  async get(key: string): Promise<string | null> {
    if (this.client?.status === 'ready') return this.client.get(key);
    const entry = this.memory.get(key);
    if (!entry) return null;
    if (entry.exp && Date.now() > entry.exp) {
      this.memory.delete(key);
      return null;
    }
    return entry.val;
  }

  async set(key: string, val: string, ttlSec?: number): Promise<void> {
    if (this.client?.status === 'ready') {
      if (ttlSec) await this.client.set(key, val, 'EX', ttlSec);
      else await this.client.set(key, val);
      return;
    }
    this.memory.set(key, { val, exp: ttlSec ? Date.now() + ttlSec * 1000 : undefined });
  }

  async acquireLock(key: string, ttlMs = 5000): Promise<boolean> {
    if (this.client?.status === 'ready') {
      const ok = await this.client.set(key, '1', 'PX', ttlMs, 'NX');
      return ok === 'OK';
    }
    const existing = await this.get(key);
    if (existing) return false;
    await this.set(key, '1', Math.ceil(ttlMs / 1000));
    return true;
  }

  async releaseLock(key: string): Promise<void> {
    if (this.client?.status === 'ready') {
      await this.client.del(key);
      return;
    }
    this.memory.delete(key);
  }

  async incrWithTtl(key: string, ttlSec: number): Promise<number> {
    const curr = await this.get(key);
    const next = (curr ? Number(curr) : 0) + 1;
    await this.set(key, String(next), ttlSec);
    return next;
  }
}
