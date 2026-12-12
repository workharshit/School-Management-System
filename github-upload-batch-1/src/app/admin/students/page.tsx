'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { SchoolStore, StoredStudent, StoredFeeInvoice } from '@/lib/store/schoolData';
import { StudentFeeModal } from '@/components/admin/StudentFeeModal';
import { StudentEditModal } from '@/components/admin/StudentEditModal';
import {
  canEditStudents,
  canWriteFinance,
  isAdminRouteAllowed,
} from '@/lib/security/roles';

type DetailTab = 'personal' | 'academics' | 'finance' | 'attendance';

export default function AdminStudentsPage() {
  const [activeRole, setActiveRole] = useState('superadmin');
  const [students, setStudents] = useState<StoredStudent[]>([]);
  const [invoices, setInvoices] = useState<StoredFeeInvoice[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [classFilter, setClassFilter] = useState('ALL');
  const [selectedStudent, setSelectedStudent] = useState<StoredStudent | null>(null);
  const [feeStudent, setFeeStudent] = useState<StoredStudent | null>(null);
  const [editingStudentInfo, setEditingStudentInfo] = useState<StoredStudent | null>(null);
  const [detailTab, setDetailTab] = useState<DetailTab>('personal');
  const [showAddModal, setShowAddModal] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const [newStudent, setNewStudent] = useState({
    studentId: '',
    firstName: '',
    lastName: '',
    dob: '2016-01-01',
    gender: 'Male',
    className: 'Class 1',
    sectionName: 'A',
    rollNo: 1,
    guardianName: '',
    guardianPhone: '',
    guardianEmail: '',
  });

  const syncData = () => {
    const sess = SchoolStore.getActiveAdminSession();
    setActiveRole(sess.role);
    const allStudents = SchoolStore.getStudents();
    if (sess.role === 'teacher') {
      const allowedIds = new Set(
        SchoolStore.getClassesForUser(sess.role, sess.email).map((c) => c.id)
      );
      setStudents(allStudents.filter((s) => allowedIds.has(s.classId)));
    } else {
      setStudents(allStudents);
    }
    setInvoices(SchoolStore.getInvoices());
  };

  useEffect(() => {
    syncData();
    window.addEventListener('mcs_admin_session_change', syncData);
    window.addEventListener('mcs_store_mcs_students', syncData);
    window.addEventListener('mcs_store_mcs_invoices', syncData);
    return () => {
      window.removeEventListener('mcs_admin_session_change', syncData);
      window.removeEventListener('mcs_store_mcs_students', syncData);
      window.removeEventListener('mcs_store_mcs_invoices', syncData);
    };
  }, []);

  const classOptions = Array.from(
    new Set(students.map((s) => `${s.className}-${s.sectionName}`))
  ).sort();

  const filtered = students.filter((s) => {
    const q = searchTerm.toLowerCase();
    const matchesQuery =
      `${s.firstName} ${s.lastName}`.toLowerCase().includes(q) ||
      s.studentId.toLowerCase().includes(q) ||
      s.guardianName.toLowerCase().includes(q) ||
      s.guardianPhone.includes(searchTerm);
    const matchesClass =
      classFilter === 'ALL' || `${s.className}-${s.sectionName}` === classFilter;
    return matchesQuery && matchesClass;
  });

  const handleAddStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    const candidateId =
      newStudent.studentId.trim().toUpperCase() || SchoolStore.generateUniqueStudentId();
    const portalPassword = SchoolStore.generateRandomPassword();
    const classId = `class-${newStudent.className.toLowerCase().replace(/\s+/g, '-')}-${newStudent.sectionName.toLowerCase()}`;

    const enrolled = await SchoolStore.enrollStudentAtomic({
      id: candidateId,
      studentId: candidateId,
      firstName: newStudent.firstName.trim(),
      lastName: newStudent.lastName.trim(),
      dob: newStudent.dob,
      gender: newStudent.gender,
      className: newStudent.className,
      sectionName: newStudent.sectionName,
      classId,
      rollNo: Number(newStudent.rollNo) || 1,
      fatherName: newStudent.guardianName.trim(),
      guardianName: newStudent.guardianName.trim(),
      guardianPhone: newStudent.guardianPhone.trim(),
      guardianEmail: newStudent.guardianEmail.trim(),
      portalPassword,
      attendanceRate: 100,
      feeStatus: 'Pending',
      status: 'active',
    });

    const sId = enrolled.studentId;

    setShowAddModal(false);
    setNewStudent({
      studentId: '',
      firstName: '',
      lastName: '',
      dob: '2016-01-01',
      gender: 'Male',
      className: 'Class 1',
      sectionName: 'A',
      rollNo: 1,
      guardianName: '',
      guardianPhone: '',
      guardianEmail: '',
    });
    setNotice(`Enrolled student ${sId} cleanly.`);
    setTimeout(() => setNotice(null), 3500);
  };

  const studentInvoices = selectedStudent
    ? invoices.filter((inv) => inv.studentId === selectedStudent.studentId)
    : [];

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200/90 shadow-xs">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Students Directory &amp; Enrollment Profiles
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Search active learners by admission ID, class/section, or guardian contact, and inspect 360° student records.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isAdminRouteAllowed(activeRole, '/admin/students/import') && (
            <Link
              href="/admin/students/import"
              className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl shadow-xs transition-colors"
            >
              📥 Bulk CSV Import
            </Link>
          )}
          {canEditStudents(activeRole) && (
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="px-4 py-2.5 bg-[#00b8e6] hover:bg-cyan-400 text-gray-950 font-bold text-xs rounded-xl shadow-xs transition-colors"
            >
              + Enroll Student
            </button>
          )}
        </div>
      </div>

      {notice && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs font-bold">
          ✓ {notice}
        </div>
      )}

      {/* Search & Filters */}
      <div className="flex flex-col sm:flex-row gap-3 bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs">
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Search by student name, admission ID (e.g. MCS-2024-042), or guardian..."
          className="flex-1 text-xs px-3.5 py-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-cyan-500"
        />
        <select
          value={classFilter}
          onChange={(e) => setClassFilter(e.target.value)}
          className="text-xs px-3.5 py-2.5 border border-slate-200 rounded-lg bg-white font-medium text-slate-700"
        >
          <option value="ALL">All Classes ({students.length})</option>
          {classOptions.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-semibold">
              <tr>
                <th className="py-3.5 px-4">Student ID</th>
                <th className="py-3.5 px-4">Student Name</th>
                <th className="py-3.5 px-4">Class &amp; Roll</th>
                <th className="py-3.5 px-4">Guardian Contact</th>
                <th className="py-3.5 px-4">Attendance</th>
                <th className="py-3.5 px-4">Fee Status</th>
                <th className="py-3.5 px-4 text-right">Profile</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((s) => (
                <tr key={s.studentId} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3.5 px-4 font-mono font-bold text-slate-700">{s.studentId}</td>
                  <td className="py-3.5 px-4">
                    <p className="font-bold text-slate-900">
                      {s.firstName} {s.lastName}
                    </p>
                    <p className="text-[10px] text-slate-400">
                      DOB: {s.dob} &bull; {s.gender}
                    </p>
                  </td>
                  <td className="py-3.5 px-4">
                    <span className="font-semibold text-slate-800">
                      {s.className}-{s.sectionName}
                    </span>
                    <span className="block text-[10px] text-slate-400">Roll #{s.rollNo}</span>
                  </td>
                  <td className="py-3.5 px-4">
                    <p className="font-medium text-slate-900">{s.guardianName}</p>
                    <p className="text-[11px] text-cyan-700 font-bold">{s.guardianPhone}</p>
                  </td>
                  <td className="py-3.5 px-4 font-bold text-emerald-700">{s.attendanceRate}%</td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        s.feeStatus === 'Cleared'
                          ? 'bg-emerald-50 text-emerald-700'
                          : s.feeStatus === 'Overdue'
                          ? 'bg-rose-50 text-rose-700'
                          : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {s.feeStatus}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right space-x-1.5">
                    {canEditStudents(activeRole) && (
                      <button
                        type="button"
                        onClick={() => setEditingStudentInfo(s)}
                        className="px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-800 font-bold text-[11px]"
                      >
                        Edit Info ✏️
                      </button>
                    )}
                    {canWriteFinance(activeRole) && (
                      <button
                        type="button"
                        onClick={() => setFeeStudent(s)}
                        className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold text-[11px]"
                      >
                        Edit Fees 💳
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedStudent(s);
                        setDetailTab('personal');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-[11px]"
                    >
                      Inspect 360°
                    </button>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    No enrolled students matched your search criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 360 Student Detail Modal */}
      {selectedStudent && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 space-y-5 shadow-2xl border border-slate-200">
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="text-[10px] font-bold text-cyan-700 font-mono uppercase">
                  {selectedStudent.studentId} &bull; {selectedStudent.className}-{selectedStudent.sectionName}
                </span>
                <h2 className="text-lg font-bold text-slate-900">
                  {selectedStudent.firstName} {selectedStudent.lastName}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedStudent(null)}
                className="text-slate-400 hover:text-slate-700 text-xl font-bold"
              >
                &times;
              </button>
            </div>

            {/* Tabs */}
            <div className="flex flex-wrap gap-2 border-b border-slate-100 pb-3">
              {(
                [
                  { id: 'personal', label: 'Personal & Guardian' },
                  { id: 'academics', label: 'Academics' },
                  { id: 'finance', label: `Finance (${studentInvoices.length})` },
                  { id: 'attendance', label: 'Attendance' },
                ] as { id: DetailTab; label: string }[]
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setDetailTab(t.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    detailTab === t.id
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {detailTab === 'personal' && (
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="bg-slate-50 p-3 rounded-xl">
                  <span className="text-[10px] text-slate-400 block">Date of Birth / Gender</span>
                  <span className="font-bold text-slate-900">
                    {selectedStudent.dob} ({selectedStudent.gender})
                  </span>
                </div>
                <div className="bg-slate-50 p-3 rounded-xl">
                  <span className="text-[10px] text-slate-400 block">Class &amp; Roll Number</span>
                  <span className="font-bold text-slate-900">
                    {selectedStudent.className}-{selectedStudent.sectionName} &bull; Roll #{selectedStudent.rollNo}
                  </span>
                </div>
                <div className="bg-slate-50 p-3 rounded-xl">
                  <span className="text-[10px] text-slate-400 block">Primary Guardian</span>
                  <span className="font-bold text-slate-900">{selectedStudent.guardianName}</span>
                </div>
                <div className="bg-slate-50 p-3 rounded-xl">
                  <span className="text-[10px] text-slate-400 block">Guardian Contact</span>
                  <span className="font-bold text-cyan-700 block">{selectedStudent.guardianPhone}</span>
                  <span className="text-[10px] text-slate-500">{selectedStudent.guardianEmail || 'No email'}</span>
                </div>
              </div>
            )}

            {detailTab === 'academics' && (
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200/80 text-xs space-y-2">
                <p className="font-bold text-slate-900">Term 1 Academic Summary</p>
                <p className="text-slate-600">
                  Enrolled in <strong>{selectedStudent.className}-{selectedStudent.sectionName}</strong> (Class ID: <code>{selectedStudent.classId}</code>). Manage subject grades in{' '}
                  <Link href="/admin/academics" className="text-cyan-700 font-bold underline">
                    Attendance &amp; Grades
                  </Link>
                  .
                </p>
              </div>
            )}

            {detailTab === 'finance' && (
              <div className="space-y-2 text-xs">
                {studentInvoices.length === 0 ? (
                  <p className="text-slate-500 p-4 bg-slate-50 rounded-xl">No fee invoices recorded for {selectedStudent.studentId}.</p>
                ) : (
                  studentInvoices.map((inv) => (
                    <div key={inv.id} className="p-3 bg-slate-50 rounded-xl flex items-center justify-between border border-slate-200/70">
                      <div>
                        <p className="font-bold text-slate-900">{inv.term}</p>
                        <p className="text-[10px] text-slate-500 font-mono">
                          {inv.id} &bull; Due: {inv.dueDate}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-black text-slate-900">₹{inv.amount.toLocaleString()}</p>
                        <span className="text-[10px] font-bold text-slate-600">{inv.status}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {detailTab === 'attendance' && (
              <div className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-xl text-xs space-y-1">
                <p className="text-emerald-900 font-bold">
                  Cumulative Attendance Rate: {selectedStudent.attendanceRate}%
                </p>
                <p className="text-emerald-700">Exceeds CBSE 75% minimum attendance threshold.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Add Student Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-slate-900">Enroll New Student</h2>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="text-slate-400 hover:text-slate-700 text-lg font-bold"
              >
                &times;
              </button>
            </div>
            <form onSubmit={handleAddStudent} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  placeholder="First Name"
                  value={newStudent.firstName}
                  onChange={(e) => setNewStudent({ ...newStudent, firstName: e.target.value })}
                  className="px-3 py-2 border border-slate-200 rounded-lg"
                />
                <input
                  type="text"
                  required
                  placeholder="Last Name"
                  value={newStudent.lastName}
                  onChange={(e) => setNewStudent({ ...newStudent, lastName: e.target.value })}
                  className="px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Student ID (auto if blank)"
                  value={newStudent.studentId}
                  onChange={(e) => setNewStudent({ ...newStudent, studentId: e.target.value })}
                  className="px-3 py-2 border border-slate-200 rounded-lg"
                />
                <input
                  type="date"
                  required
                  value={newStudent.dob}
                  onChange={(e) => setNewStudent({ ...newStudent, dob: e.target.value })}
                  className="px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  required
                  placeholder="Class (e.g. Class 1)"
                  value={newStudent.className}
                  onChange={(e) => setNewStudent({ ...newStudent, className: e.target.value })}
                  className="px-3 py-2 border border-slate-200 rounded-lg"
                />
                <input
                  type="text"
                  required
                  placeholder="Section"
                  value={newStudent.sectionName}
                  onChange={(e) => setNewStudent({ ...newStudent, sectionName: e.target.value })}
                  className="px-3 py-2 border border-slate-200 rounded-lg"
                />
                <input
                  type="number"
                  min={1}
                  required
                  placeholder="Roll #"
                  value={newStudent.rollNo}
                  onChange={(e) => setNewStudent({ ...newStudent, rollNo: Number(e.target.value) })}
                  className="px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <input
                type="text"
                required
                placeholder="Guardian Full Name"
                value={newStudent.guardianName}
                onChange={(e) => setNewStudent({ ...newStudent, guardianName: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  placeholder="Guardian Phone"
                  value={newStudent.guardianPhone}
                  onChange={(e) => setNewStudent({ ...newStudent, guardianPhone: e.target.value })}
                  className="px-3 py-2 border border-slate-200 rounded-lg"
                />
                <input
                  type="email"
                  placeholder="Guardian Email"
                  value={newStudent.guardianEmail}
                  onChange={(e) => setNewStudent({ ...newStudent, guardianEmail: e.target.value })}
                  className="px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-lg bg-slate-100 font-bold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-[#00b8e6] text-gray-950 font-bold"
                >
                  Save Student
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Fee Editor Modal */}
      {feeStudent && <StudentFeeModal student={feeStudent} onClose={() => setFeeStudent(null)} />}

      {/* Personal Info Editor Modal */}
      {editingStudentInfo && (
        <StudentEditModal
          student={editingStudentInfo}
          onClose={() => setEditingStudentInfo(null)}
          onSaved={() => {
            setNotice(`Updated personal profile for ${editingStudentInfo.firstName} ${editingStudentInfo.lastName}.`);
            setTimeout(() => setNotice(null), 4000);
            syncData();
          }}
        />
      )}
    </div>
  );
}
