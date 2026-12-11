import { useCallback, useEffect, useState } from 'react';
import { Menu } from 'lucide-react';
import { Sidebar } from './components/Sidebar.tsx';
import { OverviewView } from './components/OverviewView.tsx';
import { MarketingAnalyticsView } from './components/MarketingAnalyticsView.tsx';
import { LeadsCrmView } from './components/LeadsCrmView.tsx';
import { RevenueAnalyticsView } from './components/RevenueAnalyticsView.tsx';
import { AiInsightsView } from './components/AiInsightsView.tsx';
import { IntegrationsView } from './components/IntegrationsView.tsx';
import { TeamAccessView } from './components/TeamAccessView.tsx';
import {
  DEMO_AI_INSIGHTS,
  DEMO_CAMPAIGNS,
  DEMO_LEADS,
  DEMO_MONTHLY_METRICS,
} from './lib/demoData.ts';
import {
  authFetch,
  logOut,
  signInWithGoogle,
  subscribeToAuth,
} from './lib/firebase.ts';
import type {
  ActiveTab,
  AiInsight,
  Campaign,
  ClinicUser,
  Lead,
  MonthlyMetric,
  UserRole,
} from './types/clinic.ts';

function buildInitialDemoCampaigns(): Campaign[] {
  return DEMO_CAMPAIGNS.map((c, idx) => ({ ...c, id: idx + 1 }));
}

function buildInitialDemoLeads(): Lead[] {
  return DEMO_LEADS.map((l, idx) => ({ ...l, id: idx + 1 }));
}

function buildInitialDemoMetrics(): MonthlyMetric[] {
  return DEMO_MONTHLY_METRICS.map((m, idx) => ({ ...m, id: idx + 1 }));
}

function buildInitialDemoInsights(): AiInsight[] {
  return DEMO_AI_INSIGHTS.map((a, idx) => ({ ...a, id: idx + 1 }));
}

