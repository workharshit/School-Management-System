'use client';

import React, { useState, useEffect } from 'react';
import { SchoolStore, StoredFeeInvoice, StoredStudent } from '@/lib/store/schoolData';
import {
  fetchInvoicesFromFirestore,
  fetchStudentInvoicesFromFirestore,
} from '@/lib/firebase/classesSync';
import { canWriteFinance } from '@/lib/security/roles';

interface StudentFeeModalProps {
  student: StoredStudent;
  onClose: () => void;
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function getCurrentYearMonth(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function formatYearMonthLabel(ym: string): string {
  const [yStr, mStr] = ym.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  if (!y || !m || m < 1 || m > 12) return ym;
  return `${MONTH_NAMES[m - 1]} ${y}`;
}

export function StudentFeeModal({ student, onClose }: StudentFeeModalProps) {
  const [invoices, setInvoices] = useState<StoredFeeInvoice[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const defaultYm = getCurrentYearMonth();

  // Add Month-wise Fee State
  const [newFee, setNewFee] = useState({
    monthYm: defaultYm,
    month: formatYearMonthLabel(defaultYm),
    tuitionFee: 3500,
    busCharges: 900,
    otherCharges: 0,
    otherChargesLabel: 'Exam / Activity',
    paidAmount: 0,
    dueDate: `${defaultYm}-10`,
    paymentMode: 'UPI / Cash Counter',
  });

  // Inline Edit State
  const [editForm, setEditForm] = useState({
    month: '',
    tuitionFee: 0,
    busCharges: 0,
    otherCharges: 0,
    otherChargesLabel: '',
    paidAmount: 0,
    dueDate: '',
    paymentMode: '',
  });

  const refreshInvoices = () => {
    setInvoices(SchoolStore.getStudentInvoices(student.studentId));
  };

  useEffect(() => {
    refreshInvoices();
    const sess = SchoolStore.getActiveAdminSession();
    Promise.all([
      fetchInvoicesFromFirestore(sess.role, [student.classId]),
      fetchStudentInvoicesFromFirestore(student.studentId),
    ]).then(([classRemote, studentRemote]) => {
      const merged = [...classRemote, ...studentRemote];
      if (merged.length > 0) {
        SchoolStore.hydrateInvoices(merged);
        refreshInvoices();
      }
    });
    window.addEventListener('mcs_store_mcs_invoices', refreshInvoices);
    return () => window.removeEventListener('mcs_store_mcs_invoices', refreshInvoices);
  }, [student.studentId, student.classId]);

  const totalBilled = invoices.reduce((sum, i) => sum + i.amount, 0);
  const totalPaid = invoices.reduce((sum, i) => sum + i.paidAmount, 0);
  const totalDue = Math.max(0, totalBilled - totalPaid);
  const hasFinanceWrite = canWriteFinance(SchoolStore.getActiveAdminSession().role);

  const handleAddMonthFee = (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasFinanceWrite) return;
    const tuition = Number(newFee.tuitionFee) || 0;
    const bus = Number(newFee.busCharges) || 0;
    const other = Number(newFee.otherCharges) || 0;
    const total = tuition + bus + other;
    if (total <= 0) return;

    const paid = Math.min(total, Math.max(0, Number(newFee.paidAmount) || 0));
    const receiptNumber = paid > 0 ? `RCP-${Math.floor(1000 + Math.random() * 9000)}` : undefined;
    const invoiceObj: StoredFeeInvoice = {
      id: `INV-${student.studentId}-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 899)}`,
      studentId: student.studentId.trim().toUpperCase(),
      studentName: `${student.firstName} ${student.lastName}`,
      classId: student.classId,
      grade: `${student.className}-${student.sectionName}`,
      term: `${newFee.month} Monthly Fee`,
      month: newFee.month,
      tuitionFee: tuition,
      busCharges: bus,
      otherCharges: other,
      otherChargesLabel: newFee.otherChargesLabel || 'Misc',
      amount: total,
      paidAmount: paid,
      dueDate: newFee.dueDate,
      status: paid >= total ? 'Paid' : paid > 0 ? 'Partial' : 'Pending',
      paymentMode: paid > 0 ? newFee.paymentMode : undefined,
      receiptNumber,
    };

    SchoolStore.addInvoice(invoiceObj);

    setNotice(`Added ${newFee.month} fee (Total ₹${total.toLocaleString()}, Paid ₹${paid.toLocaleString()}).`);
    setTimeout(() => setNotice(null), 3500);
    setNewFee({ ...newFee, paidAmount: 0 });
  };

  const startEdit = (inv: StoredFeeInvoice) => {
    setEditingId(inv.id);
    setEditForm({
      month: inv.month || inv.term,
      tuitionFee: inv.tuitionFee !== undefined ? inv.tuitionFee : inv.amount,
      busCharges: inv.busCharges || 0,
      otherCharges: inv.otherCharges || 0,
      otherChargesLabel: inv.otherChargesLabel || 'Misc',
      paidAmount: inv.paidAmount,
      dueDate: inv.dueDate,
      paymentMode: inv.paymentMode || 'Cash / UPI',
    });
  };

  const handleSaveEdit = (invId: string) => {
    if (!hasFinanceWrite) return;
    const t = Number(editForm.tuitionFee) || 0;
    const b = Number(editForm.busCharges) || 0;
    const o = Number(editForm.otherCharges) || 0;
    const total = t + b + o;
    const paid = Math.min(total, Math.max(0, Number(editForm.paidAmount) || 0));
    const existing = invoices.find((i) => i.id === invId);
    const updates = {
      month: editForm.month,
      term: `${editForm.month} Monthly Fee`,
      tuitionFee: t,
      busCharges: b,
      otherCharges: o,
      otherChargesLabel: editForm.otherChargesLabel,
      amount: total,
      paidAmount: paid,
      dueDate: editForm.dueDate,
      paymentMode: paid > 0 ? editForm.paymentMode : undefined,
      receiptNumber: paid > 0 ? existing?.receiptNumber || `RCP-${Math.floor(1000 + Math.random() * 9000)}` : undefined,
    };

    SchoolStore.updateInvoice(invId, updates);
    setEditingId(null);
    setNotice('Fee breakdown & balance updated successfully.');
    setTimeout(() => setNotice(null), 3500);
  };

  const handleDeleteInvoice = (inv: StoredFeeInvoice) => {
    if (!hasFinanceWrite) return;
    SchoolStore.deleteInvoice(inv.id);
    setNotice(`Deleted invoice ${inv.month || inv.term}.`);
    setTimeout(() => setNotice(null), 3500);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-4xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-200/80 p-6 sm:p-8 space-y-6">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-slate-100 pb-4">
          <div>
            <div className="flex items-center space-x-2">
              <span className="px-2.5 py-0.5 rounded-full bg-slate-900 text-white font-mono text-[11px] font-bold">
                {student.studentId}
              </span>
              <span className="text-xs font-semibold text-slate-500">
                {student.className}-{student.sectionName} &bull; Father: {student.fatherName || student.guardianName}
              </span>
            </div>
            <h2 className="text-xl font-bold text-slate-900 mt-1 tracking-tight">
              {student.firstName} {student.lastName} — Month-wise Fee &amp; Bus Charges
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center font-bold text-lg"
          >
            &times;
          </button>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-3 gap-4">
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70">
            <span className="text-[11px] font-medium text-slate-500 block">Total Billed</span>
            <span className="text-2xl font-bold text-slate-900 tabular-nums">₹{totalBilled.toLocaleString()}</span>
          </div>
          <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200/80">
            <span className="text-[11px] font-medium text-emerald-700 block">Total Paid</span>
            <span className="text-2xl font-bold text-emerald-700 tabular-nums">₹{totalPaid.toLocaleString()}</span>
          </div>
          <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200/80">
            <span className="text-[11px] font-medium text-amber-800 block">Remaining Due</span>
            <span className="text-2xl font-bold text-amber-800 tabular-nums">₹{totalDue.toLocaleString()}</span>
          </div>
        </div>

        {notice && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs font-semibold">
            ✓ {notice}
          </div>
        )}

        {/* Add Month-wise Fee Form (SuperAdmin, General Admin & Finance Admin) */}
        {hasFinanceWrite ? (
          <form onSubmit={handleAddMonthFee} className="p-5 rounded-2xl bg-slate-50/80 border border-slate-200/80 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-slate-900">+ Add Month-wise Fee / Bus / Extra Charges</h3>
            <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
              New Total: ₹{(Number(newFee.tuitionFee || 0) + Number(newFee.busCharges || 0) + Number(newFee.otherCharges || 0)).toLocaleString()}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Billing Month &amp; Year
              </label>
              <input
                type="month"
                required
                value={newFee.monthYm}
                onChange={(e) => {
                  const ym = e.target.value;
                  setNewFee({
                    ...newFee,
                    monthYm: ym,
                    month: formatYearMonthLabel(ym),
                    dueDate: ym ? `${ym}-10` : newFee.dueDate,
                  });
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-medium"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Tuition Fee (₹)</label>
              <input
                type="number"
                min={0}
                value={newFee.tuitionFee}
                onChange={(e) => setNewFee({ ...newFee, tuitionFee: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Bus / Transport (₹)</label>
              <input
                type="number"
                min={0}
                value={newFee.busCharges}
                onChange={(e) => setNewFee({ ...newFee, busCharges: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Other Charges (₹)</label>
              <input
                type="number"
                min={0}
                value={newFee.otherCharges}
                onChange={(e) => setNewFee({ ...newFee, otherCharges: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Other Label</label>
              <input
                type="text"
                placeholder="Exam / Lab / Books"
                value={newFee.otherChargesLabel}
                onChange={(e) => setNewFee({ ...newFee, otherChargesLabel: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Paid Now (₹)</label>
              <input
                type="number"
                min={0}
                value={newFee.paidAmount}
                onChange={(e) => setNewFee({ ...newFee, paidAmount: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-2">
              <label className="text-[11px] text-slate-500">Due Date:</label>
              <input
                type="date"
                value={newFee.dueDate}
                onChange={(e) => setNewFee({ ...newFee, dueDate: e.target.value })}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
              />
            </div>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold shadow-xs transition-colors"
            >
              Add Month Fee Entry
            </button>
          </div>
        </form>
        ) : (
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold">
            👁️ Finance View Only — Only SuperAdmin, General Admin, and Finance Admin can add, edit, or delete fee entries.
          </div>
        )}

        {/* Existing Invoices Breakdown */}
        <div className="space-y-3">
          <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
            Student Month-wise Ledger ({invoices.length} entries)
          </h3>

          {invoices.length === 0 ? (
            <div className="p-6 text-center rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-500">
              No monthly fee entries yet for {student.firstName}. Add one above.
            </div>
          ) : (
            invoices.map((inv) => {
              const balance = Math.max(0, inv.amount - inv.paidAmount);
              const isEditing = editingId === inv.id;

              return (
                <div key={inv.id} className="p-4 rounded-2xl border border-slate-200 bg-white shadow-xs space-y-3">
                  {isEditing ? (
                    <div className="space-y-3 text-xs">
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 mb-1">Month / Label</label>
                          <input
                            type="text"
                            value={editForm.month}
                            onChange={(e) => setEditForm({ ...editForm, month: e.target.value })}
                            className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 mb-1">Tuition Fee (₹)</label>
                          <input
                            type="number"
                            min={0}
                            value={editForm.tuitionFee}
                            onChange={(e) => setEditForm({ ...editForm, tuitionFee: Number(e.target.value) })}
                            className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 mb-1">Bus Charges (₹)</label>
                          <input
                            type="number"
                            min={0}
                            value={editForm.busCharges}
                            onChange={(e) => setEditForm({ ...editForm, busCharges: Number(e.target.value) })}
                            className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 mb-1">Other Charges (₹)</label>
                          <input
                            type="number"
                            min={0}
                            value={editForm.otherCharges}
                            onChange={(e) => setEditForm({ ...editForm, otherCharges: Number(e.target.value) })}
                            className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 mb-1">Paid Amount (₹)</label>
                          <input
                            type="number"
                            min={0}
                            value={editForm.paidAmount}
                            onChange={(e) => setEditForm({ ...editForm, paidAmount: Number(e.target.value) })}
                            className="w-full px-2.5 py-1.5 border border-emerald-300 bg-emerald-50/40 rounded-lg font-bold"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 mb-1">Payment Mode</label>
                          <input
                            type="text"
                            value={editForm.paymentMode}
                            onChange={(e) => setEditForm({ ...editForm, paymentMode: e.target.value })}
                            className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg"
                          />
                        </div>
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="px-3 py-1.5 rounded-lg bg-slate-100 font-bold text-slate-600"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSaveEdit(inv.id)}
                          className="px-4 py-1.5 rounded-lg bg-slate-900 text-white font-bold"
                        >
                          Save Changes
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                      <div className="space-y-1">
                        <div className="flex items-center space-x-2">
                          <span className="font-bold text-slate-900 text-sm">{inv.month || inv.term}</span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              inv.status === 'Paid'
                                ? 'bg-emerald-100 text-emerald-800'
                                : inv.status === 'Partial'
                                ? 'bg-cyan-100 text-cyan-800'
                                : inv.status === 'Overdue'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {inv.status}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500">
                          Tuition: ₹{(inv.tuitionFee ?? inv.amount).toLocaleString()} &bull; Bus: ₹{(inv.busCharges ?? 0).toLocaleString()} &bull; {inv.otherChargesLabel || 'Other'}: ₹{(inv.otherCharges ?? 0).toLocaleString()}
                        </p>
                        <p className="text-[10px] text-slate-400 font-mono">
                          {inv.id} &bull; Due: {inv.dueDate} {inv.paymentMode ? `• ${inv.paymentMode}` : ''}
                        </p>
                      </div>

                      <div className="flex items-center gap-4 shrink-0">
                        <div className="text-right tabular-nums">
                          <p className="font-bold text-slate-900">
                            Paid ₹{inv.paidAmount.toLocaleString()} / ₹{inv.amount.toLocaleString()}
                          </p>
                          <p className={`text-[11px] font-bold ${balance > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>
                            Balance: ₹{balance.toLocaleString()}
                          </p>
                        </div>

                        {hasFinanceWrite && (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => startEdit(inv)}
                              className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-[11px]"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteInvoice(inv)}
                              className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-[11px]"
                            >
                              Delete
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
