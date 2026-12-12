'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '@/lib/firebase/config';
import { SchoolStore, StoredApprovalRequest } from '@/lib/store/schoolData';
import {
  fetchApprovalsFromFirestore,
  syncInvoiceToFirestore,
} from '@/lib/firebase/classesSync';

export default function ApprovalsPage() {
  const [requests, setRequests] = useState<StoredApprovalRequest[]>([]);
  const [filterStatus, setFilterStatus] = useState<'Pending' | 'Approved' | 'Rejected' | 'All'>('Pending');
  const [session, setSession] = useState<{ role: string; email: string }>({
    role: 'superadmin',
    email: '',
  });
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectNote, setRejectNote] = useState('');

  const syncData = () => {
    const sess = SchoolStore.getActiveAdminSession();
    setSession(sess);
    const all = SchoolStore.getApprovalRequests();
    if (sess.role === 'superadmin') {
      setRequests(all);
    } else {
      const myEmail = sess.email.trim().toLowerCase();
      setRequests(all.filter((r) => r.requestedBy.trim().toLowerCase() === myEmail));
    }
  };

  const loadRemoteApprovals = async () => {
    const sess = SchoolStore.getActiveAdminSession();
    if (sess.role === 'superadmin') {
      const remote = await fetchApprovalsFromFirestore('superadmin', sess.email);
      if (remote.length > 0) {
        SchoolStore.hydrateApprovals(remote);
      }
      syncData();
    }
  };

  useEffect(() => {
    syncData();
    const unsubAuth = onAuthStateChanged(auth, (user) => {
      if (user) {
        void loadRemoteApprovals();
      }
    });
    if (auth.currentUser) {
      void loadRemoteApprovals();
    }
    const evs = ['mcs_store_mcs_approvals', 'mcs_admin_session_change'];
    evs.forEach((ev) => window.addEventListener(ev, syncData));
    return () => {
      unsubAuth();
      evs.forEach((ev) => window.removeEventListener(ev, syncData));
    };
  }, []);

  const isSuperAdmin = session.role === 'superadmin';

  const counts = useMemo(
    () => ({
      Pending: requests.filter((r) => r.status === 'Pending').length,
      Approved: requests.filter((r) => r.status === 'Approved').length,
      Rejected: requests.filter((r) => r.status === 'Rejected').length,
      All: requests.length,
    }),
    [requests]
  );

  const visibleRequests = useMemo(() => {
    if (filterStatus === 'All') return requests;
    return requests.filter((r) => r.status === filterStatus);
  }, [requests, filterStatus]);

  const showToast = (type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 5000);
  };

  const handleApprove = async (id: string) => {
    if (!isSuperAdmin) return;
    const target = requests.find((r) => r.id === id);
    const res = SchoolStore.approveRequest(id, session.email);
    if (!res.ok) {
      showToast('err', res.error || 'Could not approve request.');
      syncData();
      return;
    }

    // Verify live Firestore persistence for fee approvals
    if (
      target &&
      (target.actionType === 'FEE_NEW_HIGH_VALUE' ||
        target.actionType === 'FEE_PAYMENT_HIGH_VALUE' ||
        target.actionType === 'FEE_INVOICE_EDIT' ||
        target.actionType === 'FEE_PAID_ROLLBACK')
    ) {
      const invId = target.payload?.invoice?.id || target.payload?.invoiceId;
      const latestInv = SchoolStore.getInvoices().find((i) => i.id === invId);
      if (latestInv) {
        const fsRes = await syncInvoiceToFirestore(latestInv);
        if (!fsRes.ok) {
          showToast(
            'err',
            `Applied locally, but Firestore rejected fee_invoices write (${fsRes.error}). Make sure fee_invoices has "allow write: if isSuperAdmin();" published in Firebase Console!`
          );
          syncData();
          return;
        }
      }
    }

    showToast('ok', 'Approved & applied to live database! Logged to Audit Trail.');
    syncData();
  };

  const handleReject = (id: string) => {
    if (!isSuperAdmin) return;
    SchoolStore.rejectRequest(id, session.email, rejectNote.trim() || 'Rejected by SuperAdmin');
    setRejectingId(null);
    setRejectNote('');
    showToast('ok', 'Request rejected. No changes were applied.');
    syncData();
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#6E6E73]">
            {isSuperAdmin ? 'SuperAdmin Maker-Checker Queue' : 'My Submitted Approval Requests'}
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-[#1D1D1F] mt-1">
            {isSuperAdmin ? 'Verification & Approvals' : 'My Pending Approvals'}
          </h1>
          <p className="text-sm text-[#6E6E73] mt-1">
            {isSuperAdmin
              ? 'Verify and approve sensitive teacher/staff changes before they take effect.'
              : 'Track sensitive changes you submitted for SuperAdmin verification.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#F5F5F7] rounded-2xl border border-black/[0.06]">
          {(['Pending', 'Approved', 'Rejected', 'All'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilterStatus(tab)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                filterStatus === tab
                  ? 'bg-white text-[#1D1D1F] shadow-2xs'
                  : 'text-[#6E6E73] hover:text-[#1D1D1F]'
              }`}
            >
              {tab} ({counts[tab]})
            </button>
          ))}
        </div>
      </div>

      {toast && (
        <div
          className={`p-4 rounded-2xl text-xs font-semibold border ${
            toast.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          {toast.type === 'ok' ? '✓ ' : '⚠ '}
          {toast.text}
        </div>
      )}

      {visibleRequests.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-black/[0.06] space-y-2">
          <p className="text-base font-semibold text-[#1D1D1F]">
            No {filterStatus.toLowerCase()} approval requests
          </p>
          <p className="text-xs text-[#6E6E73]">
            High-value fee payments, paid rollbacks, published result edits, back-dated attendance, and bulk imports appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {visibleRequests.map((req) => (
            <div
              key={req.id}
              className="bg-white rounded-3xl p-6 border border-black/[0.06] shadow-[0_4px_20px_rgba(0,0,0,0.03)] space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                        req.status === 'Pending'
                          ? 'bg-amber-100 text-amber-800'
                          : req.status === 'Approved'
                          ? 'bg-emerald-100 text-emerald-800'
                          : req.status === 'Rejected'
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {req.status}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#F5F5F7] text-[#1D1D1F] font-mono text-[10px] font-semibold">
                      {req.actionType}
                    </span>
                    {req.className && (
                      <span className="text-xs font-semibold text-[#6E6E73]">
                        Class {req.className}
                      </span>
                    )}
                  </div>
                  <h3 className="text-base font-semibold text-[#1D1D1F]">{req.title}</h3>
                  <p className="text-xs text-[#6E6E73]">{req.description}</p>
                </div>

                <div className="text-left sm:text-right text-[11px] text-[#6E6E73] shrink-0 space-y-0.5">
                  <p>
                    Requested by: <strong className="text-[#1D1D1F]">{req.requestedBy}</strong>
                  </p>
                  <p>{new Date(req.requestedAt).toLocaleString()}</p>
                  {req.status === 'Pending' && (
                    <p className="text-amber-700 font-medium">
                      Expires {new Date(req.expiresAt).toLocaleDateString()}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Before (Current)
                  </p>
                  <p className="font-medium text-slate-800">{req.beforeSummary}</p>
                </div>
                <div className="p-3.5 rounded-2xl bg-sky-50/70 border border-sky-200/80">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-sky-700 mb-1">
                    After (Proposed Change)
                  </p>
                  <p className="font-semibold text-slate-900">{req.afterSummary}</p>
                </div>
              </div>

              <div className="text-xs text-[#6E6E73] bg-[#F5F5F7]/70 px-3.5 py-2.5 rounded-xl">
                <strong className="text-[#1D1D1F]">Reason / Note:</strong> {req.reason}
                {req.reviewNote && (
                  <span className="block mt-1 text-rose-700">
                    <strong>Review Note:</strong> {req.reviewNote}
                  </span>
                )}
              </div>

              {isSuperAdmin && req.status === 'Pending' && (
                <div className="pt-2 border-t border-black/[0.05] flex flex-wrap items-center justify-end gap-2">
                  {rejectingId === req.id ? (
                    <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                      <input
                        type="text"
                        placeholder="Optional rejection reason..."
                        value={rejectNote}
                        onChange={(e) => setRejectNote(e.target.value)}
                        className="px-3 py-2 rounded-xl border border-black/10 text-xs min-w-[220px] flex-1"
                      />
                      <button
                        type="button"
                        onClick={() => handleReject(req.id)}
                        className="px-4 py-2 rounded-full bg-rose-600 text-white text-xs font-semibold"
                      >
                        Confirm Reject
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRejectingId(null);
                          setRejectNote('');
                        }}
                        className="px-3 py-2 rounded-full bg-[#F5F5F7] text-xs font-semibold text-[#6E6E73]"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => setRejectingId(req.id)}
                        className="px-4 py-2 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold"
                      >
                        ✕ Reject
                      </button>
                      <button
                        type="button"
                        onClick={() => handleApprove(req.id)}
                        className="px-5 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-2xs"
                      >
                        ✓ Approve &amp; Apply
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
