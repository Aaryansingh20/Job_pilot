type Bucket = {
  minuteTimestamps: number[];
  dayCount: number;
  dayStart: number;
};

export const AI_LIMITS = {
  maxPerMinute: 10,
  maxPerDay: 80,
  maxInputChars: 18_000,
  maxOutputTokens: 2500,
  maxFileBytes: 8 * 1024 * 1024,
} as const;

const globalBuckets = globalThis as unknown as {
  __jobPilotRateBuckets?: Map<string, Bucket>;
};

const buckets =
  globalBuckets.__jobPilotRateBuckets ?? new Map<string, Bucket>();
globalBuckets.__jobPilotRateBuckets = buckets;

export function getClientIdentifier(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "local";
  }
  return request.headers.get("x-real-ip") || "local";
}

export function checkAndConsumeRateLimit(clientId: string): {
  allowed: boolean;
  remainingMinute: number;
  remainingDay: number;
  retryAfterSeconds?: number;
  reason?: string;
} {
  const now = Date.now();
  const oneMinuteAgo = now - 60_000;
  const oneDayMs = 24 * 60 * 60_000;

  let bucket = buckets.get(clientId);
  if (!bucket) {
    bucket = { minuteTimestamps: [], dayCount: 0, dayStart: now };
    buckets.set(clientId, bucket);
  }

  if (now - bucket.dayStart >= oneDayMs) {
    bucket.dayCount = 0;
    bucket.dayStart = now;
  }

  bucket.minuteTimestamps = bucket.minuteTimestamps.filter(
    (ts) => ts > oneMinuteAgo
  );

  if (bucket.dayCount >= AI_LIMITS.maxPerDay) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((bucket.dayStart + oneDayMs - now) / 1000)
    );
    return {
      allowed: false,
      remainingMinute: 0,
      remainingDay: 0,
      retryAfterSeconds,
      reason: `Daily free-tier safety limit reached (${AI_LIMITS.maxPerDay} requests/day) to protect your API quota.`,
    };
  }

  if (bucket.minuteTimestamps.length >= AI_LIMITS.maxPerMinute) {
    const oldest = bucket.minuteTimestamps[0] ?? now;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + 60_000 - now) / 1000)
    );
    return {
      allowed: false,
      remainingMinute: 0,
      remainingDay: Math.max(0, AI_LIMITS.maxPerDay - bucket.dayCount),
      retryAfterSeconds,
      reason: `Rate limit reached (${AI_LIMITS.maxPerMinute} requests/minute). Please wait ${retryAfterSeconds}s.`,
    };
  }

  bucket.minuteTimestamps.push(now);
  bucket.dayCount += 1;

  return {
    allowed: true,
    remainingMinute: Math.max(
      0,
      AI_LIMITS.maxPerMinute - bucket.minuteTimestamps.length
    ),
    remainingDay: Math.max(0, AI_LIMITS.maxPerDay - bucket.dayCount),
  };
}
