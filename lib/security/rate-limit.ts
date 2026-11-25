import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { NextResponse } from "next/server";

type RateLimitPolicy = "comments" | "forgot-password-ip" | "forgot-password-email";

const policies = {
  comments: { limit: 5, window: "10 m" },
  "forgot-password-ip": { limit: 3, window: "15 m" },
  "forgot-password-email": { limit: 1, window: "1 h" },
} as const;

export class SecurityServiceUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SecurityServiceUnavailableError";
  }
}

let redis: Redis | undefined;
const limiters = new Map<RateLimitPolicy, ReturnType<typeof createLimiter>>();

function getRedis() {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (!url || !token) {
    throw new SecurityServiceUnavailableError(
      "Upstash Redis environment variables are not configured.",
    );
  }

  redis ??= new Redis({ url, token });
  return redis;
}

function createLimiter(policy: RateLimitPolicy) {
  const config = policies[policy];

  return new Ratelimit({
    redis: getRedis(),
    limiter: Ratelimit.slidingWindow(config.limit, config.window),
    prefix: `histora:${policy}`,
  });
}

function getLimiter(policy: RateLimitPolicy) {
  let limiter = limiters.get(policy);

  if (!limiter) {
    limiter = createLimiter(policy);
    limiters.set(policy, limiter);
  }

  return limiter;
}

function hashIdentifier(identifier: string) {
  const secret = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (!secret) {
    throw new SecurityServiceUnavailableError(
      "UPSTASH_REDIS_REST_TOKEN is not configured.",
    );
  }

  return createHmac("sha256", secret).update(identifier).digest("hex");
}

export function getClientIp(request: Request) {
  const candidate =
    request.headers.get("cf-connecting-ip") ??
    request.headers.get("x-real-ip");
  const ip = candidate?.trim();

  if (ip && isIP(ip)) {
    return ip;
  }

  if (process.env.NODE_ENV !== "production") {
    return "127.0.0.1";
  }

  throw new SecurityServiceUnavailableError(
    "A trusted client IP address was not provided by the deployment proxy.",
  );
}

export async function checkRateLimit(
  policy: RateLimitPolicy,
  identifier: string,
) {
  try {
    return await getLimiter(policy).limit(hashIdentifier(identifier));
  } catch (error) {
    if (error instanceof SecurityServiceUnavailableError) {
      throw error;
    }

    console.error("Rate limit service unavailable:", error);
    throw new SecurityServiceUnavailableError(
      "The rate limit service could not be reached.",
    );
  }
}

export function rateLimitResponse(resetAt: number) {
  const retryAfter = Math.max(1, Math.ceil((resetAt - Date.now()) / 1000));

  return NextResponse.json(
    { error: "Terlalu banyak permintaan. Silakan coba lagi nanti." },
    {
      status: 429,
      headers: { "Retry-After": String(retryAfter) },
    },
  );
}

export function securityUnavailableResponse() {
  return NextResponse.json(
    { error: "Layanan keamanan sementara tidak tersedia. Silakan coba lagi nanti." },
    { status: 503 },
  );
}
