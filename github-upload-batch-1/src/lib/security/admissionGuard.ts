const EMAIL_COOLDOWN_MS = 15 * 60 * 1000;
const MAX_DAILY_EMAILS = 200;

const emailCooldownMap = new Map<string, number>();
let dailyCounter = { day: '', count: 0 };

function extractHostname(urlOrHost: string | null | undefined): string {
  if (!urlOrHost) return '';
  try {
    const parsed = urlOrHost.includes('://')
      ? new URL(urlOrHost)
      : new URL(`https://${urlOrHost}`);
    return parsed.hostname.toLowerCase();
  } catch {
    return '';
  }
}

export function isAllowedAdmissionOrigin(opts: {
  origin?: string | null;
  referer?: string | null;
  host?: string | null;
  secFetchSite?: string | null;
  isProduction?: boolean;
}): boolean {
  const isProd = opts.isProduction ?? process.env.NODE_ENV === 'production';
  const reqHost = extractHostname(opts.host);
  const siteHost = extractHostname(process.env.NEXT_PUBLIC_SITE_URL);
  const allowedHosts = new Set<string>([
    'publicschool.example.org',
    'www.publicschool.example.org',
    'localhost',
    '127.0.0.1',
  ]);
  if (siteHost) allowedHosts.add(siteHost);
  if (reqHost) allowedHosts.add(reqHost);

  const originHost = extractHostname(opts.origin);
  if (opts.origin) {
    return Boolean(originHost) && (allowedHosts.has(originHost) || originHost.endsWith('.vercel.app'));
  }

  const refererHost = extractHostname(opts.referer);
  if (opts.referer) {
    return Boolean(refererHost) && (allowedHosts.has(refererHost) || refererHost.endsWith('.vercel.app'));
  }

  if (opts.secFetchSite === 'same-origin') {
    return true;
  }

  return !isProd;
}

export function isBlockedRecipientEmail(email: string): boolean {
  const lower = email.trim().toLowerCase();
  const domain = lower.split('@')[1] || '';
  if (!domain) return true;
  // Prevent self-looping school domain sender addresses back onto themselves
  return domain === 'publicschool.example.org' || domain === 'publicschool.edu';
}

export function checkAndReserveEmailDispatch(
  email: string,
  nowMs: number = Date.now()
): { allowed: boolean; reason?: 'cooldown' | 'daily_cap' | 'blocked_domain' } {
  const cleanEmail = email.trim().toLowerCase();
  if (isBlockedRecipientEmail(cleanEmail)) {
    return { allowed: false, reason: 'blocked_domain' };
  }

  const lastSentAt = emailCooldownMap.get(cleanEmail) || 0;
  if (nowMs - lastSentAt < EMAIL_COOLDOWN_MS) {
    return { allowed: false, reason: 'cooldown' };
  }

  const today = new Date(nowMs).toISOString().slice(0, 10);
  if (dailyCounter.day !== today) {
    dailyCounter = { day: today, count: 0 };
  }
  if (dailyCounter.count >= MAX_DAILY_EMAILS) {
    return { allowed: false, reason: 'daily_cap' };
  }

  // Prune expired cooldown entries occasionally so map stays bounded
  if (emailCooldownMap.size > 500) {
    for (const [k, ts] of emailCooldownMap.entries()) {
      if (nowMs - ts >= EMAIL_COOLDOWN_MS) emailCooldownMap.delete(k);
    }
  }

  emailCooldownMap.set(cleanEmail, nowMs);
  dailyCounter.count += 1;
  return { allowed: true };
}

export function resetAdmissionGuardForTests(): void {
  emailCooldownMap.clear();
  dailyCounter = { day: '', count: 0 };
}
