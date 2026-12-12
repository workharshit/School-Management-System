'use client';

import React, { useState, useEffect } from 'react';
import CustomPushComposer from '@/components/admin/CustomPushComposer';
import { SchoolStore, StoredAnnouncement } from '@/lib/store/schoolData';

export default function AdminCommunicationsPage() {
  const [announcements, setAnnouncements] = useState<StoredAnnouncement[]>([]);
  const [sentNotice, setSentNotice] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [targetAudience, setTargetAudience] = useState<StoredAnnouncement['targetAudience']>('guardians');
  const [channels, setChannels] = useState<('email' | 'sms' | 'push')[]>(['email', 'push']);
  const [message, setMessage] = useState('');

  const syncData = () => setAnnouncements(SchoolStore.getAnnouncements());

  useEffect(() => {
    syncData();
    window.addEventListener('mcs_store_mcs_announcements', syncData);
    return () => window.removeEventListener('mcs_store_mcs_announcements', syncData);
  }, []);

  const toggleChannel = (ch: 'email' | 'sms' | 'push') => {
    setChannels((prev) => (prev.includes(ch) ? prev.filter((x) => x !== ch) : [...prev, ch]));
  };

  const applyTemplate = (preset: 'ptm' | 'fee' | 'holiday') => {
    if (preset === 'ptm') {
      setTitle('Parent-Teacher Interaction Meeting (PTM) Reminder');
      setTargetAudience('guardians');
      setMessage('Dear Guardians, please attend the Term 1 PTM this Saturday between 9:00 AM and 1:00 PM at the Main Academic Block.');
    } else if (preset === 'fee') {
      setTitle('Quarterly Tuition Fee Due Date Reminder');
      setTargetAudience('guardians');
      setMessage('Gentle reminder: Q3 tuition invoices are available inside the Student & Guardian Portal under Fee Payments.');
    } else {
      setTitle('Campus Holiday Notice');
      setTargetAudience('all');
      setMessage('Please note that Public School will remain closed tomorrow on account of a public holiday.');
    }
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !message.trim() || channels.length === 0) return;

    const stuLen = SchoolStore.getStudents().length;
    const staffLen = SchoolStore.getStaff().length;
    const appLen = SchoolStore.getApplications().length;
    const counts: Record<StoredAnnouncement['targetAudience'], number> = {
      all: stuLen + staffLen,
      guardians: stuLen,
      students: stuLen,
      teachers: staffLen,
      admissions: appLen,
    };

    SchoolStore.addAnnouncement({
      id: `ANN-${Date.now().toString().slice(-4)}`,
      title: title.trim(),
      targetAudience,
      channels,
      message: message.trim(),
      sentBy: 'Administration Office',
      sentAt: new Date().toLocaleString(),
      recipientCount: counts[targetAudience],
    });

    setTitle('');
    setMessage('');
    setSentNotice(`Announcement queued for ${counts[targetAudience]} recipients via ${channels.join(' + ')}.`);
    setTimeout(() => setSentNotice(null), 4000);
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="bg-white p-6 rounded-2xl border border-slate-200/90 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Communications &amp; Broadcast Hub
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Compose targeted Email, SMS, and FCM Web Push announcements to guardians, students, faculty, or applicants.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => applyTemplate('ptm')} className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-bold text-slate-700">
            PTM Template
          </button>
          <button type="button" onClick={() => applyTemplate('fee')} className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-bold text-slate-700">
            Fee Reminder
          </button>
          <button type="button" onClick={() => applyTemplate('holiday')} className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-bold text-slate-700">
            Holiday Notice
          </button>
        </div>
      </div>

      {sentNotice && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs font-bold">
          ✓ {sentNotice}
        </div>
      )}

      <CustomPushComposer />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleSend} className="lg:col-span-5 bg-white p-6 rounded-2xl border border-slate-200/90 shadow-xs space-y-4 text-xs">
          <h2 className="text-sm font-bold text-slate-900">Compose Announcement</h2>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Subject / Headline</label>
            <input
              type="text"
              required
              placeholder="e.g. Winter Uniform Schedule"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Target Audience</label>
            <select
              value={targetAudience}
              onChange={(e) => setTargetAudience(e.target.value as any)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
            >
              <option value="guardians">All Parents / Guardians (1,248)</option>
              <option value="students">All Enrolled Students (1,248)</option>
              <option value="teachers">Faculty &amp; Teachers (72)</option>
              <option value="admissions">Pending Admissions Applicants (38)</option>
              <option value="all">Entire School Community (1,450)</option>
            </select>
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1.5">Delivery Channels</label>
            <div className="flex gap-2">
              {(['email', 'sms', 'push'] as const).map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => toggleChannel(ch)}
                  className={`px-3 py-1.5 rounded-lg border text-[11px] font-bold uppercase ${
                    channels.includes(ch)
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  {ch}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Message Body</label>
            <textarea
              rows={4}
              required
              placeholder="Enter broadcast content..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </div>
          <button type="submit" className="w-full py-2.5 bg-[#00b8e6] hover:bg-cyan-400 text-gray-950 font-bold rounded-xl shadow-xs">
            Dispatch Announcement &rarr;
          </button>
        </form>

        <div className="lg:col-span-7 space-y-3">
          {announcements.map((a) => (
            <div key={a.id} className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs space-y-2">
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900">{a.title}</h3>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-cyan-50 text-cyan-800 uppercase shrink-0">
                  {a.targetAudience} ({a.recipientCount})
                </span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">{a.message}</p>
              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
                <span>Channels: {a.channels.join(', ').toUpperCase()}</span>
                <span>{a.sentBy} &bull; {a.sentAt}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
