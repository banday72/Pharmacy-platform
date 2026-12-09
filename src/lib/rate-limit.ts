import IORedis from "ioredis";
import { errorResponse } from "@/lib/http";

type LocalBucket = { count: number; expiresAt: number };
type RateLimitGlobal = typeof globalThis & {
  rateLimitRedis?: IORedis;
  localRateLimits?: Map<string, LocalBucket>;
};

const globalForRateLimit = globalThis as RateLimitGlobal;

export class RateLimitUnavailableError extends Error {
  constructor() {
    super("Rate limiting is unavailable. Configure REDIS_URL and verify the Redis connection.");
    this.name = "RateLimitUnavailableError";
  }
}

export async function checkRateLimit(
  request: Request,
  name: string,
  limit: number,
  windowMs: number,
) {
  const address =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    request.headers.get("x-real-ip") ??
    "unknown";
  const key = `rate-limit:${name}:${address}`;
  const redisUrl = process.env.REDIS_URL;

  if (redisUrl) {
    try {
      const redis =
        globalForRateLimit.rateLimitRedis ??
        new IORedis(redisUrl, { maxRetriesPerRequest: 1, enableOfflineQueue: false });
      globalForRateLimit.rateLimitRedis = redis;
      const count = await redis.eval(
        "local count = redis.call('INCR', KEYS[1]); if count == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[1]); end; return count",
        1,
        key,
        String(windowMs),
      );
      return Number(count) <= limit;
    } catch {
      throw new RateLimitUnavailableError();
    }
  }

  if (process.env.NODE_ENV === "production") {
    throw new RateLimitUnavailableError();
  }

  const buckets = (globalForRateLimit.localRateLimits ??= new Map());
  const now = Date.now();
  const bucket = buckets.get(key);
  if (!bucket || bucket.expiresAt <= now) {
    buckets.set(key, { count: 1, expiresAt: now + windowMs });
    return true;
  }
  bucket.count += 1;
  return bucket.count <= limit;
}

export async function enforceRateLimit(
  request: Request,
  name: string,
  limit: number,
  windowMs: number,
  limitedMessage: string,
) {
  try {
    if (!(await checkRateLimit(request, name, limit, windowMs))) {
      return errorResponse(limitedMessage, 429);
    }
    return null;
  } catch (error) {
    if (error instanceof RateLimitUnavailableError) {
      return errorResponse(error.message, 503);
    }
    throw error;
  }
}
