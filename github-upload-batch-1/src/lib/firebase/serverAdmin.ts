import { createSign } from 'crypto';
import { firebaseConfig } from './config';

interface ServiceAccountCreds {
  projectId: string;
  clientEmail: string;
  privateKey: string;
}

let cachedToken: { token: string; expiresAt: number; cacheKey: string } | null = null;

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function normalizePrivateKey(rawKey: string): string {
  return rawKey.replace(/\\n/g, '\n').trim();
}

export function getServiceAccountCreds(): ServiceAccountCreds | null {
  const rawJsonEnv = process.env.FIREBASE_SERVICE_ACCOUNT_KEY?.trim();
  if (rawJsonEnv) {
    try {
      const jsonStr = rawJsonEnv.startsWith('{')
        ? rawJsonEnv
        : Buffer.from(rawJsonEnv, 'base64').toString('utf8');
      const parsed = JSON.parse(jsonStr);
      if (parsed?.client_email && parsed?.private_key) {
        return {
          projectId: String(
            process.env.FIREBASE_PROJECT_ID || parsed.project_id || firebaseConfig.projectId
          ).trim(),
          clientEmail: String(parsed.client_email).trim(),
          privateKey: normalizePrivateKey(String(parsed.private_key)),
        };
      }
    } catch (err) {
      console.warn('[serverAdmin] Failed to parse FIREBASE_SERVICE_ACCOUNT_KEY:', err);
    }
  }

  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim();
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.trim();
  if (clientEmail && privateKey) {
    return {
      projectId: String(process.env.FIREBASE_PROJECT_ID || firebaseConfig.projectId).trim(),
      clientEmail,
      privateKey: normalizePrivateKey(privateKey),
    };
  }

  return null;
}

export function isServiceAccountConfigured(): boolean {
  return getServiceAccountCreds() !== null;
}

export async function getServiceAccountAccessToken(): Promise<{
  accessToken: string;
  projectId: string;
} | null> {
  const creds = getServiceAccountCreds();
  if (!creds) return null;

  const cacheKey = `${creds.projectId}:${creds.clientEmail}`;
  const nowMs = Date.now();
  if (cachedToken && cachedToken.cacheKey === cacheKey && cachedToken.expiresAt - 60_000 > nowMs) {
    return { accessToken: cachedToken.token, projectId: creds.projectId };
  }

  try {
    const nowSec = Math.floor(nowMs / 1000);
    const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
    const claims = base64UrlEncode(
      JSON.stringify({
        iss: creds.clientEmail,
        scope:
          'https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/firebase.messaging https://www.googleapis.com/auth/identitytoolkit',
        aud: 'https://oauth2.googleapis.com/token',
        iat: nowSec,
        exp: nowSec + 3600,
      })
    );
    const signingInput = `${header}.${claims}`;
    const signer = createSign('RSA-SHA256');
    signer.update(signingInput);
    signer.end();
    const signature = base64UrlEncode(signer.sign(creds.privateKey));
    const jwt = `${signingInput}.${signature}`;

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion: jwt,
      }),
    });

    if (!tokenRes.ok) {
      const errText = await tokenRes.text().catch(() => '');
      console.warn('[serverAdmin] OAuth token exchange failed:', tokenRes.status, errText);
      return null;
    }

    const tokenJson = await tokenRes.json();
    if (!tokenJson?.access_token) return null;

    const expiresInSec = Number(tokenJson.expires_in) || 3600;
    cachedToken = {
      token: tokenJson.access_token,
      expiresAt: nowMs + expiresInSec * 1000,
      cacheKey,
    };

    return { accessToken: tokenJson.access_token, projectId: creds.projectId };
  } catch (err) {
    console.warn('[serverAdmin] Error minting Google access token:', err);
    return null;
  }
}

export function parseFirestoreValue(v: any): any {
  if (!v || typeof v !== 'object') return null;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('booleanValue' in v) return Boolean(v.booleanValue);
  if ('nullValue' in v) return null;
  if ('arrayValue' in v) {
    return (v.arrayValue.values || []).map(parseFirestoreValue);
  }
  if ('mapValue' in v) {
    const out: Record<string, any> = {};
    for (const [k, val] of Object.entries(v.mapValue.fields || {})) {
      out[k] = parseFirestoreValue(val);
    }
    return out;
  }
  return null;
}

export function parseFirestoreDoc(doc: any): Record<string, any> {
  const out: Record<string, any> = {};
  for (const [k, val] of Object.entries(doc?.fields || {})) {
    out[k] = parseFirestoreValue(val);
  }
  return out;
}

export async function getFirestoreDocWithToken(
  bearerToken: string,
  collectionId: string,
  docId: string,
  projectId: string = firebaseConfig.projectId
): Promise<Record<string, any> | null> {
  try {
    const res = await fetch(
      `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${collectionId}/${encodeURIComponent(docId)}`,
      { headers: { Authorization: `Bearer ${bearerToken}` } }
    );
    if (!res.ok) return null;
    const docJson = await res.json();
    return parseFirestoreDoc(docJson);
  } catch {
    return null;
  }
}

