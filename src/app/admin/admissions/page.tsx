'use client';

import React, { useState, useEffect } from 'react';
import { SchoolStore, StoredApplication } from '@/lib/store/schoolData';
import { canEditAdmissions } from '@/lib/security/roles';

type Application = StoredApplication;

export default function AdminAdmissionsPage() {
  const [activeRole, setActiveRole] = useState('superadmin');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedApp, setSelectedApp] = useState<Application | null>(null);
  const [applications, setApplications] = useState<Application[]>([]);

  useEffect(() => {
    setActiveRole(SchoolStore.getActiveAdminSession().role);
    setApplications(SchoolStore.getApplications());

    const handleSync = () => {
      setActiveRole(SchoolStore.getActiveAdminSession().role);
      setApplications(SchoolStore.getApplications());
    };
    window.addEventListener('mcs_admin_session_change', handleSync);
    window.addEventListener('mcs_store_mcs_applications', handleSync);
    return () => {
      window.removeEventListener('mcs_admin_session_change', handleSync);
      window.removeEventListener('mcs_store_mcs_applications', handleSync);
    };
  }, []);

  const canModifyAdmissions = canEditAdmissions(activeRole);

  const updateStatus = (id: string, newStatus: Application['status']) => {
    SchoolStore.updateApplicationStatus(id, newStatus);
    setApplications(SchoolStore.getApplications());
    if (selectedApp && selectedApp.id === id) {
      setSelectedApp({ ...selectedApp, status: newStatus });
    }
  };

  const filtered = applications.filter((app) => {
    const phone = app.guardianPhone || app.parentPhone || '';
    const matchesSearch =
      app.studentName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      phone.includes(searchTerm) ||
      app.id.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'ALL' || app.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const getStatusBadge = (status: Application['status']) => {
    switch (status) {
      case 'Pending':
        return 'bg-amber-100 text-amber-800 border-amber-300';
      case 'Under Review':
        return 'bg-blue-100 text-blue-800 border-blue-300';
      case 'Interview Scheduled':
        return 'bg-purple-100 text-purple-800 border-purple-300';
      case 'Admitted':
        return 'bg-emerald-100 text-emerald-800 border-emerald-300';
      case 'Rejected':
        return 'bg-rose-100 text-rose-800 border-rose-300';
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200/90 shadow-xs">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Admissions Application Queue
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Review online student applications, schedule interviews, and process admissions for Session 2026–2027.
          </p>
        </div>

        {/* Status Counters */}
        <div className="flex items-center space-x-2 text-xs font-bold">
          <span className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-800 border border-slate-200">
            Total: {applications.length}
          </span>
          <span className="px-3 py-1.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200">
            Pending: {applications.filter((a) => a.status === 'Pending').length}
          </span>
          <span className="px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200">
            Admitted: {applications.filter((a) => a.status === 'Admitted').length}
          </span>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col sm:flex-row gap-3 bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs">
        <div className="flex-1">
          <input
            type="text"
            placeholder="Search by student name, parent phone, or application ID..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full text-xs px-3.5 py-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-cyan-500"
          />
        </div>
        <div className="flex items-center space-x-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs px-3 py-2.5 border border-slate-200 rounded-lg bg-white font-medium text-slate-700"
          >
            <option value="ALL">All Statuses</option>
            <option value="Pending">Pending</option>
            <option value="Under Review">Under Review</option>
            <option value="Interview Scheduled">Interview Scheduled</option>
            <option value="Admitted">Admitted</option>
            <option value="Rejected">Rejected</option>
          </select>
        </div>
      </div>

      {/* Applications Table */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-semibold">
              <tr>
                <th className="py-3.5 px-4">App ID</th>
                <th className="py-3.5 px-4">Student</th>
                <th className="py-3.5 px-4">Grade</th>
                <th className="py-3.5 px-4">Guardian Contact</th>
                <th className="py-3.5 px-4">Submitted</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((app) => (
                <tr key={app.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3.5 px-4 font-mono font-bold text-slate-700">{app.id}</td>
                  <td className="py-3.5 px-4">
                    <p className="font-bold text-slate-900">{app.studentName}</p>
                    <p className="text-[10px] text-slate-400">DOB: {app.dob}</p>
                  </td>
                  <td className="py-3.5 px-4 font-semibold text-slate-800">{app.grade}</td>
                  <td className="py-3.5 px-4">
                    <p className="font-medium text-slate-900">{app.guardianName || app.parentName}</p>
                    <p className="text-[11px] text-[#00b8e6] font-bold">{app.guardianPhone || app.parentPhone}</p>
                  </td>
                  <td className="py-3.5 px-4 text-slate-500">{app.submissionDate}</td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${getStatusBadge(
                        app.status
                      )}`}
                    >
                      {app.status}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() => setSelectedApp(app)}
                      className="px-2.5 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[11px]"
                    >
                      View Details
                    </button>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    No applications found matching your criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Applicant Detail Modal */}
      {selectedApp && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-5 shadow-2xl border border-slate-200">
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="text-[10px] font-bold text-cyan-600 font-mono uppercase">
                  {selectedApp.id}
                </span>
                <h2 className="text-lg font-bold text-slate-900">{selectedApp.studentName}</h2>
                <p className="text-xs text-slate-500">Applying for: {selectedApp.grade}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedApp(null)}
                className="text-slate-400 hover:text-slate-700 text-lg font-bold"
              >
                &times;
              </button>
            </div>

            {/* Details Grid */}
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="bg-slate-50 p-3 rounded-lg">
                <span className="text-slate-400 text-[10px] block">Date of Birth</span>
                <span className="font-bold text-slate-900">{selectedApp.dob}</span>
              </div>
              <div className="bg-slate-50 p-3 rounded-lg">
                <span className="text-slate-400 text-[10px] block">Submission Date</span>
                <span className="font-bold text-slate-900">{selectedApp.submissionDate}</span>
              </div>
              <div className="bg-slate-50 p-3 rounded-lg">
                <span className="text-slate-400 text-[10px] block">Guardian</span>
                <span className="font-bold text-slate-900">{selectedApp.guardianName || selectedApp.parentName}</span>
              </div>
              <div className="bg-slate-50 p-3 rounded-lg">
                <span className="text-slate-400 text-[10px] block">Phone / WhatsApp</span>
                <span className="font-bold text-[#00b8e6]">{selectedApp.guardianPhone || selectedApp.parentPhone}</span>
              </div>
            </div>

            {selectedApp.notes && (
              <div className="bg-amber-50/70 p-3 rounded-lg border border-amber-200/60 text-xs">
                <span className="font-bold text-amber-900 block mb-0.5">Admissions Notes:</span>
                <p className="text-amber-800">{selectedApp.notes}</p>
              </div>
            )}

            {/* Status Update Actions */}
            {canModifyAdmissions ? (
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <label className="block text-xs font-bold text-slate-700">Update Application Status:</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <button
                    type="button"
                    onClick={() => updateStatus(selectedApp.id, 'Under Review')}
                    className="py-2 px-2 text-[11px] font-bold rounded-lg bg-blue-50 text-blue-800 hover:bg-blue-100 border border-blue-200"
                  >
                    Under Review
                  </button>
                  <button
                    type="button"
                    onClick={() => updateStatus(selectedApp.id, 'Interview Scheduled')}
                    className="py-2 px-2 text-[11px] font-bold rounded-lg bg-purple-50 text-purple-800 hover:bg-purple-100 border border-purple-200"
                  >
                    Schedule Interview
                  </button>
                  <button
                    type="button"
                    onClick={() => updateStatus(selectedApp.id, 'Admitted')}
                    className="py-2 px-2 text-[11px] font-bold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 shadow-xs"
                  >
                    Admit Student
                  </button>
                  <button
                    type="button"
                    onClick={() => updateStatus(selectedApp.id, 'Rejected')}
                    className="py-2 px-2 text-[11px] font-bold rounded-lg bg-rose-50 text-rose-800 hover:bg-rose-100 border border-rose-200"
                  >
                    Reject
                  </button>
                </div>
              </div>
            ) : (
              <div className="pt-2 border-t border-slate-100 text-[11px] text-amber-800 bg-amber-50 p-3 rounded-lg">
                👁️ Read-Only Helpdesk Mode: Only SuperAdmin or General Admin can update admission status.
              </div>
            )}

            <div className="text-right pt-2">
              <button
                type="button"
                onClick={() => setSelectedApp(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-lg"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
