import { createHash, randomInt, randomUUID, timingSafeEqual } from 'crypto';
import {
  deleteFirestoreDocWithToken,
  getFirestoreDocWithToken,
  getServiceAccountAccessToken,
  setFirestoreDocWithToken,
} from '../firebase/serverAdmin';

export const ADMIN_OTP_TTL_MS = 5 * 60 * 1000;
export const ADMIN_OTP_MAX_ATTEMPTS = 5;
const OTP_RESEND_COOLDOWN_MS = 2 * 60 * 1000;
const OTP_WINDOW_MS = 15 * 60 * 1000;
const OTP_MAX_SENDS_PER_WINDOW = 6;
const OTP_CHALLENGES_COLLECTION = 'admin_otp_challenges';

interface ChallengeState {
  email: string;
  expiresAt: number;
  attempts: number;
  used: boolean;
}

interface EmailThrottleState {
  timestamps: number[];
  lastSentAt: number;
}

const memoryChallenges = new Map<string, ChallengeState>();
const emailThrottle = new Map<string, EmailThrottleState>();

export function generateAdminOtpCode(): string {
  return String(randomInt(100000, 1000000));
}

export function generateChallengeId(): string {
  return randomUUID();
}

export function hashAdminOtp(challengeId: string, otp: string, email: string): string {
  return createHash('sha256')
    .update(`${challengeId}:${otp.trim()}:${email.trim().toLowerCase()}`)
    .digest('hex');
}

export function verifyOtpHashConstantTime(
  challengeId: string,
  otpInput: string,
  email: string,
  expectedHashHex: string
): boolean {
  const actualHex = hashAdminOtp(challengeId, otpInput, email);
  try {
    const a = Buffer.from(actualHex, 'hex');
    const b = Buffer.from(expectedHashHex, 'hex');
    if (a.length === 0 || a.length !== b.length) return false;
    return timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export function checkOtpSendQuota(
  email: string,
  now: number = Date.now()
): { allowed: boolean; retryAfterSeconds: number; reason?: string } {
  const key = email.trim().toLowerCase();
  const entry = emailThrottle.get(key) || { timestamps: [], lastSentAt: 0 };

  if (entry.lastSentAt > 0 && now - entry.lastSentAt < OTP_RESEND_COOLDOWN_MS) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((OTP_RESEND_COOLDOWN_MS - (now - entry.lastSentAt)) / 1000)
    );
    return {
      allowed: false,
      retryAfterSeconds,
      reason: `Please wait ${retryAfterSeconds}s before requesting another OTP.`,
    };
  }

  const activeWindow = entry.timestamps.filter((t) => now - t < OTP_WINDOW_MS);
  if (activeWindow.length >= OTP_MAX_SENDS_PER_WINDOW) {
    const oldest = activeWindow[0];
    const retryAfterSeconds = Math.max(1, Math.ceil((OTP_WINDOW_MS - (now - oldest)) / 1000));
    return {
      allowed: false,
      retryAfterSeconds,
      reason: 'Too many OTP requests for this email. Please try again in a few minutes.',
    };
  }

  activeWindow.push(now);
  emailThrottle.set(key, { timestamps: activeWindow, lastSentAt: now });
  return { allowed: true, retryAfterSeconds: 0 };
}

function pruneExpiredMemoryChallenges(now: number): void {
  if (memoryChallenges.size < 200) return;
  for (const [id, st] of memoryChallenges.entries()) {
    if (st.expiresAt < now || st.used) {
      memoryChallenges.delete(id);
    }
  }
}

export async function registerOtpChallenge(
  challengeId: string,
  email: string,
  expiresAt: number
): Promise<void> {
  const now = Date.now();
  pruneExpiredMemoryChallenges(now);
  const state: ChallengeState = {
    email: email.trim().toLowerCase(),
    expiresAt,
    attempts: 0,
    used: false,
  };
  memoryChallenges.set(challengeId, state);

  const adminAuth = await getServiceAccountAccessToken();
  if (adminAuth?.accessToken) {
    await setFirestoreDocWithToken(
      adminAuth.accessToken,
      OTP_CHALLENGES_COLLECTION,
      challengeId,
      state,
      adminAuth.projectId
    ).catch(() => {});
  }
}

