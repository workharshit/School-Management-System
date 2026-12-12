'use client';

import React, { useState, useEffect } from 'react';
import { SchoolStore, StoredAuditEntry } from '@/lib/store/schoolData';

type AuditRecord = StoredAuditEntry;

export default function AdminAuditPage() {
  const [searchTerm, setSearchTerm] = useState('');
  const [actionFilter, setActionFilter] = useState('ALL');
  const [selectedLog, setSelectedLog] = useState<AuditRecord | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditRecord[]>([]);

  const loadLogs = () => setAuditLogs(SchoolStore.getAuditLogs());

  useEffect(() => {
    loadLogs();
    window.addEventListener('mcs_store_mcs_audit_logs', loadLogs);
    return () => window.removeEventListener('mcs_store_mcs_audit_logs', loadLogs);
  }, []);

  const uniqueActions = Array.from(new Set(auditLogs.map((l) => l.action)));

  const filteredLogs = auditLogs.filter((log) => {
    const matchesSearch =
      log.action.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.actor.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.recordId.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.details.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesAction = actionFilter === 'ALL' || log.action === actionFilter;
    return matchesSearch && matchesAction;
  });

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200/90 shadow-xs">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Security &amp; Operational Audit Trail
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Immutable log stream tracking administrative actions, KMS envelope encryption, and security events.
          </p>
        </div>

        <div className="flex items-center space-x-2">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-xs font-bold text-slate-700">Live Auditing Active</span>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs">
        <div className="flex-1">
          <input
            type="text"
            placeholder="Search by action name, actor, record ID, or details..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full text-xs px-3.5 py-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-cyan-500"
          />
        </div>
        <select
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
          className="text-xs px-3 py-2.5 border border-slate-200 rounded-lg bg-white font-medium text-slate-700"
        >
          <option value="ALL">All Actions ({auditLogs.length})</option>
          {uniqueActions.map((act) => (
            <option key={act} value={act}>
              {act}
            </option>
          ))}
        </select>
      </div>

      {/* Audit Log Table */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-semibold">
              <tr>
                <th className="py-3.5 px-4">Audit ID</th>
                <th className="py-3.5 px-4">Action Event</th>
                <th className="py-3.5 px-4">Actor</th>
                <th className="py-3.5 px-4">Target Record</th>
                <th className="py-3.5 px-4">Timestamp</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredLogs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3.5 px-4 font-mono font-bold text-slate-700">{log.id}</td>
                  <td className="py-3.5 px-4">
                    <span className="font-mono font-bold text-slate-900 block">{log.action}</span>
                    <span className="text-[10px] text-slate-400 font-mono">Table: {log.table}</span>
                  </td>
                  <td className="py-3.5 px-4 font-medium text-slate-800">{log.actor}</td>
                  <td className="py-3.5 px-4 font-mono text-slate-600">{log.recordId}</td>
                  <td className="py-3.5 px-4 text-slate-500 font-mono text-[11px]">{log.timestamp}</td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${
                        log.status === 'SUCCESS'
                          ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                          : log.status === 'DENIED'
                          ? 'bg-rose-100 text-rose-800 border-rose-300'
                          : 'bg-amber-100 text-amber-800 border-amber-300'
                      }`}
                    >
                      {log.status}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => setSelectedLog(log)}
                      className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[11px]"
                    >
                      Inspect
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Inspect Modal */}
      {selectedLog && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl border border-slate-200">
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="font-mono text-xs text-cyan-600 font-bold">{selectedLog.id}</span>
                <h2 className="text-base font-bold text-slate-900">{selectedLog.action}</h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedLog(null)}
                className="text-slate-400 hover:text-slate-700 text-lg font-bold"
              >
                &times;
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="bg-slate-50 p-3 rounded-xl space-y-1.5 font-mono">
                <div>
                  <span className="text-slate-400">Actor:</span>{' '}
                  <span className="text-slate-900 font-bold">{selectedLog.actor}</span>
                </div>
                <div>
                  <span className="text-slate-400">IP Address:</span>{' '}
                  <span className="text-slate-900">{selectedLog.ipAddress}</span>
                </div>
                <div>
                  <span className="text-slate-400">Collection Table:</span>{' '}
                  <span className="text-slate-900">{selectedLog.table}</span>
                </div>
                <div>
                  <span className="text-slate-400">Record ID:</span>{' '}
                  <span className="text-slate-900">{selectedLog.recordId}</span>
                </div>
                <div>
                  <span className="text-slate-400">Timestamp:</span>{' '}
                  <span className="text-slate-900">{selectedLog.timestamp}</span>
                </div>
              </div>

              <div>
                <span className="font-bold text-slate-700 block mb-1">Payload / Description:</span>
                <div className="p-3 bg-slate-900 text-slate-100 rounded-xl font-mono text-[11px] leading-relaxed">
                  {selectedLog.details}
                </div>
              </div>
            </div>

            <div className="text-right pt-2">
              <button
                type="button"
                onClick={() => setSelectedLog(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-lg"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
