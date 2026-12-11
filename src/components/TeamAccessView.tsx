import React from 'react';
import { ShieldCheck } from 'lucide-react';
import type { ClinicUser, UserRole } from '../types/clinic.ts';

interface TeamAccessViewProps {
  currentUser: ClinicUser | null;
  teamMembers: ClinicUser[];
  isDemoMode: boolean;
  loading: boolean;
  onUpdateRole: (userId: number, role: UserRole) => Promise<void>;
  onSignIn: () => void;
}

const ROLE_CAPABILITIES: Array<{
  role: UserRole;
  title: string;
  permissions: string;
}> = [
  {
    role: 'admin',
    title: 'Clinic Owner (Admin)',
    permissions:
      'Full platform access, campaign controls, CRM create/edit/delete, Gemini AI analysis, Google Sheets sync, and team role management.',
  },
  {
    role: 'manager',
    title: 'Marketing Manager',
    permissions:
      'Campaign status & budget management, full CRM access (including deletions), revenue analytics, AI insights, and Sheets sync.',
  },
  {
    role: 'coordinator',
    title: 'Patient Coordinator',
    permissions:
      'Add and edit patient leads, update consultation statuses and follow-up dates, import CSV/Sheets, and run AI insights.',
  },
  {
    role: 'viewer',
    title: 'Analyst (Read Only)',
    permissions:
      'View dashboards, marketing metrics, revenue forecasts, and CRM pipeline without modifying clinic records.',
  },
];

export const TeamAccessView: React.FC<TeamAccessViewProps> = ({
  currentUser,
  teamMembers,
  isDemoMode,
  loading,
  onUpdateRole,
  onSignIn,
}) => {
  const isAdmin = !isDemoMode && currentUser?.role === 'admin';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
          Team &amp; Role-Based Access
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Manage clinic staff authentication and role-based permissions enforced on every backend API route.
        </p>
      </div>

      {/* Role Matrix */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {ROLE_CAPABILITIES.map((item) => {
          const isCurrent = !isDemoMode && currentUser?.role === item.role;
          return (
            <div
              key={item.role}
              className={`rounded-xl border p-5 ${
                isCurrent
                  ? 'border-teal-700 bg-teal-50/40'
                  : 'border-slate-200 bg-white'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-sm font-semibold text-slate-900">
                  {item.title}
                </h2>
                {isCurrent && (
                  <span className="text-xs font-semibold text-teal-800">Active</span>
                )}
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">
                {item.permissions}
              </p>
            </div>
          );
        })}
      </div>

      {/* Team Directory */}
      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-2 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-teal-700" />
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Authenticated Clinic Team
              </h2>
              <p className="text-xs text-slate-500">
                Backed by Firebase Authentication &amp; Cloud SQL PostgreSQL
              </p>
            </div>
          </div>
        </div>

        {isDemoMode ? (
          <div className="p-8 text-center">
            <p className="font-display text-sm font-semibold text-slate-900">
              Sign in with Google to manage live clinic team roles
            </p>
            <p className="mt-1 text-xs text-slate-500">
              The first authenticated clinic owner is automatically provisioned with Admin privileges.
            </p>
            <button
              type="button"
              onClick={onSignIn}
              className="mt-4 inline-flex h-10 items-center rounded-lg bg-teal-700 px-4 text-xs font-semibold text-white hover:bg-teal-800"
            >
              Sign in with Google
            </button>
          </div>
        ) : loading ? (
          <div className="p-6">
            <div className="h-28 animate-pulse rounded-lg bg-slate-100" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="px-5 py-3">Team Member</th>
                  <th className="px-3 py-3">Email</th>
                  <th className="px-3 py-3">Last Active</th>
                  <th className="px-5 py-3 text-right">Assigned Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {teamMembers.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-5 py-8 text-center text-xs text-slate-500">
                      Only Admins and Marketing Managers can view the full team directory.
                    </td>
                  </tr>
                ) : (
                  teamMembers.map((member) => (
                    <tr key={member.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5 font-medium text-slate-900">
                        {member.displayName}
                        {currentUser?.id === member.id ? ' (You)' : ''}
                      </td>
                      <td className="px-3 py-3.5 text-xs text-slate-600">{member.email}</td>
                      <td className="px-3 py-3.5 font-mono text-xs text-slate-500 tabular-nums">
                        {member.lastLoginAt
                          ? member.lastLoginAt.slice(0, 10)
                          : 'Active'}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        {isAdmin && currentUser?.id !== member.id ? (
                          <select
                            aria-label={`Role for ${member.displayName}`}
                            value={member.role}
                            onChange={(e) =>
                              onUpdateRole(member.id, e.target.value as UserRole)
                            }
                            className="h-8 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-800 focus:border-teal-700 focus:outline-none"
                          >
                            <option value="admin">Admin</option>
                            <option value="manager">Manager</option>
                            <option value="coordinator">Coordinator</option>
                            <option value="viewer">Viewer</option>
                          </select>
                        ) : (
                          <span className="text-xs font-semibold capitalize text-slate-700">
                            {member.role}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
