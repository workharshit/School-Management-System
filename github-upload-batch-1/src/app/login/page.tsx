'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import {
  signInWithEmailAndPassword,
  signOut,
  User as FirebaseUser,
} from 'firebase/auth';
import { auth } from '@/lib/firebase/config';
import { SchoolStore } from '@/lib/store/schoolData';
import { getDefaultAdminHome } from '@/lib/security/roles';

export default function LoginPage() {
  const router = useRouter();
  const [loginMode, setLoginMode] = useState<'student' | 'staff'>('student');

  // Student / Parent Portal Credentials
  const [studentIdInput, setStudentIdInput] = useState('');
  const [studentPassword, setStudentPassword] = useState('');

  // Staff & Admin Credentials
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [mfaWarning, setMfaWarning] = useState<string | null>(null);

  // Admin / Staff Email OTP Verification State
  const [otpStep, setOtpStep] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpTargetEmail, setOtpTargetEmail] = useState('');
  const [otpMaskedEmail, setOtpMaskedEmail] = useState('');
  const [otpDeliveryMode, setOtpDeliveryMode] = useState<'email' | 'dev_console'>('email');
  const [otpExpiresLeft, setOtpExpiresLeft] = useState(0);
  const [otpResendCooldown, setOtpResendCooldown] = useState(0);
  const [otpSuccessBanner, setOtpSuccessBanner] = useState<string | null>(null);
  const [pendingFbUser, setPendingFbUser] = useState<FirebaseUser | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('mode') === 'staff') {
        setLoginMode('staff');
      }
    }
  }, []);

  useEffect(() => {
    if (!otpStep) return;
    const timer = setInterval(() => {
      setOtpExpiresLeft((prev) => (prev > 0 ? prev - 1 : 0));
      setOtpResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [otpStep]);

  const formatCountdown = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const resetOtpFlow = async (shouldSignOut = false) => {
    setOtpStep(false);
    setOtpCode('');
    setOtpTargetEmail('');
    setOtpMaskedEmail('');
    setOtpDeliveryMode('email');
    setOtpExpiresLeft(0);
    setOtpResendCooldown(0);
    setOtpSuccessBanner(null);
    setPendingFbUser(null);
    if (shouldSignOut) {
      await signOut(auth).catch(() => {});
    }
  };

  const requestAdminOtpChallenge = async (user: FirebaseUser) => {
    try {
      const tokenResult = await user.getIdTokenResult(true);
      const idToken = await user.getIdToken();
      const claimRole = tokenResult.claims.role as string | undefined;
      const emailLower = (user.email || '').toLowerCase();

      const adminTierRoles = ['superadmin', 'admin', 'accountant', 'it_support'];
      if (claimRole && adminTierRoles.includes(claimRole)) {
        const enrolledFactors = (user as any).multiFactor?.enrolledFactors || [];
        if (
          enrolledFactors.length === 0 &&
          process.env.NEXT_PUBLIC_REQUIRE_MFA === 'true'
        ) {
          setMfaWarning(
            'MFA is mandatory for admin-tier accounts. Please enroll an MFA factor.'
          );
          setLoading(false);
          return;
        }
      }

      const res = await fetch('/api/auth/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'request_otp', idToken }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data?.ok) {
        if (res.status === 403) {
          await signOut(auth).catch(() => {});
        }
        setErrorMessage(
          data?.error ||
            'Access denied. This account is not authorized for the Staff & Admin portal.'
        );
        setLoading(false);
        return;
      }

      if (data.otpRequired) {
        setPendingFbUser(user);
        setOtpStep(true);
        setOtpCode('');
        setOtpTargetEmail(data.email || emailLower);
        setOtpMaskedEmail(data.maskedEmail || emailLower);
        setOtpDeliveryMode(data.delivery === 'dev_console' ? 'dev_console' : 'email');
        setOtpExpiresLeft(typeof data.expiresInSeconds === 'number' ? data.expiresInSeconds : 300);
        setOtpResendCooldown(120);
        setOtpSuccessBanner(
          data.delivery === 'dev_console'
            ? 'Localhost test mode: read the 6-digit OTP from your server terminal.'
            : `We sent a 6-digit verification code to ${data.maskedEmail || emailLower}.`
        );
        setLoading(false);
        return;
      }

      // Fallback if session already finalized
      const resolvedRole = data.role || claimRole;
      if (resolvedRole) {
        SchoolStore.setActiveAdminSession(resolvedRole, data.email || emailLower);
        router.push(getDefaultAdminHome(resolvedRole));
      }
    } catch (err: any) {
      console.error(err);
      setErrorMessage(err?.message || 'Failed to initiate admin verification.');
      setLoading(false);
    }
  };

  const handleStudentLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setMfaWarning(null);
    setLoading(true);

    const cleanId = studentIdInput.trim().toUpperCase();
    let apiStatus = 0;
    let apiError: string | undefined;
    try {
      const apiRes = await fetch('/api/portal/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ studentId: cleanId, password: studentPassword }),
      });
      apiStatus = apiRes.status;
      if (apiRes.ok) {
        const apiData = await apiRes.json().catch(() => null);
        if (typeof window !== 'undefined') {
          if (apiData?.student?.studentId) {
            SchoolStore.replaceStudentPortalData(cleanId, { student: apiData.student });
          }
          localStorage.setItem('mcs_portal_student_id', cleanId);
          window.dispatchEvent(new Event('mcs_portal_session_change'));
        }
        router.push('/portal');
        return;
      }
      if (apiRes.status === 429) {
        const errJson = await apiRes.json().catch(() => ({}));
        setErrorMessage(errJson.error || 'Too many attempts. Please wait.');
        setLoading(false);
        return;
      }
      if (apiRes.status === 401) {
        const errJson = await apiRes.json().catch(() => ({}));
        apiError = errJson.error;
      }
    } catch {
      // fall through to local check if server cache not yet populated
    }

    const res = SchoolStore.authenticateStudent(studentIdInput, studentPassword);
    if (!res.ok) {
      setErrorMessage(
        apiStatus === 401
          ? apiError || 'Invalid Student ID or password. If newly enrolled, ask your school admin to sync your profile.'
          : res.error || 'Invalid Student ID or password.'
      );
      setLoading(false);
      return;
    }

    router.push('/portal');
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setMfaWarning(null);
    setLoading(true);

    const cleanEmail = email.trim().toLowerCase();

    try {
      const userCredential = await signInWithEmailAndPassword(auth, cleanEmail, password);
      await requestAdminOtpChallenge(userCredential.user);
    } catch (err: any) {
      if (
        err.code === 'auth/invalid-credential' ||
        err.code === 'auth/wrong-password' ||
        err.code === 'auth/user-not-found'
      ) {
        setErrorMessage('Invalid email or password.');
      } else if (err.code === 'auth/too-many-requests') {
        setErrorMessage('Account temporarily locked due to failed attempts. Try again later.');
      } else {
        setErrorMessage(err.message || 'Authentication error.');
      }
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setMfaWarning(null);

    const cleanOtp = otpCode.replace(/\D/g, '').slice(0, 6);
    if (cleanOtp.length !== 6) {
      setErrorMessage('Please enter the 6-digit OTP code sent to your email.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'verify_otp', otp: cleanOtp }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data?.ok) {
        setErrorMessage(data?.error || 'Invalid OTP code.');
        if (data?.clearChallenge) {
          await resetOtpFlow(true);
        }
        setLoading(false);
        return;
      }

      const resolvedRole = String(data.role || '');
      const resolvedEmail = String(data.email || otpTargetEmail || email.trim().toLowerCase());
      if (resolvedEmail && resolvedRole) {
        SchoolStore.setActiveAdminSession(resolvedRole, resolvedEmail);
      }
      router.push(getDefaultAdminHome(resolvedRole));
    } catch {
      setErrorMessage('Network error while verifying OTP. Please try again.');
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (otpResendCooldown > 0 || loading) return;
    setErrorMessage(null);
    setMfaWarning(null);
    const activeUser = pendingFbUser || auth.currentUser;
    if (!activeUser) {
      setErrorMessage('Session expired. Please enter your email and password again.');
      await resetOtpFlow(true);
      return;
    }
    setLoading(true);
    await requestAdminOtpChallenge(activeUser);
  };

  return (
    <div className="min-h-[82vh] flex items-center justify-center py-12 px-4 sm:px-6 bg-[#F5F5F7]">
      <div className="max-w-md w-full space-y-6 bg-white/95 backdrop-blur-2xl p-8 rounded-[28px] border border-black/[0.06] shadow-[0_20px_50px_rgba(15,23,42,0.06)]">
        {/* Header with Official Logo */}
        <div className="text-center space-y-2 flex flex-col items-center">
          <div className="relative w-16 h-16 rounded-full overflow-hidden bg-white p-1 border border-black/[0.08] shadow-xs mb-1">
            <Image
              src="/images/logo.png"
              alt="Public School Emblem"
              fill
              sizes="64px"
              className="object-contain p-0.5"
              priority
            />
          </div>
          <h1 className="text-2xl font-semibold text-[#1D1D1F] tracking-tight">
            Public School
          </h1>
          <p className="text-xs text-[#6E6E73] font-medium">
            {loginMode === 'student'
              ? 'Enter your private Student ID & portal password'
              : 'Class Teachers & Staff Portal'}
          </p>
        </div>

        {/* Apple-style Segmented Mode Control */}
        <div className="p-1 bg-[#F5F5F7] rounded-2xl grid grid-cols-2 gap-1">
          <button
            type="button"
            onClick={() => {
              setLoginMode('student');
              setErrorMessage(null);
              setMfaWarning(null);
              void resetOtpFlow(false);
            }}
            className={`py-2 px-3 rounded-xl text-xs font-semibold transition-all ${
              loginMode === 'student'
                ? 'bg-white text-[#1D1D1F] shadow-2xs'
                : 'text-[#6E6E73] hover:text-[#1D1D1F]'
            }`}
          >
            Student / Parent
          </button>
          <button
            type="button"
            onClick={() => {
              setLoginMode('staff');
              setErrorMessage(null);
              setMfaWarning(null);
            }}
            className={`py-2 px-3 rounded-xl text-xs font-semibold transition-all ${
              loginMode === 'staff'
                ? 'bg-white text-[#1D1D1F] shadow-2xs'
                : 'text-[#6E6E73] hover:text-[#1D1D1F]'
            }`}
          >
            Teacher &amp; Admin
          </button>
        </div>

        {/* Alerts */}
        {errorMessage && (
          <div role="alert" className="p-3.5 bg-rose-50 border border-rose-200 rounded-2xl text-rose-900 text-xs font-medium">
            {errorMessage}
          </div>
        )}

        {mfaWarning && (
          <div role="alert" className="p-4 bg-amber-50 border border-amber-200 rounded-2xl text-amber-900 text-xs">
            <p className="font-medium leading-relaxed">{mfaWarning}</p>
          </div>
        )}

        {loginMode === 'student' ? (
          <form onSubmit={handleStudentLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#1D1D1F] mb-1.5" htmlFor="student-id-input">
                Student ID
              </label>
              <input
                id="student-id-input"
                type="text"
                value={studentIdInput}
                onChange={(e) => setStudentIdInput(e.target.value)}
                required
                placeholder={`e.g. MCS-${new Date().getFullYear()}-123`}
                className="w-full px-4 py-3 rounded-2xl border border-black/10 bg-[#F5F5F7] text-sm font-mono uppercase text-[#1D1D1F] focus:bg-white focus:border-[#0071E3] outline-none transition-all"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1D1D1F] mb-1.5" htmlFor="student-password-input">
                Portal Password
              </label>
              <input
                id="student-password-input"
                type="password"
                value={studentPassword}
                onChange={(e) => setStudentPassword(e.target.value)}
                required
                placeholder="Enter private password"
                className="w-full px-4 py-3 rounded-2xl border border-black/10 bg-[#F5F5F7] text-sm text-[#1D1D1F] focus:bg-white focus:border-[#0071E3] outline-none transition-all"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-[#0071E3] text-white font-semibold rounded-full hover:bg-[#0077ED] transition-all text-sm shadow-xs disabled:opacity-50"
            >
              {loading ? 'Signing in...' : 'Open My Portal'}
            </button>

            <div className="p-3.5 rounded-2xl bg-[#F5F5F7] text-[11px] text-[#6E6E73] leading-relaxed">
              Your Student ID and password are private so only you and your parents can view your admit card, results, attendance, and fee ledger.
            </div>
          </form>
        ) : otpStep ? (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <div className="p-3.5 rounded-2xl bg-[#F0F7FF] border border-[#0071E3]/20 text-xs text-[#1D1D1F] space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[#0071E3]">
                  Email Verification Required
                </span>
                <span className="font-mono text-[11px] font-semibold text-[#1D1D1F]">
                  {otpExpiresLeft > 0 ? formatCountdown(otpExpiresLeft) : 'Expired'}
                </span>
              </div>
              <p className="text-[11px] text-[#6E6E73] leading-relaxed">
                {otpSuccessBanner ||
                  `Enter the 6-digit OTP sent to ${otpMaskedEmail || otpTargetEmail}.`}
              </p>
            </div>

            <div>
              <label
                className="block text-xs font-semibold text-[#1D1D1F] mb-1.5"
                htmlFor="admin-otp-input"
              >
                6-Digit Email OTP
              </label>
              <input
                id="admin-otp-input"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                required
                autoFocus
                placeholder="••••••"
                className="w-full px-4 py-3.5 rounded-2xl border border-black/10 bg-[#F5F5F7] text-center text-2xl font-mono font-bold tracking-[0.45em] text-[#1D1D1F] focus:bg-white focus:border-[#0071E3] outline-none transition-all"
              />
            </div>

            <button
              type="submit"
              disabled={loading || otpCode.length !== 6 || otpExpiresLeft === 0}
              className="w-full py-3 bg-[#0071E3] text-white font-semibold rounded-full hover:bg-[#0077ED] transition-all text-sm shadow-xs disabled:opacity-50"
            >
              {loading ? 'Verifying OTP...' : 'Verify & Open Admin →'}
            </button>

            <div className="flex items-center justify-between gap-2 pt-1 text-xs">
              <button
                type="button"
                onClick={() => {
                  setErrorMessage(null);
                  void resetOtpFlow(true);
                }}
                className="font-medium text-[#6E6E73] hover:text-[#1D1D1F] transition-colors"
              >
                ← Change email
              </button>
              <button
                type="button"
                disabled={otpResendCooldown > 0 || loading}
                onClick={handleResendOtp}
                className="font-semibold text-[#0071E3] hover:text-[#0077ED] disabled:text-[#86868B] disabled:cursor-not-allowed transition-colors"
              >
                {otpResendCooldown > 0
                  ? `Resend OTP in ${formatCountdown(otpResendCooldown)}`
                  : otpDeliveryMode === 'dev_console'
                    ? 'Generate New OTP'
                    : 'Resend OTP'}
              </button>
            </div>
          </form>
        ) : (
          <>
            <form onSubmit={handleEmailLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#1D1D1F] mb-1.5" htmlFor="email-input">
                  Teacher / Staff Email ID
                </label>
                <input
                  id="email-input"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder="teacher@publicschool.example.org"
                  className="w-full px-4 py-3 rounded-2xl border border-black/10 bg-[#F5F5F7] text-sm text-[#1D1D1F] focus:bg-white focus:border-[#0071E3] outline-none transition-all"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-[#1D1D1F]" htmlFor="password-input">
                    Password
                  </label>
                </div>
                <input
                  id="password-input"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  placeholder="••••••••"
                  className="w-full px-4 py-3 rounded-2xl border border-black/10 bg-[#F5F5F7] text-sm text-[#1D1D1F] focus:bg-white focus:border-[#0071E3] outline-none transition-all"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-[#1D1D1F] text-white font-semibold rounded-full hover:bg-black transition-all text-sm shadow-xs disabled:opacity-50"
              >
                {loading ? 'Authenticating...' : 'Sign In to Admin →'}
              </button>
            </form>
          </>
        )}

        <div className="pt-3 border-t border-black/[0.06] flex flex-col space-y-2 text-center">
          <Link href="/" className="text-xs font-medium text-[#6E6E73] hover:text-[#1D1D1F]">
            &larr; Back to Public Website
          </Link>
        </div>
      </div>
    </div>
  );
}
