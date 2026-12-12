'use client';

import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { doc, getDoc } from 'firebase/firestore';
import { firestore } from '@/lib/firebase/config';
import {
  DEFAULT_SYSTEM_SETTINGS,
  SchoolStore,
  StoredSystemSettings,
} from '@/lib/store/schoolData';

const applicationSchema = z.object({
  applicantName: z.string().min(2, 'Student full name is required'),
  dob: z.string().min(1, 'Date of birth is required'),
  gender: z.enum(['male', 'female', 'other'], {
    errorMap: () => ({ message: 'Please select gender' }),
  }),
  gradeAppliedFor: z.string().min(1, 'Please select target class'),
  previousSchool: z.string().optional(),
  guardianName: z.string().min(2, 'Father / Guardian name is required'),
  guardianContact: z
    .string()
    .regex(/^[0-9+ -]{10,15}$/, 'Enter a valid 10-digit mobile number'),
  guardianEmail: z.string().email('Enter a valid email address'),
  address: z.string().min(5, 'Residential address is required'),
});

type ApplicationFormData = z.infer<typeof applicationSchema>;

export default function AdmissionsPage() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionStatus, setSubmissionStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [applicationId, setApplicationId] = useState<string>('');
  const [emailSent, setEmailSent] = useState<boolean>(false);
  const [submittedEmail, setSubmittedEmail] = useState<string>('');
  const [copiedId, setCopiedId] = useState(false);
  const [honeypot, setHoneypot] = useState('');
  const [sysSettings, setSysSettings] = useState<StoredSystemSettings>(DEFAULT_SYSTEM_SETTINGS);

  useEffect(() => {
    setSysSettings(SchoolStore.getSystemSettings());
    getDoc(doc(firestore, 'cms_public', 'system_settings'))
      .then((snap) => {
        if (snap.exists()) {
          setSysSettings((prev) => ({ ...prev, ...(snap.data() as Partial<StoredSystemSettings>) }));
        }
      })
      .catch(() => {});
  }, []);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ApplicationFormData>();

  const onSubmit = async (data: ApplicationFormData) => {
    setIsSubmitting(true);
    setSubmissionStatus('idle');
    setErrorMessage('');

    try {
      const res = await fetch('/api/admissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...data,
          activeSession: sysSettings.activeSession,
          website: honeypot,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setErrorMessage(json.error || 'Unable to submit application right now. Please try again.');
        setSubmissionStatus('error');
        return;
      }

      if (json.record) {
        SchoolStore.addApplication(json.record);
      }

      setApplicationId(json.id);
      setEmailSent(Boolean(json.emailSent));
      setSubmittedEmail(data.guardianEmail);
      setCopiedId(false);
      setSubmissionStatus('success');
      reset();
    } catch (err) {
      console.error(err);
      setErrorMessage('Network error while submitting application. Please try again.');
      setSubmissionStatus('error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyFormNo = () => {
    if (!applicationId) return;
    navigator.clipboard?.writeText(applicationId).catch(() => {});
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 3000);
  };

  const grades = [
    'Nursery',
    'LKG',
    'UKG',
    'Class 1',
    'Class 2',
    'Class 3',
    'Class 4',
    'Class 5',
    'Class 6',
    'Class 7',
    'Class 8',
    'Class 9',
    'Class 10',
    'Class 11',
  ];

  return (
    <div className="min-h-screen bg-[#F5F5F7] text-[#1D1D1F] py-12 sm:py-20 px-4 sm:px-6 antialiased">
      <div className="max-w-3xl mx-auto space-y-10">
        {/* Clean Apple-level Header */}
        <header className="text-center space-y-3">
          <span className="inline-flex px-3.5 py-1 rounded-full bg-white border border-black/[0.06] text-[11px] font-semibold text-[#0071E3] tracking-wide uppercase">
            {sysSettings.admissionsOpen
              ? `Admissions Open ${sysSettings.activeSession}`
              : `Admissions Closed (${sysSettings.activeSession})`}
          </span>
          <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight text-[#1D1D1F]">
            Apply to {sysSettings.schoolName}.
          </h1>
          <p className="text-sm sm:text-base text-[#6E6E73] max-w-xl mx-auto">
            Submit your admission registration online for Nursery through Class XI.
          </p>
        </header>

        {/* Form Surface */}
        <section className="bg-white/95 backdrop-blur-xl rounded-[28px] border border-black/[0.06] shadow-[0_20px_50px_rgba(0,0,0,0.05)] p-6 sm:p-10 space-y-7">
          {submissionStatus === 'success' && (
            <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-br from-emerald-50 via-white to-sky-50 border border-emerald-200 text-center space-y-4 shadow-md animate-fadeIn">
              <div className="w-16 h-16 mx-auto rounded-full bg-emerald-600 text-white flex items-center justify-center shadow-lg animate-bounce">
                <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <div className="space-y-1">
                <p className="text-xs font-bold uppercase tracking-widest text-emerald-700">
                  Admission Form Submitted Successfully
                </p>
                <h2 className="text-2xl font-bold text-[#1D1D1F]">
                  Thank You for Applying!
                </h2>
              </div>

              <div className="max-w-md mx-auto p-4 rounded-2xl bg-white border border-emerald-200/80 shadow-2xs space-y-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6E6E73]">
                  Your Application Form No.
                </p>
                <div className="flex items-center justify-center gap-3 flex-wrap">
                  <code className="text-xl sm:text-2xl font-mono font-bold text-[#0071E3] tracking-wide bg-sky-50 px-4 py-1.5 rounded-xl border border-sky-200">
                    {applicationId}
                  </code>
                  <button
                    type="button"
                    onClick={handleCopyFormNo}
                    className="px-4 py-2 rounded-full bg-[#1D1D1F] hover:bg-black text-white text-xs font-semibold transition-all"
                  >
                    {copiedId ? '✓ Copied!' : 'Copy Form No'}
                  </button>
                </div>
                {emailSent && submittedEmail && (
                  <p className="text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200/80 rounded-xl px-3 py-2">
                    ✓ Official receipt &amp; downloadable PDF sent to <strong>{submittedEmail}</strong>
                  </p>
                )}
              </div>

              <p className="text-xs sm:text-sm text-[#1D1D1F] max-w-lg mx-auto leading-relaxed">
                Please <strong>copy and save this Form No</strong>. You can inquire about your admission status at the <strong>School Desk</strong> using our Helpline Number:{' '}
                <a href={`tel:${sysSettings.officialPhone}`} className="font-bold text-[#0071E3] underline">
                  {sysSettings.officialPhone}
                </a>.
              </p>
            </div>
          )}

          {submissionStatus === 'error' && (
            <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-xs font-medium">
              {errorMessage || 'Unable to submit application right now. Please try again.'}
            </div>
          )}

          {!sysSettings.admissionsOpen ? (
            <div className="p-8 rounded-2xl bg-amber-50 border border-amber-200 text-center space-y-2">
              <p className="text-base font-semibold text-amber-900">
                Online Admissions Are Currently Closed
              </p>
              <p className="text-xs text-amber-800">
                Please contact the School Helpline at{' '}
                <a href={`tel:${sysSettings.officialPhone}`} className="font-bold underline">
                  {sysSettings.officialPhone}
                </a>{' '}
                or email {sysSettings.officialEmail} for seat availability.
              </p>
            </div>
          ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            {/* Hidden Honeypot Anti-Bot Field */}
            <input
              type="text"
              name="website"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
              tabIndex={-1}
              autoComplete="off"
              className="hidden"
              aria-hidden="true"
            />
            {/* Student Details */}
            <div className="space-y-4">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#6E6E73]">
                Student Information
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#1D1D1F] mb-1.5">
                    Student Full Name *
                  </label>
                  <input
                    type="text"
                    {...register('applicantName', { required: 'Student full name is required' })}
                    placeholder="Enter student's full name"
                    className="w-full px-4 py-3 rounded-2xl border border-black/10 bg-[#F5F5F7] text-sm focus:bg-white focus:border-[#0071E3] outline-none transition-all"
                  />
                  {errors.applicantName && (
                    <p className="text-rose-600 text-xs mt-1">{errors.applicantName.message}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#1D1D1F] mb-1.5">
                    Date of Birth *
                  </label>
                  <input
                    type="date"
                    {...register('dob', { required: 'Date of birth is required' })}
                    className="w-full px-4 py-3 rounded-2xl border border-black/10 bg-[#F5F5F7] text-sm focus:bg-white focus:border-[#0071E3] outline-none transition-all"
                  />
                  {errors.dob && (
                    <p className="text-rose-600 text-xs mt-1">{errors.dob.message}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#1D1D1F] mb-1.5">
                    Gender *
                  </label>
                  <select
                    {...register('gender', { required: 'Gender is required' })}
                    className="w-full px-4 py-3 rounded-2xl border border-black/10 bg-[#F5F5F7] text-sm focus:bg-white focus:border-[#0071E3] outline-none transition-all"
                  >
                    <option value="">Select gender</option>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                  </select>
                  {errors.gender && (
                    <p className="text-rose-600 text-xs mt-1">{errors.gender.message}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#1D1D1F] mb-1.5">
                    Applying for Class *
                  </label>
                  <select
                    {...register('gradeAppliedFor', { required: 'Class is required' })}
                    className="w-full px-4 py-3 rounded-2xl border border-black/10 bg-[#F5F5F7] text-sm focus:bg-white focus:border-[#0071E3] outline-none transition-all"
                  >
                    <option value="">Select class</option>
                    {grades.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                  {errors.gradeAppliedFor && (
                    <p className="text-rose-600 text-xs mt-1">{errors.gradeAppliedFor.message}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#1D1D1F] mb-1.5">
                    Previous School (Optional)
                  </label>
                  <input
                    type="text"
                    {...register('previousSchool')}
                    placeholder="School name if transferring"
                    className="w-full px-4 py-3 rounded-2xl border border-black/10 bg-[#F5F5F7] text-sm focus:bg-white focus:border-[#0071E3] outline-none transition-all"
                  />
                </div>
              </div>
            </div>

            {/* Parent / Guardian Details */}
            <div className="space-y-4 pt-4 border-t border-black/[0.06]">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#6E6E73]">
                Parent / Guardian Details
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#1D1D1F] mb-1.5">
                    Father / Guardian Name *
                  </label>
                  <input
                    type="text"
                    {...register('guardianName', { required: 'Parent name is required' })}
                    placeholder="Full name"
                    className="w-full px-4 py-3 rounded-2xl border border-black/10 bg-[#F5F5F7] text-sm focus:bg-white focus:border-[#0071E3] outline-none transition-all"
                  />
                  {errors.guardianName && (
                    <p className="text-rose-600 text-xs mt-1">{errors.guardianName.message}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#1D1D1F] mb-1.5">
                    Mobile Number *
                  </label>
                  <input
                    type="tel"
                    {...register('guardianContact', {
                      required: 'Mobile number is required',
                      pattern: {
                        value: /^[0-9+ -]{10,15}$/,
                        message: 'Valid 10-digit mobile required',
                      },
                    })}
                    placeholder="10-digit mobile number"
                    className="w-full px-4 py-3 rounded-2xl border border-black/10 bg-[#F5F5F7] text-sm focus:bg-white focus:border-[#0071E3] outline-none transition-all"
                  />
                  {errors.guardianContact && (
                    <p className="text-rose-600 text-xs mt-1">{errors.guardianContact.message}</p>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#1D1D1F] mb-1.5">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    {...register('guardianEmail', {
                      required: 'Email address is required',
                      pattern: { value: /\S+@\S+\.\S+/, message: 'Valid email required' },
                    })}
                    placeholder="Email address"
                    className="w-full px-4 py-3 rounded-2xl border border-black/10 bg-[#F5F5F7] text-sm focus:bg-white focus:border-[#0071E3] outline-none transition-all"
                  />
                  {errors.guardianEmail && (
                    <p className="text-rose-600 text-xs mt-1">{errors.guardianEmail.message}</p>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#1D1D1F] mb-1.5">
                    Residential Address *
                  </label>
                  <textarea
                    rows={2}
                    {...register('address', { required: 'Address is required' })}
                    placeholder="Village / Mohalla, Post, District, PIN"
                    className="w-full px-4 py-3 rounded-2xl border border-black/10 bg-[#F5F5F7] text-sm focus:bg-white focus:border-[#0071E3] outline-none transition-all"
                  />
                  {errors.address && (
                    <p className="text-rose-600 text-xs mt-1">{errors.address.message}</p>
                  )}
                </div>
              </div>
            </div>

            <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-[11px] text-[#6E6E73]">
                Helpline: <strong className="text-[#1D1D1F]">{sysSettings.officialPhone}</strong> (10 AM – 3 PM)
              </p>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-7 py-3 rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white font-semibold text-sm shadow-xs transition-all disabled:opacity-50"
              >
                {isSubmitting ? 'Submitting...' : 'Submit Registration'}
              </button>
            </div>
          </form>
          )}
        </section>
      </div>
    </div>
  );
}
