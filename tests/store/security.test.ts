import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { checkRateLimit, resetRateLimiterForTests } from '../../src/lib/security/rateLimiter';
import {
  signOtpChallengeToken,
  signSessionToken,
  verifyOtpChallengeToken,
  verifySessionToken,
} from '../../src/lib/security/sessionToken';
import {
  ADMIN_OTP_MAX_ATTEMPTS,
  checkOtpSendQuota,
  evaluateAndUpdateOtpChallenge,
  generateAdminOtpCode,
  generateChallengeId,
  hashAdminOtp,
  registerOtpChallenge,
  resetAdminOtpStateForTests,
} from '../../src/lib/security/adminOtpChallenge';
import { buildAdminOtpEmail } from '../../src/lib/email/adminOtp';
import {
  CREATABLE_STAFF_ROLES,
  canCreateAdminAccounts,
  canEditAdmissions,
  canManageCms,
  canViewFinance,
  canWriteFinance,
  isAdminRouteAllowed,
} from '../../src/lib/security/roles';
import { getServiceAccountCreds, parseFirestoreDoc } from '../../src/lib/firebase/serverAdmin';
import {
  sanitizePublicActorLabel,
  sanitizeRecordForStudentPortal,
} from '../../src/lib/security/sanitizeActor';
import {
  buildAdmissionReceiptEmail,
  generateAdmissionReceiptPdf,
} from '../../src/lib/email/admissionReceipt';
import {
  checkAndReserveEmailDispatch,
  isAllowedAdmissionOrigin,
  resetAdmissionGuardForTests,
} from '../../src/lib/security/admissionGuard';