export function toFirestoreValue(v: any): Record<string, any> {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'string') return { stringValue: v };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') {
    if (Number.isInteger(v)) return { integerValue: String(v) };
    return { doubleValue: Number.isFinite(v) ? v : 0 };
  }
  if (Array.isArray(v)) {
    return { arrayValue: { values: v.filter((x) => x !== undefined).map(toFirestoreValue) } };
  }
  if (typeof v === 'object') {
    return { mapValue: { fields: toFirestoreFields(v) } };
  }
  return { stringValue: String(v) };
}

export function toFirestoreFields(obj: Record<string, any>): Record<string, any> {
  const fields: Record<string, any> = {};
  for (const [k, val] of Object.entries(obj || {})) {
    if (val === undefined) continue;
    fields[k] = toFirestoreValue(val);
  }
  return fields;
}

export async function runFirestoreQueryWithStatus(
  bearerToken: string,
  collectionId: string,
  fieldPath: string,
  value: string,
  extraBoolField?: { fieldPath: string; value: boolean },
  projectId: string = firebaseConfig.projectId
): Promise<{ ok: boolean; docs: Record<string, any>[] }> {
  try {
    const baseFilter = {
      fieldFilter: {
        field: { fieldPath },
        op: 'EQUAL',
        value: { stringValue: value },
      },
    };
    const where = extraBoolField
      ? {
          compositeFilter: {
            op: 'AND',
            filters: [
              baseFilter,
              {
                fieldFilter: {
                  field: { fieldPath: extraBoolField.fieldPath },
                  op: 'EQUAL',
                  value: { booleanValue: extraBoolField.value },
                },
              },
            ],
          },
        }
      : baseFilter;

    const res = await fetch(
      `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents:runQuery`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${bearerToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          structuredQuery: {
            from: [{ collectionId }],
            where,
          },
        }),
      }
    );
    if (!res.ok) return { ok: false, docs: [] };
    const rows = await res.json();
    if (!Array.isArray(rows)) return { ok: true, docs: [] };
    return {
      ok: true,
      docs: rows.filter((r: any) => r.document).map((r: any) => parseFirestoreDoc(r.document)),
    };
  } catch {
    return { ok: false, docs: [] };
  }
}

export async function runFirestoreQueryWithToken(
  bearerToken: string,
  collectionId: string,
  fieldPath: string,
  value: string,
  extraBoolField?: { fieldPath: string; value: boolean },
  projectId: string = firebaseConfig.projectId
): Promise<Record<string, any>[]> {
  const res = await runFirestoreQueryWithStatus(
    bearerToken,
    collectionId,
    fieldPath,
    value,
    extraBoolField,
    projectId
  );
  return res.docs;
}

export async function setFirestoreDocWithToken(
  bearerToken: string,
  collectionId: string,
  docId: string,
  data: Record<string, any>,
  projectId: string = firebaseConfig.projectId
): Promise<boolean> {
  try {
    const clean = JSON.parse(
      JSON.stringify({
        ...data,
        updatedAt: data.updatedAt || new Date().toISOString(),
      })
    );
    const res = await fetch(
      `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${collectionId}/${encodeURIComponent(docId)}`,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${bearerToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ fields: toFirestoreFields(clean) }),
      }
    );
    return res.ok;
  } catch {
    return false;
  }
}

export async function deleteFirestoreDocWithToken(
  bearerToken: string,
  collectionId: string,
  docId: string,
  projectId: string = firebaseConfig.projectId
): Promise<boolean> {
  try {
    const res = await fetch(
      `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${collectionId}/${encodeURIComponent(docId)}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${bearerToken}` },
      }
    );
    return res.ok;
  } catch {
    return false;
  }
}

export async function listFirestoreCollectionWithToken(
  bearerToken: string,
  collectionId: string,
  pageSize = 50,
  projectId: string = firebaseConfig.projectId
): Promise<{ ok: boolean; docs: Record<string, any>[] }> {
  try {
    const res = await fetch(
      `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${collectionId}?pageSize=${pageSize}`,
      {
        headers: bearerToken ? { Authorization: `Bearer ${bearerToken}` } : undefined,
        cache: 'no-store',
      }
    );
    if (!res.ok) return { ok: false, docs: [] };
    const json = await res.json();
    const rows = Array.isArray(json?.documents) ? json.documents : [];
    return {
      ok: true,
      docs: rows.map((d: any) => parseFirestoreDoc(d)),
    };
  } catch {
    return { ok: false, docs: [] };
  }
}

export function sanitizeFcmTopicSegment(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '') || 'default';
}

