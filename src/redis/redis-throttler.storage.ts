import Redis from 'ioredis';

/** Shape required by @nestjs/throttler ThrottlerStorage interface */
interface ThrottlerStorageRecord {
  totalHits: number;
  timeToExpire: number;
  isBlocked: boolean;
  timeToBlockExpire: number;
}

/**
 * Redis-backed throttler storage.
 * Instantiated directly (not via NestJS DI) inside ThrottlerModule.forRootAsync
 * so that the Redis singleton is injected through the factory function.
 * Structural typing keeps it compatible with ThrottlerStorage interface.
 */
export class RedisThrottlerStorage {
  constructor(private readonly redis: Redis) {}


  async increment(
    key: string,
    ttl: number,
    limit: number,
    blockDuration: number,
    throttlerName: string,
  ): Promise<ThrottlerStorageRecord> {
    const hitKey = `throttle:${throttlerName}:hit:${key}`;
    const blockKey = `throttle:${throttlerName}:block:${key}`;

    // Fast path: check if the client is already blocked
    const blockRemainingMs = await this.redis.pttl(blockKey);
    if (blockRemainingMs > 0) {
      const secs = Math.ceil(blockRemainingMs / 1000);
      return {
        totalHits: limit + 1,
        timeToExpire: secs,
        isBlocked: true,
        timeToBlockExpire: secs,
      };
    }

    // Atomic increment + TTL check via pipeline
    const [[, totalHits], [, remainingMs]] = (await this.redis
      .pipeline()
      .incr(hitKey)
      .pttl(hitKey)
      .exec()) as [[null, number], [null, number]];

    // Set expiry only on first hit (or if key has no TTL)
    if (totalHits === 1 || remainingMs === -1) {
      await this.redis.pexpire(hitKey, ttl);
    }

    const timeToExpire = Math.ceil(Math.max(remainingMs > 0 ? remainingMs : ttl, 0) / 1000);

    let isBlocked = false;
    let timeToBlockExpire = 0;

    if (totalHits > limit && blockDuration > 0) {
      await this.redis.set(blockKey, '1', 'PX', blockDuration);
      isBlocked = true;
      timeToBlockExpire = Math.ceil(blockDuration / 1000);
    }

    return { totalHits, timeToExpire, isBlocked, timeToBlockExpire };
  }
}
