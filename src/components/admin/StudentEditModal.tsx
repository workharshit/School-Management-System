'use client';

import React, { useState } from 'react';
import { SchoolStore, StoredStudent } from '@/lib/store/schoolData';
import { canManageStudentPasswords } from '@/lib/security/roles';

interface StudentEditModalProps {
  student: StoredStudent;
  onClose: () => void;
  onSaved?: () => void;
}

export function StudentEditModal({ student, onClose, onSaved }: StudentEditModalProps) {
  const canEditPassword = canManageStudentPasswords(SchoolStore.getActiveAdminSession().role);
  const [form, setForm] = useState({
    firstName: student.firstName,
    lastName: student.lastName,
    dob: student.dob,
    gender: student.gender || 'Male',
    rollNo: student.rollNo,
    fatherName: student.fatherName || student.guardianName || '',
    motherName: student.motherName || '',
    guardianPhone: student.guardianPhone || '',
    guardianEmail: student.guardianEmail || '',
    address: student.address || '',
    portalPassword: student.portalPassword || '',
    status: student.status || 'active',
  });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const updates: Partial<StoredStudent> = {
      firstName: form.firstName.trim(),
      lastName: form.lastName.trim(),
      dob: form.dob,
      gender: form.gender,
      rollNo: Number(form.rollNo) || student.rollNo,
      fatherName: form.fatherName.trim(),
      motherName: form.motherName.trim(),
      guardianName: form.fatherName.trim(),
      guardianPhone: form.guardianPhone.trim(),
      guardianEmail: form.guardianEmail.trim(),
      address: form.address.trim(),
      status: form.status as 'active' | 'inactive',
    };
    if (canEditPassword && form.portalPassword.trim()) {
      updates.portalPassword = form.portalPassword.trim();
    }
    SchoolStore.updateStudent(student.studentId, updates);
    if (onSaved) onSaved();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl space-y-5 my-8 max-h-[92vh] overflow-y-auto border border-black/[0.08]">
        <div className="flex items-start justify-between border-b border-black/[0.06] pb-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#0071E3]">
              Edit Personal &amp; Guardian Details
            </p>
            <h2 className="text-lg font-semibold text-[#1D1D1F] mt-0.5">
              {student.firstName} {student.lastName}{' '}
              <span className="font-mono text-xs text-[#6E6E73]">({student.studentId})</span>
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#F5F5F7] text-[#6E6E73] hover:text-[#1D1D1F] font-semibold text-sm"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-[#6E6E73] mb-1">First Name *</label>
              <input
                required
                value={form.firstName}
                onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-black/10 bg-[#F5F5F7] focus:bg-white outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#6E6E73] mb-1">Last Name *</label>
              <input
                required
                value={form.lastName}
                onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-black/10 bg-[#F5F5F7] focus:bg-white outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#6E6E73] mb-1">Roll No.</label>
              <input
                type="number"
                min={1}
                value={form.rollNo}
                onChange={(e) => setForm({ ...form, rollNo: Number(e.target.value) })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-black/10 bg-[#F5F5F7] focus:bg-white outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-[#6E6E73] mb-1">Date of Birth</label>
              <input
                type="date"
                value={form.dob}
                onChange={(e) => setForm({ ...form, dob: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-black/10 bg-[#F5F5F7] focus:bg-white outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#6E6E73] mb-1">Gender</label>
              <select
                value={form.gender}
                onChange={(e) => setForm({ ...form, gender: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-black/10 bg-[#F5F5F7] focus:bg-white outline-none"
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#6E6E73] mb-1">Account Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as 'active' | 'inactive' })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-black/10 bg-[#F5F5F7] focus:bg-white outline-none"
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#6E6E73] mb-1">Father&apos;s Name *</label>
              <input
                required
                value={form.fatherName}
                onChange={(e) => setForm({ ...form, fatherName: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-black/10 bg-[#F5F5F7] focus:bg-white outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#6E6E73] mb-1">Mother&apos;s Name</label>
              <input
                value={form.motherName}
                onChange={(e) => setForm({ ...form, motherName: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-black/10 bg-[#F5F5F7] focus:bg-white outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#6E6E73] mb-1">Mobile Number *</label>
              <input
                required
                value={form.guardianPhone}
                onChange={(e) => setForm({ ...form, guardianPhone: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-black/10 bg-[#F5F5F7] focus:bg-white outline-none font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#6E6E73] mb-1">Guardian Email</label>
              <input
                type="email"
                value={form.guardianEmail}
                onChange={(e) => setForm({ ...form, guardianEmail: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-black/10 bg-[#F5F5F7] focus:bg-white outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-[#6E6E73] mb-1">Residential Address</label>
            <input
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-black/10 bg-[#F5F5F7] focus:bg-white outline-none"
            />
          </div>

          {canEditPassword ? (
            <div className="p-4 rounded-2xl bg-[#F5F5F7] flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div className="flex-1">
                <label className="block font-semibold text-[#6E6E73] mb-1">
                  Portal Login Password (SuperAdmin &amp; General Admin)
                </label>
                <input
                  required
                  value={form.portalPassword}
                  onChange={(e) => setForm({ ...form, portalPassword: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-black/10 bg-white font-mono font-semibold text-[#1D1D1F]"
                />
              </div>
              <button
                type="button"
                onClick={() =>
                  setForm({ ...form, portalPassword: SchoolStore.generateRandomPassword() })
                }
                className="px-4 py-2 rounded-full bg-white border border-black/[0.08] font-semibold text-[#1D1D1F] hover:bg-slate-50 shrink-0"
              >
                🎲 Generate Random Password
              </button>
            </div>
          ) : (
            <div className="p-4 rounded-2xl bg-[#F5F5F7] text-xs text-[#6E6E73]">
              <span className="font-semibold text-[#1D1D1F]">Portal Login Password:</span> Locked.
              Only SuperAdmin and General Admin can view or edit student login passwords.
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-black/[0.06]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-full bg-[#F5F5F7] font-semibold text-[#1D1D1F]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white font-semibold shadow-xs"
            >
              Save Personal Info
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