const TAB_TITLES: Record<ActiveTab, string> = {
  overview: 'Overview',
  marketing: 'Marketing Analytics',
  leads: 'Lead Management CRM',
  revenue: 'Revenue & Forecast',
  insights: 'AI Insights',
  integrations: 'CSV & Google Sheets',
  team: 'Team & Access',
};

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [authReady, setAuthReady] = useState(false);
  const [isDemoMode, setIsDemoMode] = useState(true);
  const [authLoading, setAuthLoading] = useState(false);
  const [clinicUser, setClinicUser] = useState<ClinicUser | null>(null);

  const [campaigns, setCampaigns] = useState<Campaign[]>(buildInitialDemoCampaigns);
  const [leads, setLeads] = useState<Lead[]>(buildInitialDemoLeads);
  const [monthlyMetrics, setMonthlyMetrics] = useState<MonthlyMetric[]>(
    buildInitialDemoMetrics,
  );
  const [aiInsights, setAiInsights] = useState<AiInsight[]>(buildInitialDemoInsights);
  const [teamMembers, setTeamMembers] = useState<ClinicUser[]>([]);

  const [dataLoading, setDataLoading] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);

  const loadLiveDashboard = useCallback(async () => {
    setDataLoading(true);
    setBannerError(null);
    try {
      const res = await authFetch('/api/dashboard');
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Failed to load clinic database.');
      }
      setCampaigns(data.campaigns ?? []);
      setLeads(data.leads ?? []);
      setMonthlyMetrics(data.monthlyMetrics ?? []);
      setAiInsights(data.aiInsights ?? []);
      setClinicUser(data.currentUser ?? null);
      setIsDemoMode(false);

      if (
        data.currentUser?.role === 'admin' ||
        data.currentUser?.role === 'manager'
      ) {
        const teamRes = await authFetch('/api/team');
        if (teamRes.ok) {
          const teamData = await teamRes.json();
          setTeamMembers(teamData.members ?? []);
        }
      } else {
        setTeamMembers([]);
      }
    } catch (err: unknown) {
      setBannerError(
        err instanceof Error ? err.message : 'Unable to connect to clinic database.',
      );
    } finally {
      setDataLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeToAuth((user) => {
      setAuthReady(true);
      if (user) {
        loadLiveDashboard();
      } else {
        setIsDemoMode(true);
        setClinicUser(null);
        setTeamMembers([]);
        setCampaigns(buildInitialDemoCampaigns());
        setLeads(buildInitialDemoLeads());
        setMonthlyMetrics(buildInitialDemoMetrics());
        setAiInsights(buildInitialDemoInsights());
      }
    });
    return () => unsubscribe();
  }, [loadLiveDashboard]);

  const handleSignIn = async () => {
    setAuthLoading(true);
    setBannerError(null);
    try {
      await signInWithGoogle();
      await loadLiveDashboard();
    } catch (err: unknown) {
      setBannerError(
        err instanceof Error ? err.message : 'Google Sign-In was cancelled or failed.',
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    await logOut();
    setIsDemoMode(true);
    setClinicUser(null);
  };

  const handleUpdateCampaignStatus = async (
    id: number,
    status: Campaign['status'],
  ) => {
    if (isDemoMode) {
      setCampaigns((prev) =>
        prev.map((c) => (c.id === id ? { ...c, status } : c)),
      );
      return;
    }

    const res = await authFetch(`/api/campaigns/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    const data = await res.json();
    if (!res.ok) {
      setBannerError(data?.error || 'Failed to update campaign.');
      return;
    }
    setCampaigns((prev) =>
      prev.map((c) => (c.id === id ? data.campaign : c)),
    );
  };

  const handleAddLead = async (payload: Omit<Lead, 'id'>) => {
    if (isDemoMode) {
      const nextId =
        leads.reduce((max, item) => Math.max(max, item.id), 0) + 1;
      setLeads((prev) => [{ ...payload, id: nextId }, ...prev]);
      return;
    }

    const res = await authFetch('/api/leads', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error || 'Failed to create lead.');
    }
    setLeads((prev) => [data.lead, ...prev]);
  };

  const handleUpdateLead = async (id: number, patch: Partial<Lead>) => {
    if (isDemoMode) {
      setLeads((prev) =>
        prev.map((l) => (l.id === id ? { ...l, ...patch } : l)),
      );
      return;
    }

    const res = await authFetch(`/api/leads/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    const data = await res.json();
    if (!res.ok) {
      setBannerError(data?.error || 'Failed to update lead.');
      throw new Error(data?.error || 'Failed to update lead.');
    }
    setLeads((prev) => prev.map((l) => (l.id === id ? data.lead : l)));
  };

  const handleDeleteLead = async (id: number) => {
    if (isDemoMode) {
      setLeads((prev) => prev.filter((l) => l.id !== id));
      return;
    }

    const res = await authFetch(`/api/leads/${id}`, {
      method: 'DELETE',
    });
    const data = await res.json();
    if (!res.ok) {
      setBannerError(data?.error || 'Failed to delete lead.');
      return;
    }
    setLeads((prev) => prev.filter((l) => l.id !== id));
  };

  const handleImportLeads = async (
    rows: Array<Omit<Lead, 'id'>>,
  ): Promise<number> => {
    if (isDemoMode) {
      let nextId = leads.reduce((max, item) => Math.max(max, item.id), 0) + 1;
      const inserted = rows.map((r) => ({ ...r, id: nextId++ }));
      setLeads((prev) => [...inserted, ...prev]);
      return inserted.length;
    }

    const res = await authFetch('/api/leads/import', {
      method: 'POST',
      body: JSON.stringify({ leads: rows }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error || 'Failed to import leads.');
    }
    setLeads((prev) => [...(data.leads ?? []), ...prev]);
    return Number(data.importedCount ?? rows.length);
  };

  const handleGenerateInsights = async (focusArea: string) => {
    const res = await authFetch('/api/ai/insights', {
      method: 'POST',
      body: JSON.stringify({ focusArea }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error || 'Failed to generate AI recommendations.');
    }
    setAiInsights(data.insights ?? []);
    return {
      mode: data.mode as 'gemini' | 'demo',
      notice: data.notice as string | undefined,
    };
  };

  const handleUpdateTeamRole = async (userId: number, role: UserRole) => {
    const res = await authFetch(`/api/team/${userId}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    });
    const data = await res.json();
    if (!res.ok) {
      setBannerError(data?.error || 'Failed to update team member role.');
      return;
    }
    setTeamMembers((prev) =>
      prev.map((m) => (m.id === userId ? data.member : m)),
    );
  };

  const activeRole: UserRole = clinicUser?.role ?? 'admin';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        clinicUser={clinicUser}
        isDemoMode={isDemoMode}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        authLoading={authLoading}
      />

      <div className="lg:pl-64">
        {/* Clean Contextual Top Bar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm sm:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-400">
                HairGrowth Analytics AI
              </span>
              <span className="hidden sm:inline text-slate-300">/</span>
              <span className="font-display font-semibold text-slate-900 truncate">
                {TAB_TITLES[activeTab]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {isDemoMode ? (
              <span className="text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-2.5 py-1 whitespace-nowrap shrink-0">
                Demo Preview Data
              </span>
            ) : (
              <span className="text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md px-2.5 py-1 whitespace-nowrap shrink-0">
                Cloud SQL Synced
              </span>
            )}
          </div>
        </header>

        {/* Main Viewport */}
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-8 sm:py-8">
          {bannerError && (
            <div className="mb-6 flex items-center justify-between gap-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900">
              <span>{bannerError}</span>
              <button
                type="button"
                onClick={() => setBannerError(null)}
                className="text-xs font-semibold underline shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {!authReady ? (
            <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white" />
          ) : (
            <>
              {activeTab === 'overview' && (
                <OverviewView
                  campaigns={campaigns}
                  leads={leads}
                  monthlyMetrics={monthlyMetrics}
                  loading={dataLoading}
                  onNavigate={setActiveTab}
                />
              )}

              {activeTab === 'marketing' && (
                <MarketingAnalyticsView
                  campaigns={campaigns}
                  loading={dataLoading}
                  userRole={activeRole}
                  isDemoMode={isDemoMode}
                  onUpdateCampaignStatus={handleUpdateCampaignStatus}
                />
              )}

              {activeTab === 'leads' && (
                <LeadsCrmView
                  leads={leads}
                  loading={dataLoading}
                  userRole={activeRole}
                  isDemoMode={isDemoMode}
                  onAddLead={handleAddLead}
                  onUpdateLead={handleUpdateLead}
                  onDeleteLead={handleDeleteLead}
                />
              )}

              {activeTab === 'revenue' && (
                <RevenueAnalyticsView
                  leads={leads}
                  monthlyMetrics={monthlyMetrics}
                  loading={dataLoading}
                />
              )}

              {activeTab === 'insights' && (
                <AiInsightsView
                  insights={aiInsights}
                  loading={dataLoading}
                  isDemoMode={isDemoMode}
                  userRole={activeRole}
                  onGenerateInsights={handleGenerateInsights}
                  onSignIn={handleSignIn}
                />
              )}

              {activeTab === 'integrations' && (
                <IntegrationsView
                  leads={leads}
                  isDemoMode={isDemoMode}
                  userRole={activeRole}
                  onImportLeads={handleImportLeads}
                  onConnectGoogleSheets={handleSignIn}
                />
              )}

              {activeTab === 'team' && (
                <TeamAccessView
                  currentUser={clinicUser}
                  teamMembers={teamMembers}
                  isDemoMode={isDemoMode}
                  loading={dataLoading}
                  onUpdateRole={handleUpdateTeamRole}
                  onSignIn={handleSignIn}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