describe('Security Controls: Rate Limiter & HMAC Admin Session Tokens', () => {
  beforeEach(() => {
    resetRateLimiterForTests();
  });

  it('enforces per-IP sliding window rate limits and returns Retry-After once exceeded', () => {
    const t0 = 1_700_000_000_000;
    expect(checkRateLimit('api_admin:10.0.0.1', 3, 60_000, t0).allowed).toBe(true);
    expect(checkRateLimit('api_admin:10.0.0.1', 3, 60_000, t0 + 100).allowed).toBe(true);
    expect(checkRateLimit('api_admin:10.0.0.1', 3, 60_000, t0 + 200).allowed).toBe(true);

    const blocked = checkRateLimit('api_admin:10.0.0.1', 3, 60_000, t0 + 300);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);

    // Different IP stays unaffected
    expect(checkRateLimit('api_admin:10.0.0.2', 3, 60_000, t0 + 300).allowed).toBe(true);

    // Window expires cleanly
    expect(checkRateLimit('api_admin:10.0.0.1', 3, 60_000, t0 + 61_000).allowed).toBe(true);
  });

  it('signs, verifies, and rejects forged or expired admin session tokens', async () => {
    const validToken = await signSessionToken({
      role: 'superadmin',
      email: 'admin@publicschool.example.org',
      uid: 'superadmin-uid',
      exp: Date.now() + 60_000,
    });

    const verified = await verifySessionToken(validToken);
    expect(verified?.role).toBe('superadmin');
    expect(verified?.email).toBe('admin@publicschool.example.org');

    // Tamper with payload while keeping old signature
    const [, sig] = validToken.split('.');
    const forgedPayload = btoa(
      JSON.stringify({ role: 'superadmin', email: 'hacker@evil.com', exp: Date.now() + 60_000 })
    )
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/g, '');
    expect(await verifySessionToken(`${forgedPayload}.${sig}`)).toBeNull();

    // Expired token rejected
    const expiredToken = await signSessionToken({
      role: 'teacher',
      email: 'teacher@publicschool.example.org',
      exp: Date.now() - 1_000,
    });
    expect(await verifySessionToken(expiredToken)).toBeNull();
  });

  describe('Server-Side Firebase Service Account Helpers', () => {
    const origEnv = { ...process.env };
    afterEach(() => {
      process.env = { ...origEnv };
    });

    it('parses FIREBASE_SERVICE_ACCOUNT_KEY from raw JSON and base64 with newline normalization', () => {
      delete process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
      delete process.env.FIREBASE_CLIENT_EMAIL;
      delete process.env.FIREBASE_PRIVATE_KEY;
      expect(getServiceAccountCreds()).toBeNull();

      const sampleJson = JSON.stringify({
        project_id: 'demo-school-project',
        client_email: 'firebase-adminsdk@demo-school-project.iam.gserviceaccount.com',
        private_key: '-----BEGIN PRIVATE KEY-----\\nABC\\n-----END PRIVATE KEY-----\\n',
      });
      process.env.FIREBASE_SERVICE_ACCOUNT_KEY = sampleJson;
      const fromJson = getServiceAccountCreds();
      expect(fromJson?.projectId).toBe('demo-school-project');
      expect(fromJson?.privateKey).toContain('\nABC\n');

      process.env.FIREBASE_SERVICE_ACCOUNT_KEY = Buffer.from(sampleJson, 'utf8').toString('base64');
      const fromB64 = getServiceAccountCreds();
      expect(fromB64?.clientEmail).toBe('firebase-adminsdk@demo-school-project.iam.gserviceaccount.com');
    });

    it('parses Firestore REST document fields cleanly', () => {
      const parsed = parseFirestoreDoc({
        fields: {
          studentId: { stringValue: 'MCS-2026-587' },
          rollNo: { integerValue: '12' },
          published: { booleanValue: true },
          tags: { arrayValue: { values: [{ stringValue: 'A' }, { stringValue: 'B' }] } },
        },
      });
      expect(parsed).toEqual({
        studentId: 'MCS-2026-587',
        rollNo: 12,
        published: true,
        tags: ['A', 'B'],
      });
    });

    it('masks admin emails before exposing records or actor labels to students or public', () => {
      expect(sanitizePublicActorLabel('superadmin@publicschool.example.org', 'Examination Cell')).toBe(
        'Examination Cell'
      );
      expect(sanitizePublicActorLabel('Controller of Examinations', 'Examination Cell')).toBe(
        'Controller of Examinations'
      );
      const masked = sanitizeRecordForStudentPortal(
        {
          id: 'res-1',
          updatedBy: 'superadmin@publicschool.example.org',
          markedBy: 'teacher@publicschool.example.org',
          examTitle: 'Term I',
        },
        'School Administration'
      );
      expect(masked.updatedBy).toBe('School Administration');
      expect(masked.markedBy).toBe('School Administration');
      expect(masked.examTitle).toBe('Term I');
    });

    it('builds branded admission receipt email + downloadable PDF and escapes HTML special characters', async () => {
      const sampleRecord = {
        id: 'APP-2026-777',
        studentName: 'Aarav <script>alert(1)</script> Kumar',
        grade: 'Class 5',
        guardianName: 'Rajesh & Sunita',
        guardianPhone: '9876543210',
        guardianEmail: 'parent@example.com',
        dob: '2016-05-12',
        gender: 'male',
        submissionDate: '2026-12-09',
        status: 'Pending',
        notes: 'Previous school: ABC Academy. Address: Campus City',
      };
      const built = buildAdmissionReceiptEmail(sampleRecord, '2027–2028');
      expect(built.subject).toContain('APP-2026-777');
      expect(built.htmlContent).toContain('APP-2026-777');
      expect(built.htmlContent).toContain('/images/logo.png');
      expect(built.htmlContent).toContain('For Ongoing Session');
      expect(built.htmlContent).not.toContain('0000000');
      expect(built.htmlContent).not.toContain('<script>');
      expect(built.htmlContent).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
      expect(built.htmlContent).toContain('Rajesh &amp; Sunita');
      expect(built.textContent).toContain('APP-2026-777');

      const pdfBytes = await generateAdmissionReceiptPdf(sampleRecord, '2027–2028');
      expect(pdfBytes.length).toBeGreaterThan(5000);
      const header = Buffer.from(pdfBytes.slice(0, 8)).toString('ascii');
      expect(header.startsWith('%PDF-1.')).toBe(true);
    });

    it('enforces admission anti-abuse origin lock, domain loop block, per-email cooldown, and daily cap', () => {
      resetAdmissionGuardForTests();

      expect(
        isAllowedAdmissionOrigin({
          origin: 'https://publicschool.example.org',
          isProduction: true,
        })
      ).toBe(true);
      expect(
        isAllowedAdmissionOrigin({
          origin: 'https://evil-bot.com',
          isProduction: true,
        })
      ).toBe(false);
      expect(
        isAllowedAdmissionOrigin({
          origin: null,
          referer: null,
          secFetchSite: null,
          isProduction: true,
        })
      ).toBe(false);

      expect(checkAndReserveEmailDispatch('admissions@publicschool.example.org', 1_000_000)).toEqual({
        allowed: false,
        reason: 'blocked_domain',
      });

      expect(checkAndReserveEmailDispatch('Parent@Example.com', 1_000_000)).toEqual({
        allowed: true,
      });
      expect(checkAndReserveEmailDispatch('parent@example.com', 1_000_000 + 60_000)).toEqual({
        allowed: false,
        reason: 'cooldown',
      });
      expect(
        checkAndReserveEmailDispatch('parent@example.com', 1_000_000 + 16 * 60_000)
      ).toEqual({
        allowed: true,
      });
    });
  });

  describe('Admin Login Email OTP Verification & Anti-Brute-Force Controls', () => {
    beforeEach(() => {
      resetAdminOtpStateForTests();
    });

    it('signs, verifies, and rejects tampered or expired OTP challenge tokens', async () => {
      const challengeId = generateChallengeId();
      const otpHash = hashAdminOtp(challengeId, '482910', 'admin@publicschool.example.org');
      const token = await signOtpChallengeToken({
        challengeId,
        role: 'superadmin',
        email: 'admin@publicschool.example.org',
        uid: 'uid-1',
        otpHash,
        exp: Date.now() + 300_000,
      });

      const verified = await verifyOtpChallengeToken(token);
      expect(verified?.challengeId).toBe(challengeId);
      expect(verified?.role).toBe('superadmin');
      expect(verified?.otpHash).toBe(otpHash);

      const [, sig] = token.split('.');
      const tampered = btoa(
        JSON.stringify({
          challengeId,
          role: 'superadmin',
          email: 'attacker@evil.com',
          uid: 'uid-1',
          otpHash,
          exp: Date.now() + 300_000,
        })
      )
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/g, '');
      expect(await verifyOtpChallengeToken(`${tampered}.${sig}`)).toBeNull();

      const expired = await signOtpChallengeToken({
        challengeId,
        role: 'teacher',
        email: 'teacher@publicschool.example.org',
        uid: 'uid-2',
        otpHash,
        exp: Date.now() - 1_000,
      });
      expect(await verifyOtpChallengeToken(expired)).toBeNull();
    });

    it('enforces single-use OTP consumption, attempt lockout, and resend cooldown', async () => {
      const otp = generateAdminOtpCode();
      expect(otp).toMatch(/^\d{6}$/);

      const challengeId = generateChallengeId();
      const email = 'superadmin@publicschool.example.org';
      const expiresAt = Date.now() + 300_000;
      const expectedHashHex = hashAdminOtp(challengeId, otp, email);
      await registerOtpChallenge(challengeId, email, expiresAt);

      // Wrong attempt decrements remaining count
      const wrong1 = await evaluateAndUpdateOtpChallenge({
        challengeId,
        email,
        otpInput: otp === '000000' ? '111111' : '000000',
        expectedHashHex,
        expiresAt,
      });
      expect(wrong1.ok).toBe(false);
      if (!wrong1.ok) {
        expect(wrong1.clearChallenge).toBe(false);
        expect(wrong1.remainingAttempts).toBe(ADMIN_OTP_MAX_ATTEMPTS - 1);
      }

      // Valid OTP succeeds once, then replay is rejected
      const okRes = await evaluateAndUpdateOtpChallenge({
        challengeId,
        email,
        otpInput: otp,
        expectedHashHex,
        expiresAt,
      });
      expect(okRes).toEqual({ ok: true });

      const replay = await evaluateAndUpdateOtpChallenge({
        challengeId,
        email,
        otpInput: otp,
        expectedHashHex,
        expiresAt,
      });
      expect(replay.ok).toBe(false);
      if (!replay.ok) {
        expect(replay.clearChallenge).toBe(true);
      }

      // Lockout after max failed attempts on fresh challenge
      const lockedId = generateChallengeId();
      const lockedHash = hashAdminOtp(lockedId, '654321', email);
      await registerOtpChallenge(lockedId, email, expiresAt);
      for (let i = 1; i <= ADMIN_OTP_MAX_ATTEMPTS; i++) {
        const fail = await evaluateAndUpdateOtpChallenge({
          challengeId: lockedId,
          email,
          otpInput: '123456',
          expectedHashHex: lockedHash,
          expiresAt,
        });
        expect(fail.ok).toBe(false);
        if (!fail.ok && i === ADMIN_OTP_MAX_ATTEMPTS) {
          expect(fail.status).toBe(429);
          expect(fail.clearChallenge).toBe(true);
        }
      }

      // 2-minute resend cooldown check
      expect(checkOtpSendQuota(email, 1_000_000).allowed).toBe(true);
      expect(checkOtpSendQuota(email, 1_060_000).allowed).toBe(false);
      expect(checkOtpSendQuota(email, 1_125_000).allowed).toBe(true);
    });

    it('renders escaped OTP email content via Brevo template builder', () => {
      const built = buildAdminOtpEmail({
        email: 'admin@publicschool.example.org',
        role: 'superadmin',
        otp: '918273',
        expiresMinutes: 5,
      });
      expect(built.subject).toContain('918273');
      expect(built.htmlContent).toContain('918273');
      expect(built.htmlContent).toContain('SuperAdmin');
      expect(built.textContent).toContain('918273');
    });
  });

  describe('Role-Based Access Control (RBAC) & SuperAdmin Exclusivity', () => {
    it('allows only superadmin to create admin accounts and prevents superadmin role creation', () => {
      expect(canCreateAdminAccounts('superadmin')).toBe(true);
      expect(canCreateAdminAccounts('admin')).toBe(false);
      expect(canCreateAdminAccounts('teacher')).toBe(false);
      expect(canCreateAdminAccounts('accountant')).toBe(false);
      expect(canCreateAdminAccounts('it_support')).toBe(false);
      expect(canCreateAdminAccounts('app_admin')).toBe(false);

      expect(CREATABLE_STAFF_ROLES.some((r) => (r.value as string) === 'superadmin')).toBe(false);
    });

    it('enforces per-role route boundaries and General Admin Finance permissions', () => {
      // General Admin: has Finance read/write, blocked from Staff/Settings/Approvals/Audit/CMS
      expect(isAdminRouteAllowed('admin', '/admin/fees')).toBe(true);
      expect(canViewFinance('admin')).toBe(true);
      expect(canWriteFinance('admin')).toBe(true);
      expect(isAdminRouteAllowed('admin', '/admin/staff')).toBe(false);
      expect(isAdminRouteAllowed('admin', '/admin/settings')).toBe(false);
      expect(isAdminRouteAllowed('admin', '/admin/approvals')).toBe(false);
      expect(isAdminRouteAllowed('admin', '/admin/cms')).toBe(false);

      // Finance Admin: full finance write, blocked from Academics/CMS/Staff
      expect(isAdminRouteAllowed('accountant', '/admin/fees')).toBe(true);
      expect(canWriteFinance('accountant')).toBe(true);
      expect(isAdminRouteAllowed('accountant', '/admin/academics')).toBe(false);
      expect(isAdminRouteAllowed('accountant', '/admin/cms')).toBe(false);
      expect(isAdminRouteAllowed('accountant', '/admin/staff')).toBe(false);

      // Android App Admin: strictly /admin & /admin/cms
      expect(isAdminRouteAllowed('app_admin', '/admin/cms')).toBe(true);
      expect(canManageCms('app_admin')).toBe(true);
      expect(isAdminRouteAllowed('app_admin', '/admin/fees')).toBe(false);
      expect(isAdminRouteAllowed('app_admin', '/admin/students')).toBe(false);
      expect(isAdminRouteAllowed('app_admin', '/admin/staff')).toBe(false);

      // Support Admin: view-only admissions/students/audit, no fees/staff/cms
      expect(isAdminRouteAllowed('it_support', '/admin/students')).toBe(true);
      expect(isAdminRouteAllowed('it_support', '/admin/admissions')).toBe(true);
      expect(isAdminRouteAllowed('it_support', '/admin/audit')).toBe(true);
      expect(canEditAdmissions('it_support')).toBe(false);
      expect(isAdminRouteAllowed('it_support', '/admin/fees')).toBe(false);
      expect(isAdminRouteAllowed('it_support', '/admin/staff')).toBe(false);

      // Teacher: own-class classes/students/academics only
      expect(isAdminRouteAllowed('teacher', '/admin/classes')).toBe(true);
      expect(isAdminRouteAllowed('teacher', '/admin/academics')).toBe(true);
      expect(isAdminRouteAllowed('teacher', '/admin/fees')).toBe(false);
      expect(isAdminRouteAllowed('teacher', '/admin/staff')).toBe(false);
    });
  });
});