export async function evaluateAndUpdateOtpChallenge(params: {
  challengeId: string;
  email: string;
  otpInput: string;
  expectedHashHex: string;
  expiresAt: number;
}): Promise<
  | { ok: true }
  | { ok: false; status: number; error: string; clearChallenge: boolean; remainingAttempts?: number }
> {
  const now = Date.now();
  if (params.expiresAt < now) {
    return {
      ok: false,
      status: 401,
      error: 'OTP expired. Please sign in again to receive a fresh code.',
      clearChallenge: true,
    };
  }

  const adminAuth = await getServiceAccountAccessToken();
  let state: ChallengeState | null = memoryChallenges.get(params.challengeId) || null;

  if (!state && adminAuth?.accessToken) {
    const remote = await getFirestoreDocWithToken(
      adminAuth.accessToken,
      OTP_CHALLENGES_COLLECTION,
      params.challengeId,
      adminAuth.projectId
    );
    if (remote) {
      state = {
        email: String(remote.email || ''),
        expiresAt: Number(remote.expiresAt || 0),
        attempts: Number(remote.attempts || 0),
        used: Boolean(remote.used),
      };
    }
  }

  if (state) {
    if (state.used) {
      return {
        ok: false,
        status: 401,
        error: 'This OTP has already been used or invalidated. Please request a new OTP.',
        clearChallenge: true,
      };
    }
    if (state.attempts >= ADMIN_OTP_MAX_ATTEMPTS) {
      return {
        ok: false,
        status: 429,
        error: 'Too many wrong OTP attempts. Please sign in again to request a new OTP.',
        clearChallenge: true,
      };
    }
  }

  const isMatch = verifyOtpHashConstantTime(
    params.challengeId,
    params.otpInput,
    params.email,
    params.expectedHashHex
  );

  if (!isMatch) {
    const nextAttempts = (state?.attempts ?? 0) + 1;
    const exhausted = nextAttempts >= ADMIN_OTP_MAX_ATTEMPTS;
    const updated: ChallengeState = {
      email: params.email.trim().toLowerCase(),
      expiresAt: params.expiresAt,
      attempts: nextAttempts,
      used: exhausted,
    };
    memoryChallenges.set(params.challengeId, updated);
    if (adminAuth?.accessToken) {
      await setFirestoreDocWithToken(
        adminAuth.accessToken,
        OTP_CHALLENGES_COLLECTION,
        params.challengeId,
        updated,
        adminAuth.projectId
      ).catch(() => {});
    }

    if (exhausted) {
      return {
        ok: false,
        status: 429,
        error: 'Too many wrong OTP attempts. Please sign in again to request a new OTP.',
        clearChallenge: true,
      };
    }

    const remaining = ADMIN_OTP_MAX_ATTEMPTS - nextAttempts;
    return {
      ok: false,
      status: 401,
      error: `Invalid OTP. ${remaining} ${remaining === 1 ? 'attempt' : 'attempts'} remaining.`,
      clearChallenge: false,
      remainingAttempts: remaining,
    };
  }

  // Success: mark consumed immediately so it cannot be replayed
  const consumed: ChallengeState = {
    email: params.email.trim().toLowerCase(),
    expiresAt: params.expiresAt,
    attempts: state?.attempts ?? 0,
    used: true,
  };
  memoryChallenges.set(params.challengeId, consumed);
  if (adminAuth?.accessToken) {
    void deleteFirestoreDocWithToken(
      adminAuth.accessToken,
      OTP_CHALLENGES_COLLECTION,
      params.challengeId,
      adminAuth.projectId
    ).catch(() => {});
  }

  return { ok: true };
}

export function resetAdminOtpStateForTests(): void {
  memoryChallenges.clear();
  emailThrottle.clear();
}
