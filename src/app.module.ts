import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';
import Redis from 'ioredis';

import configuration from './config/configuration';
import { RedisModule, REDIS_CLIENT } from './redis/redis.module';
import { RedisThrottlerStorage } from './redis/redis-throttler.storage';
import { AuthModule } from './auth/auth.module';
import { TasksModule } from './tasks/tasks.module';
import { UsersModule } from './users/users.module';
import { User } from './users/entities/user.entity';
import { Task } from './tasks/entities/task.entity';

@Module({
  imports: [
    // ── Config ──────────────────────────────────────────────────────
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
      envFilePath: '.env',
    }),

    // ── Database ─────────────────────────────────────────────────────
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (cfg: ConfigService) => ({
        type: 'postgres',
        host: cfg.get<string>('database.host'),
        port: cfg.get<number>('database.port'),
        username: cfg.get<string>('database.username'),
        password: cfg.get<string>('database.password'),
        database: cfg.get<string>('database.name'),
        entities: [User, Task],
        synchronize: cfg.get<boolean>('database.synchronize'),
        logging: cfg.get<boolean>('database.logging'),
        // Connection pool tuned for ~100 k req/day
        extra: {
          max: 20,
          min: 5,
          idleTimeoutMillis: 30_000,
          connectionTimeoutMillis: 10_000,
        },
      }),
    }),

    // ── Redis (global) ───────────────────────────────────────────────
    RedisModule,

    // ── Rate Limiting (Redis-backed, distributed) ─────────────────────
    ThrottlerModule.forRootAsync({
      imports: [RedisModule],
      inject: [REDIS_CLIENT, ConfigService],
      useFactory: (redisClient: Redis, cfg: ConfigService) => ({
        throttlers: [
          {
            name: 'short',
            ttl: cfg.get<number>('throttle.short.ttl'),
            limit: cfg.get<number>('throttle.short.limit'),
          },
          {
            name: 'daily',
            ttl: cfg.get<number>('throttle.daily.ttl'),
            limit: cfg.get<number>('throttle.daily.limit'),
          },
        ],
        storage: new RedisThrottlerStorage(redisClient),
      }),
    }),

    // ── Feature modules ───────────────────────────────────────────────
    AuthModule,
    TasksModule,
    UsersModule,
  ],
  providers: [
    // Apply rate limiting globally to every route
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
