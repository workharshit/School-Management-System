'use client';

import React, { useEffect, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { firestore } from '@/lib/firebase/config';
import {
  DEFAULT_SYSTEM_SETTINGS,
  SchoolStore,
  StoredSystemSettings,
} from '@/lib/store/schoolData';

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState<StoredSystemSettings>(DEFAULT_SYSTEM_SETTINGS);

  useEffect(() => {
    setSettings(SchoolStore.getSystemSettings());
    getDoc(doc(firestore, 'cms_public', 'system_settings'))
      .then((snap) => {
        if (snap.exists()) {
          const remote = snap.data() as Partial<StoredSystemSettings>;
          const merged = { ...SchoolStore.getSystemSettings(), ...remote };
          setSettings(merged);
        }
      })
      .catch(() => {});
  }, []);

  const [savedAlert, setSavedAlert] = useState<string | null>(null);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    SchoolStore.saveSystemSettings(settings);
    setSavedAlert('System configuration saved & synced to live website!');
    setTimeout(() => setSavedAlert(null), 3500);
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200/90 shadow-xs">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Institutional Settings &amp; Configuration
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Configure school parameters, academic session calendar, public admissions status, and security policies.
          </p>
        </div>

        <button
          type="submit"
          form="settingsForm"
          className="px-5 py-2.5 bg-[#00b8e6] hover:bg-cyan-400 text-gray-950 font-bold text-xs rounded-xl shadow-xs transition-colors shrink-0"
        >
          Save Configuration ✓
        </button>
      </div>

      {savedAlert && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs font-bold animate-fadeIn">
          ✓ {savedAlert}
        </div>
      )}

      <form id="settingsForm" onSubmit={handleSave} className="space-y-6">
        {/* 1. Academic Session & Admissions Status */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-xs space-y-4">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-base font-bold text-slate-900">Academic Session &amp; Admissions</h2>
            <p className="text-xs text-slate-500">Manage online admission availability and active term parameters.</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Active Academic Session</label>
              <input
                type="text"
                required
                value={settings.activeSession}
                onChange={(e) => setSettings({ ...settings, activeSession: e.target.value })}
                className="w-full text-xs px-3.5 py-2.5 border border-slate-200 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Current Term</label>
              <select
                value={settings.currentTerm}
                onChange={(e) => setSettings({ ...settings, currentTerm: e.target.value })}
                className="w-full text-xs px-3.5 py-2.5 border border-slate-200 rounded-lg bg-white"
              >
                <option value="Term 1 (Foundational)">Term 1 (Foundational)</option>
                <option value="Term 2 (Half-Yearly)">Term 2 (Half-Yearly)</option>
                <option value="Term 3 (Pre-Board)">Term 3 (Pre-Board)</option>
                <option value="Term 4 (Annual Examination)">Term 4 (Annual Examination)</option>
              </select>
            </div>
          </div>

          {/* Admissions Toggle */}
          <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-900">Public Online Admissions Status</p>
              <p className="text-[11px] text-slate-500">
                When enabled, the public website displays the &quot;Admissions Open&quot; banner and allows application submission.
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={settings.admissionsOpen}
                onChange={(e) => setSettings({ ...settings, admissionsOpen: e.target.checked })}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#00b8e6]"></div>
            </label>
          </div>
        </div>

        {/* 2. Institutional Details */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-xs space-y-4">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-base font-bold text-slate-900">Institutional Identity &amp; Accreditation</h2>
            <p className="text-xs text-slate-500">Official names, trust details, and CBSE affiliation identifiers.</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Institution Name</label>
              <input
                type="text"
                required
                value={settings.schoolName}
                onChange={(e) => setSettings({ ...settings, schoolName: e.target.value })}
                className="w-full text-xs px-3.5 py-2.5 border border-slate-200 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">CBSE Affiliation Number</label>
              <input
                type="text"
                required
                value={settings.cbseAffiliationNo}
                onChange={(e) => setSettings({ ...settings, cbseAffiliationNo: e.target.value })}
                className="w-full text-xs px-3.5 py-2.5 border border-slate-200 rounded-lg"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">Trust Affiliation Headline</label>
              <input
                type="text"
                required
                value={settings.trustName}
                onChange={(e) => setSettings({ ...settings, trustName: e.target.value })}
                className="w-full text-xs px-3.5 py-2.5 border border-slate-200 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Official School Helpline</label>
              <input
                type="text"
                required
                value={settings.officialPhone}
                onChange={(e) => setSettings({ ...settings, officialPhone: e.target.value })}
                className="w-full text-xs px-3.5 py-2.5 border border-slate-200 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Administrative Email</label>
              <input
                type="email"
                required
                value={settings.officialEmail}
                onChange={(e) => setSettings({ ...settings, officialEmail: e.target.value })}
                className="w-full text-xs px-3.5 py-2.5 border border-slate-200 rounded-lg"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">Campus Physical Address</label>
              <input
                type="text"
                required
                value={settings.campusAddress}
                onChange={(e) => setSettings({ ...settings, campusAddress: e.target.value })}
                className="w-full text-xs px-3.5 py-2.5 border border-slate-200 rounded-lg"
              />
            </div>
          </div>
        </div>

        {/* 3. Security & Access Policy */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-xs space-y-4">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-base font-bold text-slate-900">Security &amp; Multi-Factor Policy</h2>
            <p className="text-xs text-slate-500">Enforce administrative security protocols and session lifetimes.</p>
          </div>

          <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-900">Mandatory Multi-Factor Authentication (MFA)</p>
              <p className="text-[11px] text-slate-500">
                Requires all accounts with `superadmin` and `admin` roles to verify SMS / TOTP during login.
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={settings.mfaEnforced}
                onChange={(e) => setSettings({ ...settings, mfaEnforced: e.target.checked })}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#00b8e6]"></div>
            </label>
          </div>
        </div>

        {/* 4. Free Backup & Restore (.json) */}
        <div className="bg-white rounded-2xl border border-emerald-200/80 p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Full School Backup &amp; Recovery (.json)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              100% free local/cloud recovery: download all Students, Classes, Results, Admit Cards, Fees, Admissions &amp; CMS in one file, or restore anytime.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                const sess = SchoolStore.getActiveAdminSession();
                if (sess.role !== 'superadmin') return;
                const payload = SchoolStore.exportFullBackup();
                const blob = new Blob([JSON.stringify(payload, null, 2)], {
                  type: 'application/json',
                });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `public-school-backup-${new Date().toISOString().split('T')[0]}.json`;
                a.click();
                URL.revokeObjectURL(url);
                setSavedAlert('Full school backup (.json) downloaded! Save it safely in Google Drive or your PC.');
                setTimeout(() => setSavedAlert(null), 5000);
              }}
              className="px-4 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
            >
              ⬇️ Download Full Backup (.json)
            </button>
            <label className="px-4 py-2.5 rounded-full bg-[#1D1D1F] hover:bg-black text-white text-xs font-semibold cursor-pointer">
              ⬆️ Restore from Backup
              <input
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (!file) return;
                  const sess = SchoolStore.getActiveAdminSession();
                  if (sess.role !== 'superadmin') return;
                  if (
                    !window.confirm(
                      'Restore school data from this backup file? Current local records will be replaced by the backup.'
                    )
                  ) {
                    return;
                  }
                  const reader = new FileReader();
                  reader.onload = () => {
                    const res = SchoolStore.restoreFromBackup(String(reader.result || ''));
                    if (res.ok) {
                      setSavedAlert(
                        `Restored ${res.restoredKeys} data collections & synced classes/students to Firestore!`
                      );
                    } else {
                      window.alert(res.error || 'Restore failed.');
                    }
                    setTimeout(() => setSavedAlert(null), 5000);
                  };
                  reader.readAsText(file);
                }}
              />
            </label>
          </div>
        </div>

        {/* 5. Data Maintenance */}
        <div className="bg-white rounded-2xl border border-rose-200/80 p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">Clear Local School Data</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Remove all locally cached student, fee, class, admission, and CMS operational records.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (window.confirm('Clear all locally saved school operational data from this browser?')) {
                SchoolStore.clearAllOperationalData();
                setSavedAlert('All local school data cleared cleanly.');
                setTimeout(() => setSavedAlert(null), 4000);
              }
            }}
            className="px-5 py-2.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shrink-0"
          >
            Clear All Data
          </button>
        </div>
      </form>
    </div>
  );
}