export async function sendFcmTopicNotification(opts: {
  topic: string;
  title: string;
  body: string;
  imageUrl?: string;
  data?: Record<string, string>;
}): Promise<{ sent: boolean; reason?: string }> {
  const adminAuth = await getServiceAccountAccessToken();
  if (!adminAuth) {
    return { sent: false, reason: 'service_account_not_configured' };
  }

  const cleanImg = (opts.imageUrl || '').trim();
  const validImageUrl =
    cleanImg.startsWith('https://') || cleanImg.startsWith('http://') ? cleanImg : undefined;

  try {
    const res = await fetch(
      `https://fcm.googleapis.com/v1/projects/${adminAuth.projectId}/messages:send`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${adminAuth.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: {
            topic: opts.topic,
            notification: {
              title: opts.title.slice(0, 120),
              body: opts.body.slice(0, 220),
              ...(validImageUrl ? { image: validImageUrl } : {}),
            },
            data: opts.data || {},
            android: {
              priority: 'HIGH',
              notification: {
                channel_id: 'mcs_notices',
                sound: 'default',
                ...(validImageUrl ? { image: validImageUrl } : {}),
              },
            },
          },
        }),
        signal: AbortSignal.timeout(8000),
      }
    );

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      console.warn('[fcm] topic push failed:', res.status, errText);
      return { sent: false, reason: `HTTP ${res.status}` };
    }
    return { sent: true };
  } catch (err) {
    console.warn('[fcm] topic push error:', err);
    return { sent: false, reason: 'network_error' };
  }
}

export async function lookupFirebaseAuthUserByEmail(email: string): Promise<{
  ok: boolean;
  user?: { localId: string; email: string; disabled?: boolean; customAttributes?: string };
}> {
  const adminAuth = await getServiceAccountAccessToken();
  if (!adminAuth) return { ok: false };
  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/projects/${adminAuth.projectId}/accounts:lookup`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${adminAuth.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email: [email.trim().toLowerCase()] }),
        signal: AbortSignal.timeout(8000),
      }
    );
    if (!res.ok) return { ok: false };
    const data = await res.json();
    const user = Array.isArray(data?.users) ? data.users[0] : undefined;
    return user ? { ok: true, user } : { ok: false };
  } catch {
    return { ok: false };
  }
}

export async function updateFirebaseAuthAdminUser(opts: {
  uid: string;
  role?: string;
  disabled?: boolean;
  password?: string;
}): Promise<{ ok: boolean; error?: string }> {
  const adminAuth = await getServiceAccountAccessToken();
  if (!adminAuth) {
    return { ok: false, error: 'FIREBASE_SERVICE_ACCOUNT_KEY is not configured on the server.' };
  }
  const payload: Record<string, any> = { localId: opts.uid };
  if (opts.role) {
    payload.customAttributes = JSON.stringify({ role: opts.role });
  }
  if (typeof opts.disabled === 'boolean') {
    payload.disableUser = opts.disabled;
  }
  if (opts.password) {
    payload.password = opts.password;
  }

  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/projects/${adminAuth.projectId}/accounts:update`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${adminAuth.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(8000),
      }
    );
    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      const msg = errJson?.error?.message || `HTTP ${res.status}`;
      return { ok: false, error: msg };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'Network error updating Firebase Auth user.' };
  }
}

export async function createFirebaseAuthAdminUser(opts: {
  email: string;
  password: string;
  displayName: string;
  role: string;
}): Promise<{ ok: boolean; uid?: string; error?: string; code?: string }> {
  const adminAuth = await getServiceAccountAccessToken();
  if (!adminAuth) {
    return {
      ok: false,
      code: 'NOT_CONFIGURED',
      error: 'FIREBASE_SERVICE_ACCOUNT_KEY is not configured on the server.',
    };
  }

  const cleanEmail = opts.email.trim().toLowerCase();
  try {
    const createRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/projects/${adminAuth.projectId}/accounts`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${adminAuth.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: cleanEmail,
          password: opts.password,
          displayName: opts.displayName.trim(),
          emailVerified: true,
          disabled: false,
        }),
        signal: AbortSignal.timeout(8000),
      }
    );

    const createJson = await createRes.json().catch(() => ({}));
    if (!createRes.ok) {
      const msg = String(createJson?.error?.message || `HTTP ${createRes.status}`);
      return { ok: false, code: msg, error: msg };
    }

    const uid = String(createJson?.localId || '');
    if (!uid) {
      return { ok: false, error: 'Firebase Auth did not return a user ID.' };
    }

    const claimRes = await updateFirebaseAuthAdminUser({ uid, role: opts.role });
    if (!claimRes.ok) {
      return { ok: false, error: `User created, but role claim failed: ${claimRes.error}` };
    }

    return { ok: true, uid };
  } catch {
    return { ok: false, error: 'Network error creating Firebase Auth user.' };
  }
}
