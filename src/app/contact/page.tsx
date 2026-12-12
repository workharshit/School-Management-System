'use client';

import React, { useState } from 'react';
import { useForm } from 'react-hook-form';

interface ContactFormData {
  name: string;
  email: string;
  phone: string;
  department: string;
  subject: string;
  message: string;
}

export default function ContactPage() {
  const [submitted, setSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors }
  } = useForm<ContactFormData>();

  const onSubmit = async (_data: ContactFormData) => {
    setIsSubmitting(true);
    await new Promise((resolve) => setTimeout(resolve, 600));
    setIsSubmitting(false);
    setSubmitted(true);
    reset();
  };

  const departments = [
    { name: 'Admissions Desk', email: 'admissions@publicschool.example.org', phone: '+1 (555) 010-2000' },
    { name: 'Accounts & Billing', email: 'accounts@publicschool.example.org', phone: '+1 (555) 010-2001' },
    { name: 'Principal Secretariat', email: 'principal@publicschool.example.org', phone: '+1 (555) 010-2002' },
    { name: 'Transport & Fleet', email: 'transport@publicschool.example.org', phone: '+1 (555) 010-2003' }
  ];

  return (
    <div className="space-y-16 py-12 sm:py-16">
      {/* Header */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl space-y-3">
          <span className="text-xs font-semibold text-brand-600 uppercase tracking-wider">
            Directory & Inquiry
          </span>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-slate-900">
            Contact our campus.
          </h1>
          <p className="text-base text-slate-600 leading-relaxed">
            Reach out to admissions, faculty, or transport offices. We respond within 1 working day.
          </p>
        </div>
      </div>

      {/* Directory Grid */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {departments.map((dept, idx) => (
            <div key={idx} className="bg-white rounded-xl border border-slate-200/80 p-6 space-y-2">
              <h3 className="font-semibold text-sm text-slate-900">{dept.name}</h3>
              <div className="text-xs space-y-1 text-slate-500">
                <p><a href={`mailto:${dept.email}`} className="text-brand-600 hover:underline">{dept.email}</a></p>
                <p>{dept.phone}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Contact Form & Location */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
          <div className="bg-white rounded-2xl border border-slate-200/80 p-8 shadow-sm space-y-6">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Send an Inquiry</h2>
              <p className="text-xs text-slate-500 mt-1">Our team will get back to you promptly.</p>
            </div>

            {submitted && (
              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-900 text-xs font-medium">
                Thank you. Your message has been routed to the respective desk.
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Your Name *</label>
                <input
                  type="text"
                  {...register('name', { required: 'Name is required' })}
                  placeholder="e.g. Priya Mukherjee"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 bg-slate-50/50 text-sm text-slate-900 focus:bg-white focus:border-brand-500 transition-all"
                />
                {errors.name && <p className="text-rose-600 text-xs mt-1">{errors.name.message}</p>}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Email *</label>
                  <input
                    type="email"
                    {...register('email', { required: 'Email is required' })}
                    placeholder="name@example.com"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 bg-slate-50/50 text-sm text-slate-900 focus:bg-white focus:border-brand-500 transition-all"
                  />
                  {errors.email && <p className="text-rose-600 text-xs mt-1">{errors.email.message}</p>}
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Phone *</label>
                  <input
                    type="tel"
                    {...register('phone', { required: 'Phone is required' })}
                    placeholder="+91 98765 43210"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 bg-slate-50/50 text-sm text-slate-900 focus:bg-white focus:border-brand-500 transition-all"
                  />
                  {errors.phone && <p className="text-rose-600 text-xs mt-1">{errors.phone.message}</p>}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Department</label>
                <select
                  {...register('department')}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 bg-slate-50/50 text-sm text-slate-900 focus:bg-white focus:border-brand-500 transition-all"
                >
                  <option value="admissions">Admissions Inquiry</option>
                  <option value="academics">Academic Curriculum</option>
                  <option value="accounts">Fees & Billing</option>
                  <option value="transport">Bus & Transport</option>
                  <option value="general">General</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Message *</label>
                <textarea
                  rows={4}
                  {...register('message', { required: 'Message is required' })}
                  placeholder="How can we assist you?"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 bg-slate-50/50 text-sm text-slate-900 focus:bg-white focus:border-brand-500 transition-all"
                />
                {errors.message && <p className="text-rose-600 text-xs mt-1">{errors.message.message}</p>}
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-2.5 bg-slate-900 text-white font-medium rounded-lg hover:bg-slate-800 transition-all text-xs shadow-sm disabled:opacity-50"
              >
                {isSubmitting ? 'Sending...' : 'Send Message &rarr;'}
              </button>
            </form>
          </div>

          <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200/80 p-8 shadow-sm space-y-4">
              <h3 className="font-bold text-lg text-slate-900">Campus Location</h3>
              <address className="not-italic text-sm text-slate-600 space-y-1 leading-relaxed">
                <p className="font-semibold text-slate-900">Public School</p>
                <p>123 Education Lane, Academic Block</p>
                <p>Campus City &mdash; 100001</p>
              </address>
              <div className="pt-4 border-t border-slate-100 text-xs text-slate-500 space-y-1">
                <p><strong>Office Hours:</strong> Monday &ndash; Saturday, 8:00 AM &ndash; 3:30 PM</p>
                <p><strong>Visitors:</strong> Please register at Gate 1 with government-issued photo ID.</p>
              </div>
            </div>

            <div className="bg-slate-900 text-white rounded-2xl p-8 space-y-2">
              <h4 className="font-semibold text-sm">Urgent Assistance</h4>
              <p className="text-xs text-slate-400">For urgent transport or student safety inquiries during transit hours:</p>
              <p className="text-base font-mono font-bold text-[#00b8e6] pt-1">+1 (555) 010-2000</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
