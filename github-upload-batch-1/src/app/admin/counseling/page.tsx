'use client';

import React, { useState, useEffect } from 'react';
import { SchoolStore, StoredCounselingNote, StoredStudent } from '@/lib/store/schoolData';

export default function AdminCounselingPage() {
  const [notes, setNotes] = useState<StoredCounselingNote[]>([]);
  const [students, setStudents] = useState<StoredStudent[]>([]);
  const [devRole, setDevRole] = useState<string>('superadmin');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const [form, setForm] = useState({
    studentId: '',
    category: 'Academic' as StoredCounselingNote['category'],
    summary: '',
    followUpDate: new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
  });

  const syncData = () => {
    setNotes(SchoolStore.getCounselingNotes());
    const stuList = SchoolStore.getStudents();
    setStudents(stuList);
    setForm((prev) => ({
      ...prev,
      studentId: prev.studentId || stuList[0]?.studentId || '',
    }));
  };

  useEffect(() => {
    setDevRole(localStorage.getItem('mcs_dev_role') || 'superadmin');
    syncData();
    window.addEventListener('mcs_store_mcs_counseling_notes', syncData);
    return () => window.removeEventListener('mcs_store_mcs_counseling_notes', syncData);
  }, []);

  const isAuthorized = devRole === 'superadmin' || devRole === 'counsellor';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.summary.trim() || !isAuthorized) return;
    const stu = students.find((s) => s.studentId === form.studentId);
    SchoolStore.addCounselingNote({
      id: `CN-${Date.now().toString().slice(-5)}`,
      studentId: form.studentId,
      studentName: stu ? `${stu.firstName} ${stu.lastName} (${stu.className}-${stu.sectionName})` : form.studentId,
      counselorName: SchoolStore.getActiveAdminSession().email,
      category: form.category,
      summary: form.summary.trim(),
      followUpDate: form.followUpDate,
      createdAt: new Date().toISOString().split('T')[0],
      confidential: true,
    });
    setForm({ ...form, summary: '' });
    setSavedNotice('Confidential counseling note recorded and logged in /audit_logs.');
    setTimeout(() => setSavedNotice(null), 3500);
  };

  if (!isAuthorized) {
    return (
      <div className="max-w-xl mx-auto mt-12 bg-white p-8 rounded-2xl border border-rose-200 text-center space-y-3 shadow-xs">
        <p className="text-3xl">🔒</p>
        <h1 className="text-lg font-bold text-rose-900">Access Denied: Counseling Vault</h1>
        <p className="text-xs text-slate-600 leading-relaxed">
          Per Section 6.4 of `firestore.rules`, `/students/{'{studentId}'}/counseling_notes` is strictly restricted to `counsellor` and `superadmin` roles. Active role `<strong>{devRole}</strong>` cannot view or write counseling records.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="bg-white p-6 rounded-2xl border border-slate-200/90 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Confidential Counseling Vault
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Restricted subcollection (`/counseling_notes`): hard-denied to teachers, accountants, students, and guardians.
          </p>
        </div>
        <span className="px-3 py-1.5 rounded-full bg-rose-50 border border-rose-200 text-rose-800 text-[11px] font-bold">
          🔐 Counsellor + SuperAdmin Only
        </span>
      </div>

      {savedNotice && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs font-bold">
          ✓ {savedNotice}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleSubmit} className="lg:col-span-5 bg-white p-6 rounded-2xl border border-slate-200/90 shadow-xs space-y-3.5 text-xs">
          <h2 className="text-sm font-bold text-slate-900">Log Confidential Session Note</h2>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Student</label>
            <select
              value={form.studentId}
              onChange={(e) => setForm({ ...form, studentId: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
            >
              {students.map((s) => (
                <option key={s.studentId} value={s.studentId}>
                  {s.firstName} {s.lastName} ({s.studentId})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Category</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as any })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
              >
                <option value="Academic">Academic</option>
                <option value="Behavioral">Behavioral</option>
                <option value="Career">Career</option>
                <option value="Wellbeing">Wellbeing</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Follow-Up Date</label>
              <input
                type="date"
                value={form.followUpDate}
                onChange={(e) => setForm({ ...form, followUpDate: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Session Notes</label>
            <textarea
              rows={4}
              required
              placeholder="Record confidential observations and guidance action plan..."
              value={form.summary}
              onChange={(e) => setForm({ ...form, summary: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </div>
          <button type="submit" className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl">
            Save Confidential Record
          </button>
        </form>

        <div className="lg:col-span-7 space-y-3">
          {notes.map((n) => (
            <div key={n.id} className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-900">{n.studentName}</span>
                <span className="px-2 py-0.5 rounded-full bg-purple-50 text-purple-800 font-bold text-[10px]">
                  {n.category}
                </span>
              </div>
              <p className="text-xs text-slate-700 leading-relaxed">{n.summary}</p>
              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
                <span>Logged by {n.counselorName} on {n.createdAt}</span>
                <span>Follow-up: {n.followUpDate}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
