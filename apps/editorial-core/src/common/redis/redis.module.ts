import { Global, Injectable, Logger, Module, OnModuleDestroy } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import Redis from "ioredis";
import type { Env } from "../config/env.schema";

@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private client: Redis | null = null;
  private readonly memory = new Map<string, { value: string; expiresAt: number }>();

  constructor(private readonly config: ConfigService<Env, true>) {}

  get isConnected(): boolean {
    return this.client?.status === "ready";
  }

  async getClient(): Promise<Redis | null> {
    if (this.client) return this.client;
    const url = this.config.get("REDIS_URL", { infer: true });
    const redis = new Redis(url, {
      maxRetriesPerRequest: 1,
      lazyConnect: true,
      connectTimeout: 2_000,
    });
    try {
      await redis.connect();
      this.client = redis;
      this.logger.log("Redis connected");
      return redis;
    } catch (err) {
      this.logger.warn(`Redis unavailable, using in-memory fallback: ${String(err)}`);
      await redis.quit().catch(() => undefined);
      return null;
    }
  }

  async set(key: string, value: string, ttlSeconds: number): Promise<void> {
    const client = await this.getClient();
    if (client) {
      await client.set(key, value, "EX", ttlSeconds);
      return;
    }
    this.memory.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });
  }

  async get(key: string): Promise<string | null> {
    const client = await this.getClient();
    if (client) {
      return client.get(key);
    }
    const entry = this.memory.get(key);
    if (!entry) return null;
    if (entry.expiresAt < Date.now()) {
      this.memory.delete(key);
      return null;
    }
    return entry.value;
  }

  async del(key: string): Promise<void> {
    const client = await this.getClient();
    if (client) {
      await client.del(key);
      return;
    }
    this.memory.delete(key);
  }

  async sadd(key: string, member: string, ttlSeconds: number): Promise<void> {
    const client = await this.getClient();
    if (client) {
      await client.sadd(key, member);
      await client.expire(key, ttlSeconds);
      return;
    }
    const existing = this.memory.get(key);
    const members = new Set(
      existing && existing.expiresAt > Date.now()
        ? existing.value.split(",").filter(Boolean)
        : [],
    );
    members.add(member);
    this.memory.set(key, {
      value: [...members].join(","),
      expiresAt: Date.now() + ttlSeconds * 1000,
    });
  }

  async smembers(key: string): Promise<string[]> {
    const client = await this.getClient();
    if (client) {
      return client.smembers(key);
    }
    const entry = this.memory.get(key);
    if (!entry || entry.expiresAt < Date.now()) return [];
    return entry.value.split(",").filter(Boolean);
  }

  async srem(key: string, member: string): Promise<void> {
    const client = await this.getClient();
    if (client) {
      await client.srem(key, member);
      return;
    }
    const entry = this.memory.get(key);
    if (!entry) return;
    const members = entry.value.split(",").filter((m) => m && m !== member);
    this.memory.set(key, { ...entry, value: members.join(",") });
  }

  async onModuleDestroy(): Promise<void> {
    if (this.client) {
      await this.client.quit();
    }
  }
}

@Global()
@Module({
  providers: [RedisService],
  exports: [RedisService],
})
export class RedisModule {}
