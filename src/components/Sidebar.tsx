import React from 'react';
import {
  BarChart3,
  DollarSign,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import type { ActiveTab, ClinicUser } from '../types/clinic.ts';

interface SidebarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  clinicUser: ClinicUser | null;
  isDemoMode: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  authLoading: boolean;
}

const NAV_ITEMS: Array<{
  id: ActiveTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'marketing', label: 'Marketing Analytics', icon: BarChart3 },
  { id: 'leads', label: 'Lead Management', icon: Users },
  { id: 'revenue', label: 'Revenue & Forecast', icon: DollarSign },
  { id: 'insights', label: 'AI Insights', icon: Sparkles },
  { id: 'integrations', label: 'CSV & Google Sheets', icon: FileSpreadsheet },
  { id: 'team', label: 'Team & Access', icon: ShieldCheck },
];

const ROLE_LABEL: Record<string, string> = {
  admin: 'Clinic Owner (Admin)',
  manager: 'Marketing Manager',
  coordinator: 'Patient Coordinator',
  viewer: 'Analyst (View Only)',
};

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  mobileOpen,
  onCloseMobile,
  clinicUser,
  isDemoMode,
  onSignIn,
  onSignOut,
  authLoading,
}) => {
  const sidebarBody = (
    <div className="flex h-full w-64 flex-col bg-[#0B1426] text-slate-200 select-none">
      {/* Brand Lockup */}
      <div className="flex h-16 items-center justify-between border-b border-slate-800/80 px-5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-600 text-white font-display text-sm font-bold">
            HG
          </div>
          <span className="font-display text-sm font-semibold tracking-tight text-white truncate">
            HairGrowth Analytics AI
          </span>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
          aria-label="Close navigation menu"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-5" aria-label="Primary">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectTab(item.id);
                onCloseMobile();
              }}
              className={`flex h-10 w-full items-center gap-3 rounded-lg px-3 text-left text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-teal-400 ${
                isActive
                  ? 'bg-slate-800/90 text-white'
                  : 'text-slate-400 hover:bg-slate-800/45 hover:text-slate-100'
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  isActive ? 'text-teal-400' : 'text-slate-400'
                }`}
              />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Account / Auth Footer */}
      <div className="border-t border-slate-800/80 p-4">
        {clinicUser && !isDemoMode ? (
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              {clinicUser.photoUrl ? (
                <img
                  src={clinicUser.photoUrl}
                  alt={clinicUser.displayName}
                  referrerPolicy="no-referrer"
                  className="h-9 w-9 shrink-0 rounded-lg object-cover border border-slate-700"
                />
              ) : (
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-xs font-semibold text-teal-300">
                  {clinicUser.displayName.slice(0, 2).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-white">
                  {clinicUser.displayName}
                </p>
                <p className="truncate text-xs text-slate-400">
                  {ROLE_LABEL[clinicUser.role] ?? clinicUser.role}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-slate-700/80 bg-slate-900/60 px-3 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            <p className="text-xs leading-relaxed text-slate-400">
              Previewing sample clinic data. Sign in to persist records &amp; sync Google Sheets.
            </p>
            <button
              type="button"
              onClick={onSignIn}
              disabled={authLoading}
              className="gsi-material-button w-full"
            >
              <div className="gsi-material-button-content-wrapper">
                <div className="gsi-material-button-icon">
                  <svg
                    version="1.1"
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 48 48"
                    style={{ display: 'block' }}
                  >
                    <path
                      fill="#EA4335"
                      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                    />
                    <path
                      fill="#4285F4"
                      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                    />
                    <path
                      fill="#34A853"
                      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                    />
                  </svg>
                </div>
                <span className="gsi-material-button-contents">
                  {authLoading ? 'Signing in...' : 'Sign in with Google'}
                </span>
              </div>
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop fixed sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block">
        {sidebarBody}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full">{sidebarBody}</aside>
        </div>
      )}
    </>
  );
};
