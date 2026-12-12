// Edge- and Node-compatible HMAC-SHA256 signed session cookie helper

export interface AdminSessionPayload {
  role: string;
  email: string;
  uid?: string;
  exp: number;
}

export interface OtpChallengePayload {
  challengeId: string;
  role: string;
  email: string;
  uid: string;
  otpHash: string;
  exp: number;
}

const RUNTIME_EPHEMERAL_SECRET =
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? `${crypto.randomUUID()}-${crypto.randomUUID()}`
    : `${Date.now()}-${Math.random()}`;

function getSecret(): string {
  return (
    process.env.SESSION_SECRET ||
    process.env.MCS_SESSION_SECRET ||
    process.env.FIREBASE_SERVICE_ACCOUNT_KEY ||
    process.env.FIREBASE_PRIVATE_KEY ||
    (process.env.NODE_ENV !== 'production'
      ? 'local-dev-only-session-secret-not-for-prod'
      : RUNTIME_EPHEMERAL_SECRET)
  );
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(input: string): Uint8Array {
  const base64 = input.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function importHmacKey(): Promise<CryptoKey> {
  const enc = new TextEncoder().encode(getSecret());
  return crypto.subtle.importKey(
    'raw',
    enc,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

async function signHmacPayload<T extends object>(payload: T): Promise<string> {
  const payloadBytes = new TextEncoder().encode(JSON.stringify(payload));
  const payloadB64 = toBase64Url(payloadBytes);
  const key = await importHmacKey();
  const sigBuf = await crypto.subtle.sign(
    'HMAC',
    key,
    new TextEncoder().encode(payloadB64)
  );
  const sigB64 = toBase64Url(new Uint8Array(sigBuf));
  return `${payloadB64}.${sigB64}`;
}

async function verifyHmacPayload<T extends { exp: number }>(
  token: string | undefined | null
): Promise<T | null> {
  if (!token || !token.includes('.')) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;

  try {
    const key = await importHmacKey();
    const sigBytes = fromBase64Url(sigB64);
    const valid = await crypto.subtle.verify(
      'HMAC',
      key,
      sigBytes.buffer as ArrayBuffer,
      new TextEncoder().encode(payloadB64)
    );
    if (!valid) return null;

    const json = new TextDecoder().decode(fromBase64Url(payloadB64));
    const parsed = JSON.parse(json) as T;
    if (!parsed.exp || parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

/** Signs an admin/teacher session payload into a compact HMAC-protected token. */
export async function signSessionToken(payload: AdminSessionPayload): Promise<string> {
  return signHmacPayload(payload);
}

/** Verifies token signature and expiration; returns null if forged or expired. */
export async function verifySessionToken(
  token: string | undefined | null
): Promise<AdminSessionPayload | null> {
  const parsed = await verifyHmacPayload<AdminSessionPayload>(token);
  if (!parsed || !parsed.role || !parsed.email) return null;
  return parsed;
}

/** Signs a short-lived admin OTP challenge payload into an HMAC-protected token. */
export async function signOtpChallengeToken(payload: OtpChallengePayload): Promise<string> {
  return signHmacPayload(payload);
}

/** Verifies an admin OTP challenge token; returns null if forged or expired. */
export async function verifyOtpChallengeToken(
  token: string | undefined | null
): Promise<OtpChallengePayload | null> {
  const parsed = await verifyHmacPayload<OtpChallengePayload>(token);
  if (
    !parsed ||
    !parsed.challengeId ||
    !parsed.role ||
    !parsed.email ||
    !parsed.uid ||
    !parsed.otpHash
  ) {
    return null;
  }
  return parsed;
}
