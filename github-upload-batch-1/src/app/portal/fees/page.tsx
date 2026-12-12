'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  SchoolStore,
  StoredFeeInvoice,
  StoredStudent,
} from '@/lib/store/schoolData';

export default function FeePaymentsPage() {
  const [student, setStudent] = useState<StoredStudent | null>(null);
  const [invoices, setInvoices] = useState<StoredFeeInvoice[]>([]);
  const [infoInvoice, setInfoInvoice] = useState<StoredFeeInvoice | null>(null);

  const loadData = () => {
    const active = SchoolStore.getActivePortalStudent();
    setStudent(active);
    if (active) {
      setInvoices(SchoolStore.getStudentInvoices(active.studentId));
    } else {
      setInvoices([]);
    }
  };

  useEffect(() => {
    loadData();
    window.addEventListener('mcs_store_mcs_invoices', loadData);
    window.addEventListener('mcs_store_mcs_students', loadData);
    window.addEventListener('mcs_portal_session_change', loadData);
    return () => {
      window.removeEventListener('mcs_store_mcs_invoices', loadData);
      window.removeEventListener('mcs_store_mcs_students', loadData);
      window.removeEventListener('mcs_portal_session_change', loadData);
    };
  }, []);

  const totalBilled = invoices.reduce((sum, i) => sum + i.amount, 0);
  const totalPaid = invoices.reduce((sum, i) => sum + (i.paidAmount || 0), 0);
  const totalDue = Math.max(0, totalBilled - totalPaid);

  if (!student) {
    return (
      <div className="bg-white rounded-3xl p-10 text-center border border-black/[0.06] shadow-sm max-w-lg mx-auto my-12 space-y-4">
        <div className="text-3xl">🔒</div>
        <h1 className="text-xl font-semibold text-[#1D1D1F]">Private Student Session Required</h1>
        <p className="text-sm text-[#6E6E73]">
          Sign in with your unique Student ID and password to view your fee &amp; bus ledger.
        </p>
        <Link
          href="/login"
          className="inline-flex px-5 py-2.5 rounded-full bg-[#0071E3] text-white text-sm font-semibold"
        >
          Sign In to Portal
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#6E6E73]">
            {student
              ? `${student.firstName} ${student.lastName} • ${student.studentId} • ${student.className}-${student.sectionName}`
              : 'Student Fee Account'}
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-[#1D1D1F] mt-1">
            Fees, Bus &amp; Month-Wise Ledger
          </h1>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="px-4 py-2 rounded-full bg-white border border-black/[0.08] text-xs font-semibold text-[#1D1D1F] hover:bg-slate-50 shadow-2xs self-start sm:self-auto"
        >
          Print Statement
        </button>
      </div>

      {/* Apple-style Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-3xl p-6 border border-black/[0.06] shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
          <p className="text-xs font-medium text-[#6E6E73]">Total Billed</p>
          <p className="text-3xl font-semibold text-[#1D1D1F] mt-2 tabular-nums">
            ₹{totalBilled.toLocaleString('en-IN')}
          </p>
          <p className="text-xs text-[#6E6E73] mt-1">Tuition + Bus + Other charges</p>
        </div>

        <div className="bg-white rounded-3xl p-6 border border-black/[0.06] shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
          <p className="text-xs font-medium text-[#6E6E73]">Total Paid</p>
          <p className="text-3xl font-semibold text-emerald-600 mt-2 tabular-nums">
            ₹{totalPaid.toLocaleString('en-IN')}
          </p>
          <p className="text-xs text-[#6E6E73] mt-1">Verified by Accounts Office</p>
        </div>

        <div className="bg-white rounded-3xl p-6 border border-black/[0.06] shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
          <p className="text-xs font-medium text-[#6E6E73]">Remaining Balance</p>
          <p
            className={`text-3xl font-semibold mt-2 tabular-nums ${
              totalDue > 0 ? 'text-rose-600' : 'text-emerald-600'
            }`}
          >
            ₹{totalDue.toLocaleString('en-IN')}
          </p>
          <p className="text-xs text-[#6E6E73] mt-1">
            {totalDue > 0 ? 'Due for settlement' : 'Nothing pending'}
          </p>
        </div>
      </div>

      {/* Detailed Month-wise Breakdown Table */}
      <div className="bg-white rounded-3xl border border-black/[0.06] shadow-[0_4px_20px_rgba(0,0,0,0.03)] overflow-hidden">
        <div className="px-6 py-5 border-b border-black/[0.05] flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#1D1D1F]">
            Month-Wise Fee Breakdown
          </h2>
          <span className="text-xs text-[#6E6E73]">
            Updates automatically when edited by Admin
          </span>
        </div>

        {invoices.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#6E6E73]">
            No fee records found for {student?.studentId || 'this student'}.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F5F5F7] text-[#6E6E73] font-semibold uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="py-3.5 px-6">Month / Period</th>
                  <th className="py-3.5 px-4 text-right">Tuition</th>
                  <th className="py-3.5 px-4 text-right">Bus Fee</th>
                  <th className="py-3.5 px-4 text-right">Other Charges</th>
                  <th className="py-3.5 px-4 text-right">Total Billed</th>
                  <th className="py-3.5 px-4 text-right">Paid</th>
                  <th className="py-3.5 px-4 text-right">Remaining</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.05]">
                {invoices.map((inv) => {
                  const tuition = inv.tuitionFee ?? inv.amount;
                  const bus = inv.busCharges ?? 0;
                  const other = inv.otherCharges ?? 0;
                  const paid = inv.paidAmount || 0;
                  const remaining = Math.max(0, inv.amount - paid);

                  return (
                    <tr key={inv.id} className="hover:bg-[#F5F5F7]/50 transition-colors">
                      <td className="py-4 px-6">
                        <p className="font-semibold text-[#1D1D1F]">{inv.month || inv.term}</p>
                        <p className="text-[11px] text-[#6E6E73]">
                          Due {inv.dueDate}
                          {inv.receiptNumber ? ` • Receipt ${inv.receiptNumber}` : ''}
                        </p>
                      </td>
                      <td className="py-4 px-4 text-right font-mono text-[#1D1D1F] tabular-nums">
                        ₹{tuition.toLocaleString('en-IN')}
                      </td>
                      <td className="py-4 px-4 text-right font-mono text-[#1D1D1F] tabular-nums">
                        ₹{bus.toLocaleString('en-IN')}
                      </td>
                      <td className="py-4 px-4 text-right font-mono text-[#1D1D1F] tabular-nums">
                        <span>₹{other.toLocaleString('en-IN')}</span>
                        {other > 0 && inv.otherChargesLabel && inv.otherChargesLabel !== 'None' && (
                          <span className="block text-[10px] font-sans text-[#6E6E73]">
                            {inv.otherChargesLabel}
                          </span>
                        )}
                      </td>
                      <td className="py-4 px-4 text-right font-mono font-semibold text-[#1D1D1F] tabular-nums">
                        ₹{inv.amount.toLocaleString('en-IN')}
                      </td>
                      <td className="py-4 px-4 text-right font-mono font-semibold text-emerald-600 tabular-nums">
                        ₹{paid.toLocaleString('en-IN')}
                      </td>
                      <td
                        className={`py-4 px-4 text-right font-mono font-semibold tabular-nums ${
                          remaining > 0 ? 'text-rose-600' : 'text-[#6E6E73]'
                        }`}
                      >
                        ₹{remaining.toLocaleString('en-IN')}
                      </td>
                      <td className="py-4 px-4">
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                            inv.status === 'Paid'
                              ? 'bg-emerald-100 text-emerald-800'
                              : inv.status === 'Partial'
                              ? 'bg-amber-100 text-amber-800'
                              : inv.status === 'Overdue'
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-sky-100 text-sky-800'
                          }`}
                        >
                          {inv.status}
                        </span>
                      </td>
                      <td className="py-4 px-6 text-right">
                        {remaining > 0 ? (
                          <button
                            type="button"
                            onClick={() => setInfoInvoice(inv)}
                            className="px-3.5 py-1.5 rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white text-[11px] font-semibold transition-colors"
                          >
                            Pay ₹{remaining.toLocaleString('en-IN')}
                          </button>
                        ) : (
                          <span className="text-[11px] font-medium text-[#6E6E73]">
                            {inv.paymentMode || 'Settled'}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Read-Only Offline Payment Instructions Modal */}
      {infoInvoice && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-5 border border-black/[0.08]">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[11px] font-medium text-[#6E6E73] uppercase tracking-wider">
                  Offline Payment Only
                </p>
                <h3 className="text-xl font-semibold text-[#1D1D1F] mt-0.5">
                  {infoInvoice.month || infoInvoice.term}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInfoInvoice(null)}
                className="w-8 h-8 rounded-full bg-[#F5F5F7] text-[#6E6E73] hover:text-[#1D1D1F] font-semibold text-sm"
              >
                ✕
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-[#F5F5F7] space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-[#6E6E73]">Total Billed</span>
                <span className="font-mono font-medium">₹{infoInvoice.amount.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6E6E73]">Already Paid</span>
                <span className="font-mono text-emerald-600 font-medium">
                  ₹{(infoInvoice.paidAmount || 0).toLocaleString('en-IN')}
                </span>
              </div>
              <div className="pt-2 border-t border-black/[0.08] flex justify-between text-sm font-semibold text-[#1D1D1F]">
                <span>Balance Due (Offline)</span>
                <span className="font-mono text-rose-600">
                  ₹{Math.max(0, infoInvoice.amount - (infoInvoice.paidAmount || 0)).toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed">
              Online fee payment is disabled. Please pay this amount offline at the{' '}
              <strong>School Accounts Counter</strong>. Once verified by the school office, your receipt and status will update here automatically.
            </div>

            <button
              type="button"
              onClick={() => setInfoInvoice(null)}
              className="w-full py-2.5 rounded-full bg-[#1D1D1F] text-white text-xs font-semibold"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
