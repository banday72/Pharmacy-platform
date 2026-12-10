import IORedis from "ioredis";
import { errorResponse } from "@/lib/http";

type LocalBucket = { count: number; expiresAt: number };
type RateLimitGlobal = typeof globalThis & {
  rateLimitRedis?: IORedis;
  localRateLimits?: Map<string, LocalBucket>;
};

const globalForRateLimit = globalThis as RateLimitGlobal;

const incrementScript =
  "local count = redis.call('INCR', KEYS[1]); if count == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[1]); end; return count";

export class RateLimitUnavailableError extends Error {
  constructor() {
    super("Rate limiting is unavailable. Configure REDIS_URL and verify the Redis connection.");
    this.name = "RateLimitUnavailableError";
  }
}

function restCredentials() {
  const url = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;
  if (!url || !token) return null;
  return { url: url.replace(/\/+$/, ""), token };
}

async function checkRestRateLimit(
  credentials: { url: string; token: string },
  key: string,
  limit: number,
  windowMs: number,
) {
  let response: Response;
  try {
    response = await fetch(credentials.url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${credentials.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(["EVAL", incrementScript, 1, key, String(windowMs)]),
      cache: "no-store",
    });
  } catch (error) {
    console.error(
      "Rate limit REST request failed.",
      error instanceof Error ? error.message : error,
    );
    throw new RateLimitUnavailableError();
  }

  if (!response.ok) {
    console.error(`Rate limit REST request failed with status ${response.status}.`);
    throw new RateLimitUnavailableError();
  }

  const body = (await response.json().catch(() => null)) as
    | { result?: unknown; error?: string }
    | null;
  const count = Number(body?.result);
  if (!body || body.error || !Number.isFinite(count)) {
    console.error("Rate limit REST response was invalid.", body?.error ?? "");
    throw new RateLimitUnavailableError();
  }
  return count <= limit;
}

async function checkRedisRateLimit(
  redisUrl: string,
  key: string,
  limit: number,
  windowMs: number,
) {
  const redis =
    globalForRateLimit.rateLimitRedis ??
    new IORedis(redisUrl, {
      maxRetriesPerRequest: 2,
      connectTimeout: 5000,
      enableOfflineQueue: false,
    });
  globalForRateLimit.rateLimitRedis = redis;

  try {
    if (redis.status !== "ready") await waitForRedisReady(redis);
    const count = await redis.eval(incrementScript, 1, key, String(windowMs));
    return Number(count) <= limit;
  } catch (error) {
    console.error(
      "Rate limit Redis command failed.",
      error instanceof Error ? error.message : error,
    );
    throw new RateLimitUnavailableError();
  }
}

function waitForRedisReady(redis: IORedis) {
  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error("Redis connection timed out."));
    }, 5000);

    function cleanup() {
      clearTimeout(timer);
      redis.off("ready", onReady);
      redis.off("error", onError);
    }
    function onReady() {
      cleanup();
      resolve();
    }
    function onError(error: Error) {
      cleanup();
      reject(error);
    }

    redis.once("ready", onReady);
    redis.once("error", onError);
  });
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

  const rest = restCredentials();
  if (rest) {
    try {
      return await checkRestRateLimit(rest, key, limit, windowMs);
    } catch (error) {
      if (!process.env.REDIS_URL) throw error;
      console.error("Falling back to REDIS_URL for rate limiting.");
    }
  }

  const redisUrl = process.env.REDIS_URL;
  if (redisUrl) return checkRedisRateLimit(redisUrl, key, limit, windowMs);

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
