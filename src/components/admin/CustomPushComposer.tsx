'use client';

import React, { useState } from 'react';
import { SchoolStore } from '@/lib/store/schoolData';

export default function CustomPushComposer() {
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [link, setLink] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [sending, setSending] = useState(false);
  const [statusOk, setStatusOk] = useState<string | null>(null);
  const [statusErr, setStatusErr] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !message.trim() || sending) return;
    setStatusOk(null);
    setStatusErr(null);
    setSending(true);

    const res = await SchoolStore.sendCustomPushRemote({
      title: title.trim(),
      message: message.trim(),
      link: link.trim() || undefined,
      imageUrl: imageUrl.trim() || undefined,
    });
    setSending(false);

    if (!res.ok) {
      setStatusErr(res.error || 'Failed to send push notification.');
      return;
    }

    setStatusOk('Custom push notification sent to all student Android phones.');
    setTitle('');
    setMessage('');
    setLink('');
    setImageUrl('');
  };

  return (
    <div className="bg-white p-6 rounded-3xl border border-black/[0.06] shadow-[0_4px_20px_rgba(0,0,0,0.03)] space-y-4">
      <div className="space-y-1">
        <span className="inline-flex px-2.5 py-0.5 rounded-full bg-sky-50 text-[#0071E3] text-[10px] font-semibold">
          📱 Android Push Notification Studio
        </span>
        <h2 className="text-base font-semibold text-[#1D1D1F]">
          Send Custom Notification to Student App
        </h2>
        <p className="text-xs text-[#6E6E73]">
          Sends an instant notification to all students even when the Android app is closed.
        </p>
      </div>

      {statusOk && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-2xl text-emerald-900 text-xs font-semibold">
          ✓ {statusOk}
        </div>
      )}
      {statusErr && (
        <div className="p-3 bg-rose-50 border border-rose-200 rounded-2xl text-rose-900 text-xs font-semibold">
          ✗ {statusErr}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
        <div>
          <label className="block font-semibold text-[#6E6E73] mb-1">Notification Title *</label>
          <input
            type="text"
            required
            placeholder="e.g. Annual Sports Day Registration Open"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-black/10 bg-[#F5F5F7] focus:bg-white outline-none"
          />
        </div>

        <div>
          <label className="block font-semibold text-[#6E6E73] mb-1">Message *</label>
          <textarea
            rows={3}
            required
            placeholder="Write the message shown in the notification..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-black/10 bg-[#F5F5F7] focus:bg-white outline-none"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold text-[#6E6E73] mb-1">
              Link to Open on Tap (Optional)
            </label>
            <input
              type="text"
              placeholder="https://... or admit_card / gallery / result / fee"
              value={link}
              onChange={(e) => setLink(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-black/10 bg-[#F5F5F7] focus:bg-white outline-none font-mono"
            />
          </div>

          <div>
            <label className="block font-semibold text-[#6E6E73] mb-1">
              Banner Image URL (Optional)
            </label>
            <input
              type="url"
              placeholder="https://example.com/banner.jpg"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-black/10 bg-[#F5F5F7] focus:bg-white outline-none font-mono"
            />
          </div>
        </div>

        {imageUrl.trim().startsWith('http') && (
          <div className="rounded-2xl overflow-hidden border border-black/10 bg-[#F5F5F7] max-w-sm">
            <img src={imageUrl.trim()} alt="Push banner preview" className="w-full h-36 object-cover" />
          </div>
        )}

        <button
          type="submit"
          disabled={sending}
          className="px-6 py-2.5 rounded-full bg-[#0071E3] hover:bg-[#0077ED] disabled:opacity-60 text-white font-semibold"
        >
          {sending ? 'Sending Notification...' : 'Send Custom Push Notification →'}
        </button>
      </form>
    </div>
  );
}
