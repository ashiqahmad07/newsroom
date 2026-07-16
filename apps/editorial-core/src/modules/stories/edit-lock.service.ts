import {
  ConflictException,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";
import { RedisService } from "../../common/redis/redis.module";

const LOCK_TTL_SECONDS = 90;

export interface EditLockInfo {
  storyId: string;
  holderId: string;
  holderName: string;
  acquiredAt: string;
}

export interface PresenceInfo {
  storyId: string;
  editors: Array<{ staffId: string; displayName: string }>;
}

@Injectable()
export class EditLockService {
  constructor(private readonly redis: RedisService) {}

  private lockKey(storyId: string): string {
    return `story:lock:${storyId}`;
  }

  private presenceKey(storyId: string): string {
    return `story:presence:${storyId}`;
  }

  private livePresenceKey(storyId: string): string {
    return `live:presence:${storyId}`;
  }

  async acquireLock(
    storyId: string,
    staffId: string,
    displayName: string,
  ): Promise<EditLockInfo> {
    const key = this.lockKey(storyId);
    const existing = await this.redis.get(key);
    if (existing) {
      const parsed = JSON.parse(existing) as EditLockInfo;
      if (parsed.holderId !== staffId) {
        throw new ConflictException({
          message: "Story is locked by another editor",
          lock: parsed,
        });
      }
      await this.refreshLock(storyId, staffId, displayName);
      return parsed;
    }

    const lock: EditLockInfo = {
      storyId,
      holderId: staffId,
      holderName: displayName,
      acquiredAt: new Date().toISOString(),
    };
    await this.redis.set(key, JSON.stringify(lock), LOCK_TTL_SECONDS);
    await this.touchPresence(storyId, staffId, displayName);
    return lock;
  }

  async refreshLock(
    storyId: string,
    staffId: string,
    displayName: string,
  ): Promise<void> {
    const key = this.lockKey(storyId);
    const existing = await this.redis.get(key);
    if (!existing) {
      await this.acquireLock(storyId, staffId, displayName);
      return;
    }
    const parsed = JSON.parse(existing) as EditLockInfo;
    if (parsed.holderId !== staffId) {
      throw new ForbiddenException("Cannot refresh lock held by another editor");
    }
    parsed.acquiredAt = new Date().toISOString();
    await this.redis.set(key, JSON.stringify(parsed), LOCK_TTL_SECONDS);
    await this.touchPresence(storyId, staffId, displayName);
  }

  async releaseLock(storyId: string, staffId: string): Promise<void> {
    const key = this.lockKey(storyId);
    const existing = await this.redis.get(key);
    if (!existing) return;
    const parsed = JSON.parse(existing) as EditLockInfo;
    if (parsed.holderId === staffId) {
      await this.redis.del(key);
    }
    await this.redis.srem(this.presenceKey(storyId), `${staffId}|${parsed.holderName}`);
  }

  async releaseAll(storyId: string): Promise<void> {
    await this.redis.del(this.lockKey(storyId));
    await this.redis.del(this.presenceKey(storyId));
    await this.redis.del(this.livePresenceKey(storyId));
  }

  async assertLockHolder(storyId: string, staffId: string): Promise<void> {
    const key = this.lockKey(storyId);
    const existing = await this.redis.get(key);
    if (!existing) return;
    const parsed = JSON.parse(existing) as EditLockInfo;
    if (parsed.holderId !== staffId) {
      throw new ConflictException({
        message: "Story is locked by another editor",
        lock: parsed,
      });
    }
  }

  async getLock(storyId: string): Promise<EditLockInfo | null> {
    const raw = await this.redis.get(this.lockKey(storyId));
    return raw ? (JSON.parse(raw) as EditLockInfo) : null;
  }

  async getPresence(storyId: string): Promise<PresenceInfo> {
    const members = await this.redis.smembers(this.presenceKey(storyId));
    const editors = members.map((m) => {
      const [staffId, displayName] = m.split("|");
      return { staffId: staffId ?? m, displayName: displayName ?? "Editor" };
    });
    return { storyId, editors };
  }

  private async touchPresence(
    storyId: string,
    staffId: string,
    displayName: string,
  ): Promise<void> {
    await this.redis.sadd(this.presenceKey(storyId), `${staffId}|${displayName}`, LOCK_TTL_SECONDS);
  }

  /** Multi-reporter presence for the live-blog composer (separate from story edit lock). */
  async touchLivePresence(
    storyId: string,
    staffId: string,
    displayName: string,
  ): Promise<void> {
    await this.redis.sadd(
      this.livePresenceKey(storyId),
      `${staffId}|${displayName}`,
      LOCK_TTL_SECONDS,
    );
  }

  async getLivePresence(storyId: string): Promise<PresenceInfo> {
    const members = await this.redis.smembers(this.livePresenceKey(storyId));
    const editors = members.map((m) => {
      const [staffId, displayName] = m.split("|");
      return { staffId: staffId ?? m, displayName: displayName ?? "Reporter" };
    });
    return { storyId, editors };
  }
}
