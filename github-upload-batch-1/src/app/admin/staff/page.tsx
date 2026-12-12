'use client';

import React, { useEffect, useState } from 'react';
import { SchoolStore, StoredStaffMember } from '@/lib/store/schoolData';
import {
  CREATABLE_STAFF_ROLES,
  formatAdminRoleLabel,
} from '@/lib/security/roles';

type StaffMember = StoredStaffMember;

function generateStrongPassword(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#$';
  let out = 'Mcs@';
  for (let i = 0; i < 8; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export default function AdminStaffPage() {
  const [activeRole, setActiveRole] = useState<string>('superadmin');
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [resetTarget, setResetTarget] = useState<StaffMember | null>(null);
  const [newResetPassword, setNewResetPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [notification, setNotification] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [staffList, setStaffList] = useState<StaffMember[]>([]);

  const [newAdmin, setNewAdmin] = useState({
    name: '',
    email: '',
    password: '',
    department: 'Academics',
    designation: 'Teacher',
    role: 'teacher' as StaffMember['role'],
  });

  const loadRemoteStaff = async () => {
    const sess = SchoolStore.getActiveAdminSession();
    setActiveRole(sess.role);
    if (sess.role !== 'superadmin') return;

    try {
      const res = await fetch('/api/admin/staff/invite');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.staff) && data.staff.length > 0) {
          setStaffList(data.staff);
          return;
        }
      }
    } catch {
      // fall back to local cache if unavailable
    }
    setStaffList(SchoolStore.getStaff());
  };

  useEffect(() => {
    void loadRemoteStaff();
    const onSess = () => {
      const sess = SchoolStore.getActiveAdminSession();
      setActiveRole(sess.role);
      if (sess.role === 'superadmin') {
        void loadRemoteStaff();
      }
    };
    window.addEventListener('mcs_admin_session_change', onSess);
    return () => window.removeEventListener('mcs_admin_session_change', onSess);
  }, []);

  if (activeRole !== 'superadmin') {
    return (
      <div className="max-w-lg mx-auto mt-16 bg-white rounded-3xl border border-black/[0.06] p-8 text-center space-y-3 shadow-xs">
        <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-700 mx-auto flex items-center justify-center text-xl">
          🔒
        </div>
        <h1 className="text-lg font-semibold text-[#1D1D1F]">SuperAdmin Access Only</h1>
        <p className="text-xs text-[#6E6E73] leading-relaxed">
          Only the single SuperAdmin can create or manage Admin, Teacher, Finance, Support, and App Admin accounts.
        </p>
      </div>
    );
  }

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAdmin.name.trim() || !newAdmin.email.trim() || !newAdmin.password) return;
    setIsSubmitting(true);
    setModalError(null);

    try {
      const res = await fetch('/api/admin/staff/invite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newAdmin),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data?.success) {
        setModalError(data?.error || 'Could not create admin account.');
        setIsSubmitting(false);
        return;
      }

      const created: StaffMember = data.staff;
      SchoolStore.addStaffMember(created);
      setStaffList((prev) => [created, ...prev.filter((p) => p.email !== created.email)]);
      setIsCreateModalOpen(false);
      setNewAdmin({
        name: '',
        email: '',
        password: '',
        department: 'Academics',
        designation: 'Teacher',
        role: 'teacher',
      });
      setNotification(
        data.emailSent
          ? `Account created for ${created.email} (${formatAdminRoleLabel(created.role)}) and welcome email sent via Brevo.`
          : `Account created for ${created.email} (${formatAdminRoleLabel(created.role)}). Share the password securely — email OTP is active on login.`
      );
      setTimeout(() => setNotification(null), 6000);
    } catch (err: any) {
      setModalError(err?.message || 'Network error creating account.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRoleUpdate = async (staff: StaffMember, nextRole: StaffMember['role']) => {
    if (!staff.uid) {
      SchoolStore.updateStaffRole(staff.id, nextRole);
      setStaffList((prev) => prev.map((s) => (s.id === staff.id ? { ...s, role: nextRole } : s)));
      return;
    }

    setErrorBanner(null);
    const res = await fetch('/api/admin/staff/invite', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uid: staff.uid, role: nextRole }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.success) {
      setErrorBanner(data?.error || 'Failed to update admin role.');
      return;
    }

    setStaffList((prev) => prev.map((s) => (s.uid === staff.uid ? { ...s, role: nextRole } : s)));
    setNotification(`Updated ${staff.email} to ${formatAdminRoleLabel(nextRole)}.`);
    setTimeout(() => setNotification(null), 4000);
  };

  const handleToggleDisable = async (staff: StaffMember) => {
    if (!staff.uid) return;
    const nextDisabled = !staff.disabled;
    setErrorBanner(null);

    const res = await fetch('/api/admin/staff/invite', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uid: staff.uid, disabled: nextDisabled }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.success) {
      setErrorBanner(data?.error || 'Failed to update account status.');
      return;
    }

    setStaffList((prev) =>
      prev.map((s) =>
        s.uid === staff.uid
          ? { ...s, disabled: nextDisabled, status: nextDisabled ? 'Disabled' : 'Active' }
          : s
      )
    );
    setNotification(
      nextDisabled ? `Disabled login for ${staff.email}.` : `Re-enabled login for ${staff.email}.`
    );
    setTimeout(() => setNotification(null), 4000);
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget?.uid || newResetPassword.length < 8) return;
    setIsSubmitting(true);
    setModalError(null);

    const res = await fetch('/api/admin/staff/invite', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uid: resetTarget.uid, password: newResetPassword }),
    });
    const data = await res.json().catch(() => ({}));
    setIsSubmitting(false);

    if (!res.ok || !data?.success) {
      setModalError(data?.error || 'Failed to reset password.');
      return;
    }

    setNotification(`Password updated for ${resetTarget.email}.`);
    setTimeout(() => setNotification(null), 4000);
    setResetTarget(null);
    setNewResetPassword('');
  };

  const selectedRoleMeta = CREATABLE_STAFF_ROLES.find((r) => r.value === newAdmin.role);

  const filteredStaff = staffList.filter((staff) => {
    const q = searchTerm.toLowerCase();
    const matchesSearch =
      staff.name.toLowerCase().includes(q) ||
      staff.email.toLowerCase().includes(q) ||
      staff.department.toLowerCase().includes(q);
    const matchesRole = roleFilter === 'ALL' || staff.role === roleFilter;
    return matchesSearch && matchesRole;
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-6 rounded-3xl border border-black/[0.06] shadow-xs">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-[10px] font-bold text-amber-800 mb-1.5">
            👑 SUPERADMIN EXCLUSIVE
          </div>
          <h1 className="text-2xl font-semibold text-[#1D1D1F] tracking-tight">
            Admin &amp; Staff Accounts
          </h1>
          <p className="text-xs text-[#6E6E73] mt-1">
            Create role-locked admin logins with email &amp; password. Every login automatically requires Email OTP.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setModalError(null);
            setIsCreateModalOpen(true);
          }}
          className="px-5 py-2.5 bg-[#0071E3] hover:bg-[#0077ED] text-white font-semibold text-xs rounded-full shadow-xs transition-colors shrink-0"
        >
          + Create Admin Account
        </button>
      </div>

      {/* Role Access Guide */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {CREATABLE_STAFF_ROLES.map((item) => (
          <div
            key={item.value}
            className="bg-white rounded-2xl p-4 border border-black/[0.06] space-y-1 shadow-2xs"
          >
            <p className="text-xs font-bold text-[#1D1D1F]">{item.label}</p>
            <p className="text-[11px] text-[#6E6E73] leading-relaxed">{item.description}</p>
          </div>
        ))}
      </div>

      {notification && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl text-emerald-900 text-xs font-semibold">
          ✓ {notification}
        </div>
      )}

      {errorBanner && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-2xl text-rose-900 text-xs font-semibold">
          ⚠️ {errorBanner}
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 bg-white p-4 rounded-2xl border border-black/[0.06] shadow-2xs">
        <div className="flex-1">
          <input
            type="text"
            placeholder="Search by name, email, or department..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full text-xs px-4 py-2.5 border border-black/10 bg-[#F5F5F7] rounded-xl focus:bg-white focus:border-[#0071E3] outline-none"
          />
        </div>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="text-xs px-3.5 py-2.5 border border-black/10 rounded-xl bg-white font-medium text-[#1D1D1F]"
        >
          <option value="ALL">All Roles</option>
          {CREATABLE_STAFF_ROLES.map((r) => (
            <option key={r.value} value={r.value}>
              {r.label}
            </option>
          ))}
        </select>
      </div>

      {/* Staff Table */}
      <div className="bg-white rounded-3xl border border-black/[0.06] shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F5F5F7] border-b border-black/[0.06] text-[#6E6E73] uppercase font-semibold">
              <tr>
                <th className="py-3.5 px-4">Account</th>
                <th className="py-3.5 px-4">Department &amp; Title</th>
                <th className="py-3.5 px-4">Assigned Role</th>
                <th className="py-3.5 px-4">2FA Security</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.05]">
              {filteredStaff.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-xs text-[#6E6E73]">
                    No admin or teacher accounts created yet. Click <strong>+ Create Admin Account</strong> above to add one.
                  </td>
                </tr>
              ) : (
                filteredStaff.map((staff) => (
                  <tr key={staff.uid || staff.id} className="hover:bg-[#F5F5F7]/60 transition-colors">
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-[#1D1D1F]">{staff.name}</p>
                      <p className="text-[11px] font-mono text-[#6E6E73]">{staff.email}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-medium text-[#1D1D1F]">{staff.designation}</p>
                      <p className="text-[11px] text-[#6E6E73]">{staff.department}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      {staff.role === 'superadmin' ? (
                        <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900">
                          SuperAdmin
                        </span>
                      ) : (
                        <select
                          aria-label={`Role for ${staff.name}`}
                          value={staff.role}
                          onChange={(e) =>
                            void handleRoleUpdate(staff, e.target.value as StaffMember['role'])
                          }
                          className="px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border border-black/10 bg-[#F5F5F7] text-[#1D1D1F] cursor-pointer"
                        >
                          {CREATABLE_STAFF_ROLES.map((r) => (
                            <option key={r.value} value={r.value}>
                              {r.label}
                            </option>
                          ))}
                        </select>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="text-emerald-700 font-semibold text-[11px]">
                        ✓ Email OTP Enabled
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                          staff.disabled || staff.status === 'Disabled'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {staff.disabled || staff.status === 'Disabled' ? 'Disabled' : 'Active'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right space-x-2">
                      {staff.uid && staff.role !== 'superadmin' && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setModalError(null);
                              setNewResetPassword('');
                              setResetTarget(staff);
                            }}
                            className="px-3 py-1 rounded-full bg-[#F5F5F7] hover:bg-black/10 text-[11px] font-semibold text-[#1D1D1F]"
                          >
                            Reset Password
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleToggleDisable(staff)}
                            className={`px-3 py-1 rounded-full text-[11px] font-semibold ${
                              staff.disabled
                                ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                            }`}
                          >
                            {staff.disabled ? 'Enable' : 'Disable'}
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Admin Account Modal */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-black/[0.08]">
            <div className="flex items-start justify-between border-b border-black/[0.06] pb-3">
              <div>
                <h2 className="text-base font-semibold text-[#1D1D1F]">
                  Create Admin / Teacher Account
                </h2>
                <p className="text-[11px] text-[#6E6E73]">
                  Directly provisions Firebase Auth login &amp; role access.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                className="text-[#6E6E73] hover:text-[#1D1D1F] text-lg font-bold"
              >
                &times;
              </button>
            </div>

            {modalError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-2xl text-rose-900 text-xs font-medium">
                {modalError}
              </div>
            )}

            <form onSubmit={handleCreateAdmin} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-[#1D1D1F] mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Rajesh Kumar"
                  value={newAdmin.name}
                  onChange={(e) => setNewAdmin({ ...newAdmin, name: e.target.value })}
                  className="w-full text-xs px-3.5 py-2.5 border border-black/10 bg-[#F5F5F7] rounded-xl focus:bg-white focus:border-[#0071E3] outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1D1D1F] mb-1">
                  Email ID (Used for Login &amp; OTP)
                </label>
                <input
                  type="email"
                  required
                  placeholder="e.g. finance@publicschool.example.org"
                  value={newAdmin.email}
                  onChange={(e) => setNewAdmin({ ...newAdmin, email: e.target.value })}
                  className="w-full text-xs px-3.5 py-2.5 border border-black/10 bg-[#F5F5F7] rounded-xl focus:bg-white focus:border-[#0071E3] outline-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-[#1D1D1F]">
                    Login Password (min 8 chars)
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setNewAdmin({ ...newAdmin, password: generateStrongPassword() });
                      setShowPassword(true);
                    }}
                    className="text-[11px] font-semibold text-[#0071E3] hover:underline"
                  >
                    Generate Password
                  </button>
                </div>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    placeholder="Enter at least 8 characters"
                    value={newAdmin.password}
                    onChange={(e) => setNewAdmin({ ...newAdmin, password: e.target.value })}
                    className="w-full text-xs px-3.5 py-2.5 pr-16 border border-black/10 bg-[#F5F5F7] rounded-xl focus:bg-white focus:border-[#0071E3] outline-none font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-2.5 text-[11px] font-semibold text-[#6E6E73]"
                  >
                    {showPassword ? 'Hide' : 'Show'}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-[#1D1D1F] mb-1">
                    Department
                  </label>
                  <input
                    type="text"
                    required
                    value={newAdmin.department}
                    onChange={(e) => setNewAdmin({ ...newAdmin, department: e.target.value })}
                    className="w-full text-xs px-3.5 py-2.5 border border-black/10 bg-[#F5F5F7] rounded-xl focus:bg-white focus:border-[#0071E3] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1D1D1F] mb-1">
                    Designation
                  </label>
                  <input
                    type="text"
                    required
                    value={newAdmin.designation}
                    onChange={(e) => setNewAdmin({ ...newAdmin, designation: e.target.value })}
                    className="w-full text-xs px-3.5 py-2.5 border border-black/10 bg-[#F5F5F7] rounded-xl focus:bg-white focus:border-[#0071E3] outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1D1D1F] mb-1">
                  Admin Role &amp; Module Access
                </label>
                <select
                  value={newAdmin.role}
                  onChange={(e) => {
                    const roleVal = e.target.value as StaffMember['role'];
                    const meta = CREATABLE_STAFF_ROLES.find((r) => r.value === roleVal);
                    setNewAdmin({
                      ...newAdmin,
                      role: roleVal,
                      designation: meta?.label || newAdmin.designation,
                    });
                  }}
                  className="w-full text-xs px-3.5 py-2.5 border border-black/10 rounded-xl bg-white font-medium text-[#1D1D1F]"
                >
                  {CREATABLE_STAFF_ROLES.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </select>
                {selectedRoleMeta && (
                  <p className="mt-1.5 text-[11px] text-[#6E6E73] bg-[#F5F5F7] p-2.5 rounded-xl">
                    <strong>Allowed Access:</strong> {selectedRoleMeta.description}
                  </p>
                )}
              </div>

              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-[#6E6E73] bg-[#F5F5F7] hover:bg-black/10 rounded-full disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 text-xs font-semibold text-white bg-[#0071E3] hover:bg-[#0077ED] rounded-full shadow-xs disabled:opacity-60"
                >
                  {isSubmitting ? 'Creating Account...' : 'Create Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reset Password Modal */}
      {resetTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 space-y-4 shadow-2xl border border-black/[0.08]">
            <h2 className="text-base font-semibold text-[#1D1D1F]">
              Reset Password for {resetTarget.name}
            </h2>
            <p className="text-xs text-[#6E6E73] font-mono">{resetTarget.email}</p>

            {modalError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-2xl text-rose-900 text-xs">
                {modalError}
              </div>
            )}

            <form onSubmit={handleResetPassword} className="space-y-3">
              <input
                type="text"
                required
                minLength={8}
                placeholder="Enter new password (min 8 chars)"
                value={newResetPassword}
                onChange={(e) => setNewResetPassword(e.target.value)}
                className="w-full text-xs px-3.5 py-2.5 border border-black/10 bg-[#F5F5F7] rounded-xl font-mono"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setResetTarget(null)}
                  className="px-4 py-2 text-xs font-semibold text-[#6E6E73] bg-[#F5F5F7] rounded-full"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 text-xs font-semibold text-white bg-[#0071E3] rounded-full disabled:opacity-60"
                >
                  {isSubmitting ? 'Saving...' : 'Update Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
