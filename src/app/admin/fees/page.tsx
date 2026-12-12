'use client';

import React, { useState, useEffect } from 'react';
import { SchoolStore, StoredFeeInvoice } from '@/lib/store/schoolData';
import { fetchInvoicesFromFirestore } from '@/lib/firebase/classesSync';
import { canWriteFinance } from '@/lib/security/roles';

export default function AdminFeesPage() {
  const [activeRole, setActiveRole] = useState('superadmin');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [paymentModalInvoice, setPaymentModalInvoice] = useState<StoredFeeInvoice | null>(null);
  const [paymentMode, setPaymentMode] = useState('UPI');
  const [txnRef, setTxnRef] = useState('');
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [invoices, setInvoices] = useState<StoredFeeInvoice[]>([]);

  useEffect(() => {
    const refresh = () => {
      setActiveRole(SchoolStore.getActiveAdminSession().role);
      setInvoices(SchoolStore.getInvoices());
    };
    refresh();
    const sess = SchoolStore.getActiveAdminSession();
    const classIds = SchoolStore.getClassesForUser(sess.role, sess.email).map((c) => c.id);
    fetchInvoicesFromFirestore(sess.role, classIds).then((remote) => {
      if (remote.length > 0) {
        SchoolStore.hydrateInvoices(remote);
        refresh();
      }
    });
    window.addEventListener('mcs_admin_session_change', refresh);
    window.addEventListener('mcs_store_mcs_invoices', refresh);
    return () => {
      window.removeEventListener('mcs_admin_session_change', refresh);
      window.removeEventListener('mcs_store_mcs_invoices', refresh);
    };
  }, []);

  const hasFinanceWrite = canWriteFinance(activeRole);

  const totalBilled = invoices.reduce((acc, inv) => acc + inv.amount, 0);
  const totalCollected = invoices.reduce((acc, inv) => acc + inv.paidAmount, 0);
  const totalOutstanding = totalBilled - totalCollected;
  const collectionRate = totalBilled > 0 ? Math.round((totalCollected / totalBilled) * 100) : 0;

  const handleRecordPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentModalInvoice) return;

    const receipt = `RCP-${Math.floor(1000 + Math.random() * 9000)}`;
    const fullMode = `${paymentMode} ${txnRef ? `(Ref: ${txnRef})` : ''}`.trim();
    SchoolStore.recordPayment(paymentModalInvoice.id, fullMode, receipt);
    setInvoices(SchoolStore.getInvoices());

    setSuccessMsg(`Payment recorded! Generated Receipt #${receipt}`);
    setTimeout(() => setSuccessMsg(null), 3500);
    setPaymentModalInvoice(null);
    setTxnRef('');
  };

  const filteredInvoices = invoices.filter((inv) => {
    const matchesSearch =
      inv.studentName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      inv.studentId.toLowerCase().includes(searchTerm.toLowerCase()) ||
      inv.id.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'ALL' || inv.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200/90 shadow-xs">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Fee Ledger &amp; Financial Collection
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Track student fee invoices, monitor term collections, and record offline payments.
          </p>
        </div>
        {!hasFinanceWrite && (
          <span className="px-3 py-1.5 rounded-full bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold shrink-0">
            👁️ Finance View Only
          </span>
        )}
      </div>

      {successMsg && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs font-bold animate-fadeIn">
          ✓ {successMsg}
        </div>
      )}

      {/* Financial KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs space-y-1">
          <p className="text-xs text-slate-500 font-medium">Total Billed</p>
          <p className="text-2xl font-extrabold text-slate-900">₹{totalBilled.toLocaleString()}</p>
          <p className="text-[10px] text-slate-400">Current Term Billings</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs space-y-1">
          <p className="text-xs text-slate-500 font-medium">Total Collected</p>
          <p className="text-2xl font-extrabold text-emerald-600">₹{totalCollected.toLocaleString()}</p>
          <p className="text-[10px] text-emerald-600 font-semibold">{collectionRate}% Collection Rate</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs space-y-1">
          <p className="text-xs text-slate-500 font-medium">Pending Arrears</p>
          <p className="text-2xl font-extrabold text-amber-600">₹{totalOutstanding.toLocaleString()}</p>
          <p className="text-[10px] text-amber-600 font-semibold">
            {invoices.filter((i) => i.status !== 'Paid').length} Unpaid Invoices
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs space-y-1">
          <p className="text-xs text-slate-500 font-medium">Overdue Accounts</p>
          <p className="text-2xl font-extrabold text-rose-600">
            {invoices.filter((i) => i.status === 'Overdue').length}
          </p>
          <p className="text-[10px] text-rose-600 font-semibold">Immediate Notice Required</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs">
        <div className="flex-1">
          <input
            type="text"
            placeholder="Search by student name, roll number, or invoice ID..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full text-xs px-3.5 py-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-cyan-500"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="text-xs px-3 py-2.5 border border-slate-200 rounded-lg bg-white font-medium text-slate-700"
        >
          <option value="ALL">All Payment Statuses</option>
          <option value="Paid">Paid</option>
          <option value="Pending">Pending</option>
          <option value="Overdue">Overdue</option>
        </select>
      </div>

      {/* Invoices Ledger Table */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-semibold">
              <tr>
                <th className="py-3.5 px-4">Invoice #</th>
                <th className="py-3.5 px-4">Student</th>
                <th className="py-3.5 px-4">Grade &amp; Term</th>
                <th className="py-3.5 px-4">Amount</th>
                <th className="py-3.5 px-4">Due Date</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredInvoices.map((inv) => (
                <tr key={inv.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3.5 px-4 font-mono font-bold text-slate-700">{inv.id}</td>
                  <td className="py-3.5 px-4">
                    <p className="font-bold text-slate-900">{inv.studentName}</p>
                    <p className="text-[10px] text-slate-400 font-mono">{inv.studentId}</p>
                  </td>
                  <td className="py-3.5 px-4">
                    <p className="font-semibold text-slate-800">{inv.grade}</p>
                    <p className="text-[10px] text-slate-500">{inv.term}</p>
                  </td>
                  <td className="py-3.5 px-4">
                    <p className="font-extrabold text-slate-900">₹{inv.amount.toLocaleString()}</p>
                    {inv.receiptNumber && (
                      <p className="text-[10px] text-emerald-600 font-mono">Receipt: {inv.receiptNumber}</p>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-slate-600">{inv.dueDate}</td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${
                        inv.status === 'Paid'
                          ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                          : inv.status === 'Pending'
                          ? 'bg-amber-100 text-amber-800 border-amber-300'
                          : 'bg-rose-100 text-rose-800 border-rose-300'
                      }`}
                    >
                      {inv.status}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right space-x-2">
                    {inv.status !== 'Paid' ? (
                      hasFinanceWrite ? (
                        <button
                          type="button"
                          onClick={() => setPaymentModalInvoice(inv)}
                          className="px-3 py-1 rounded-md bg-[#00b8e6] hover:bg-cyan-400 text-gray-950 font-bold text-[11px] shadow-xs"
                        >
                          Record Payment
                        </button>
                      ) : (
                        <span className="text-[11px] text-slate-400 font-medium">View Only</span>
                      )
                    ) : (
                      <span className="text-[11px] text-slate-400 font-medium">Cleared</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Record Payment Modal */}
      {paymentModalInvoice && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-slate-200">
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">Record Fee Payment</h2>
                <p className="text-xs text-slate-500">Invoice: {paymentModalInvoice.id}</p>
              </div>
              <button
                type="button"
                onClick={() => setPaymentModalInvoice(null)}
                className="text-slate-400 hover:text-slate-700 text-lg font-bold"
              >
                &times;
              </button>
            </div>

            <div className="bg-slate-50 p-3.5 rounded-xl space-y-1 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Student:</span>
                <span className="font-bold text-slate-900">{paymentModalInvoice.studentName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Fee Amount Due:</span>
                <span className="font-extrabold text-slate-900 text-sm">₹{paymentModalInvoice.amount.toLocaleString()}</span>
              </div>
            </div>

            <form onSubmit={handleRecordPayment} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Payment Method</label>
                <select
                  value={paymentMode}
                  onChange={(e) => setPaymentMode(e.target.value)}
                  className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg bg-white"
                >
                  <option value="UPI / QR Code">UPI / QR Code</option>
                  <option value="Cash Counter">Cash at Fee Counter</option>
                  <option value="Bank Cheque / DD">Bank Cheque / DD</option>
                  <option value="NEFT / Net Banking">NEFT / Net Banking</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Transaction / Cheque / Receipt Reference
                </label>
                <input
                  type="text"
                  placeholder="e.g. UTR-9821873812 or Cheque #09121"
                  value={txnRef}
                  onChange={(e) => setTxnRef(e.target.value)}
                  className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPaymentModalInvoice(null)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold text-gray-950 bg-[#00b8e6] hover:bg-cyan-400 rounded-lg shadow-xs"
                >
                  Confirm &amp; Generate Receipt
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
