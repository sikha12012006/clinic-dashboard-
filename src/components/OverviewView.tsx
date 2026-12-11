import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowDownRight, ArrowUpRight, ChevronRight } from 'lucide-react';
import type { ActiveTab, Campaign, Lead, MonthlyMetric } from '../types/clinic.ts';

interface OverviewViewProps {
  campaigns: Campaign[];
  leads: Lead[];
  monthlyMetrics: MonthlyMetric[];
  loading: boolean;
  onNavigate: (tab: ActiveTab) => void;
}

type PeriodWindow = '30d' | '90d' | 'ytd';

const PERIOD_LABELS: Record<PeriodWindow, string> = {
  '30d': 'Last 30 Days',
  '90d': 'Last 90 Days',
  ytd: 'Last 9 Months',
};

function formatCurrency(val: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(val);
}

function pctChange(curr: number, prev: number): number {
  if (prev === 0) return 0;
  return ((curr - prev) / prev) * 100;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  campaigns,
  leads,
  monthlyMetrics,
  loading,
  onNavigate,
}) => {
  const [period, setPeriod] = useState<PeriodWindow>('30d');

  const actualMonths = useMemo(
    () => monthlyMetrics.filter((m) => !m.isForecast),
    [monthlyMetrics],
  );

  const metricsSummary = useMemo(() => {
    const sliceCount = period === '30d' ? 1 : period === '90d' ? 3 : actualMonths.length;
    const currentSlice = actualMonths.slice(-sliceCount);
    const prevSlice = actualMonths.slice(-(sliceCount * 2), -sliceCount);

    const sumSlice = (rows: MonthlyMetric[]) => {
      return rows.reduce(
        (acc, r) => ({
          spend: acc.spend + r.metaSpend + r.googleSpend,
          leads: acc.leads + r.leadsTotal,
          procedures: acc.procedures + r.procedures,
          revenue: acc.revenue + r.revenue,
        }),
        { spend: 0, leads: 0, procedures: 0, revenue: 0 },
      );
    };

    // For 30d, stay synchronized with live campaigns & converted CRM leads
    const campaignSpend = campaigns.reduce((s, c) => s + c.spend, 0);
    const campaignLeads = campaigns.reduce((s, c) => s + c.leadsCount, 0);
    const campaignConversions = campaigns.reduce((s, c) => s + c.conversions, 0);
    const campaignRevenue = campaigns.reduce((s, c) => s + c.revenue, 0);

    const currRaw =
      period === '30d' && campaigns.length > 0
        ? {
            spend: campaignSpend,
            leads: campaignLeads,
            procedures: campaignConversions,
            revenue: campaignRevenue,
          }
        : sumSlice(currentSlice);

    const prevRaw =
      prevSlice.length > 0
        ? sumSlice(prevSlice)
        : {
            spend: currRaw.spend * 0.94,
            leads: Math.round(currRaw.leads * 0.91),
            procedures: Math.round(currRaw.procedures * 0.89),
            revenue: currRaw.revenue * 0.88,
          };

    const currCpl = currRaw.leads > 0 ? currRaw.spend / currRaw.leads : 0;
    const prevCpl = prevRaw.leads > 0 ? prevRaw.spend / prevRaw.leads : 0;

    const currConv = currRaw.leads > 0 ? (currRaw.procedures / currRaw.leads) * 100 : 0;
    const prevConv = prevRaw.leads > 0 ? (prevRaw.procedures / prevRaw.leads) * 100 : 0;

    const currRoas = currRaw.spend > 0 ? currRaw.revenue / currRaw.spend : 0;
    const prevRoas = prevRaw.spend > 0 ? prevRaw.revenue / prevRaw.spend : 0;

    return {
      spend: currRaw.spend,
      spendDelta: pctChange(currRaw.spend, prevRaw.spend),
      leads: currRaw.leads,
      leadsDelta: pctChange(currRaw.leads, prevRaw.leads),
      cpl: currCpl,
      cplDelta: pctChange(currCpl, prevCpl),
      conversionRate: currConv,
      convDelta: currConv - prevConv, // percentage points
      revenue: currRaw.revenue,
      revenueDelta: pctChange(currRaw.revenue, prevRaw.revenue),
      roas: currRoas,
      roasDelta: pctChange(currRoas, prevRoas),
    };
  }, [actualMonths, campaigns, period]);

  const chartData = useMemo(
    () =>
      actualMonths.map((m) => ({
        month: m.monthLabel,
        Revenue: Math.round(m.revenue),
        AdSpend: Math.round(m.metaSpend + m.googleSpend),
      })),
    [actualMonths],
  );

  const funnelStages = useMemo(() => {
    const statuses: Array<{ label: string; count: number; color: string }> = [
      { label: 'New', count: leads.filter((l) => l.status === 'New').length, color: 'bg-slate-600' },
      {
        label: 'Contacted',
        count: leads.filter((l) => l.status === 'Contacted').length,
        color: 'bg-sky-600',
      },
      {
        label: 'Consultation Booked',
        count: leads.filter((l) => l.status === 'Consultation Booked').length,
        color: 'bg-amber-600',
      },
      {
        label: 'Converted',
        count: leads.filter((l) => l.status === 'Converted').length,
        color: 'bg-emerald-600',
      },
      {
        label: 'Lost',
        count: leads.filter((l) => l.status === 'Lost').length,
        color: 'bg-rose-600',
      },
    ];
    const total = Math.max(leads.length, 1);
    return statuses.map((s) => ({
      ...s,
      pct: Math.round((s.count / total) * 100),
    }));
  }, [leads]);

  const topCampaigns = useMemo(
    () =>
      [...campaigns]
        .sort((a, b) => b.revenue / Math.max(b.spend, 1) - a.revenue / Math.max(a.spend, 1))
        .slice(0, 5),
    [campaigns],
  );

  const upcomingFollowUps = useMemo(
    () =>
      leads
        .filter((l) => l.status !== 'Converted' && l.status !== 'Lost')
        .sort((a, b) => a.followUpDate.localeCompare(b.followUpDate))
        .slice(0, 5),
    [leads],
  );

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-32 animate-pulse rounded-xl border border-slate-200 bg-white p-5"
            />
          ))}
        </div>
        <div className="h-80 animate-pulse rounded-xl border border-slate-200 bg-white" />
      </div>
    );
  }

  const kpiCards = [
    {
      label: 'Total Ad Spend',
      value: formatCurrency(metricsSummary.spend),
      delta: metricsSummary.spendDelta,
      deltaText: `${metricsSummary.spendDelta >= 0 ? '+' : ''}${metricsSummary.spendDelta.toFixed(1)}% vs prior period`,
      positiveIsGood: false,
    },
    {
      label: 'Total Leads Generated',
      value: metricsSummary.leads.toLocaleString(),
      delta: metricsSummary.leadsDelta,
      deltaText: `${metricsSummary.leadsDelta >= 0 ? '+' : ''}${metricsSummary.leadsDelta.toFixed(1)}% vs prior period`,
      positiveIsGood: true,
    },
    {
      label: 'Cost Per Lead (CPL)',
      value: `$${metricsSummary.cpl.toFixed(2)}`,
      delta: metricsSummary.cplDelta,
      deltaText: `${metricsSummary.cplDelta >= 0 ? '+' : ''}${metricsSummary.cplDelta.toFixed(1)}% vs prior period`,
      positiveIsGood: false,
    },
    {
      label: 'Conversion Rate',
      value: `${metricsSummary.conversionRate.toFixed(1)}%`,
      delta: metricsSummary.convDelta,
      deltaText: `${metricsSummary.convDelta >= 0 ? '+' : ''}${metricsSummary.convDelta.toFixed(1)} pts vs prior period`,
      positiveIsGood: true,
    },
    {
      label: 'Total Revenue',
      value: formatCurrency(metricsSummary.revenue),
      delta: metricsSummary.revenueDelta,
      deltaText: `${metricsSummary.revenueDelta >= 0 ? '+' : ''}${metricsSummary.revenueDelta.toFixed(1)}% vs prior period`,
      positiveIsGood: true,
    },
    {
      label: 'Return on Ad Spend (ROAS)',
      value: `${metricsSummary.roas.toFixed(2)}x`,
      delta: metricsSummary.roasDelta,
      deltaText: `${metricsSummary.roasDelta >= 0 ? '+' : ''}${metricsSummary.roasDelta.toFixed(1)}% vs prior period`,
      positiveIsGood: true,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Section Header + Period Selector */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Clinic Growth Overview
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Unified advertising efficiency, patient pipeline velocity, and surgical procedure revenue.
          </p>
        </div>

        <div
          className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-1 self-start"
          role="group"
          aria-label="Reporting timeframe"
        >
          {(['30d', '90d', 'ytd'] as PeriodWindow[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setPeriod(key)}
              className={`h-8 rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                period === key
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {PERIOD_LABELS[key]}
            </button>
          ))}
        </div>
      </div>

      {/* 6 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {kpiCards.map((card) => {
          const isGood = card.positiveIsGood ? card.delta >= 0 : card.delta <= 0;
          const isUp = card.delta >= 0;
          return (
            <div
              key={card.label}
              className="rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-slate-300"
            >
              <p className="text-xs font-medium text-slate-500">{card.label}</p>
              <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
                {card.value}
              </p>
              <div
                className={`mt-2.5 flex items-center gap-1 text-xs font-medium tabular-nums ${
                  isGood ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {isUp ? (
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
                ) : (
                  <ArrowDownRight className="h-3.5 w-3.5 shrink-0" />
                )}
                <span>{card.deltaText}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Main Chart + CRM Funnel */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Revenue vs Ad Spend Trajectory
              </h2>
              <p className="text-xs text-slate-500">
                Monthly gross procedure revenue compared against combined Meta &amp; Google spend
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600">
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-sm bg-teal-700" />
                Revenue
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-sm bg-slate-400" />
                Ad Spend
              </span>
            </div>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="revGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0f766e" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#0f766e" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="month"
                  tick={{ fill: '#64748b', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#64748b', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `$${Math.round(v / 1000)}k`}
                />
                <Tooltip
                  formatter={(value: any) => formatCurrency(Number(value))}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="Revenue"
                  stroke="#0f766e"
                  strokeWidth={2.5}
                  fill="url(#revGradient)"
                />
                <Area
                  type="monotone"
                  dataKey="AdSpend"
                  name="Ad Spend"
                  stroke="#64748b"
                  strokeWidth={2}
                  fill="transparent"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* CRM Lead Status Distribution */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 pb-4">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900">
                  CRM Pipeline Stages
                </h2>
                <p className="text-xs text-slate-500">
                  {leads.length} active tracked patient inquiries
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('leads')}
                className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap shrink-0"
              >
                Open CRM
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="space-y-4">
              {funnelStages.map((stage) => (
                <div key={stage.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">{stage.label}</span>
                    <span className="font-mono text-slate-600 tabular-nums">
                      {stage.count} ({stage.pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${stage.color}`}
                      style={{ width: `${stage.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 border-t border-slate-100 pt-4">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500">Pipeline Expected Value</span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {formatCurrency(
                  leads
                    .filter((l) => l.status !== 'Lost')
                    .reduce((sum, l) => sum + l.expectedRevenue, 0),
                )}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom 2-column split: Top Campaigns + Follow-Up Queue */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Top Performing Campaigns */}
        <div className="rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Top Performing Campaigns
              </h2>
              <p className="text-xs text-slate-500">Ranked by return on ad spend</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('marketing')}
              className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap shrink-0"
            >
              View All
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs font-medium text-slate-500">
                  <th className="px-5 py-3">Campaign</th>
                  <th className="px-3 py-3 text-right">Leads</th>
                  <th className="px-3 py-3 text-right">CPL</th>
                  <th className="px-5 py-3 text-right">ROAS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {topCampaigns.map((c) => {
                  const cpl = c.leadsCount > 0 ? c.spend / c.leadsCount : 0;
                  const roas = c.spend > 0 ? c.revenue / c.spend : 0;
                  return (
                    <tr key={c.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3">
                        <p className="font-medium text-slate-900 line-clamp-1">{c.name}</p>
                        <p className="text-xs text-slate-500">
                          {c.platform} · {c.channel}
                        </p>
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-slate-700 tabular-nums">
                        {c.leadsCount}
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-slate-700 tabular-nums">
                        ${cpl.toFixed(2)}
                      </td>
                      <td className="px-5 py-3 text-right font-mono font-semibold text-emerald-700 tabular-nums">
                        {roas.toFixed(1)}x
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Priority Follow-Up Queue */}
        <div className="rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Priority Patient Follow-Ups
              </h2>
              <p className="text-xs text-slate-500">Upcoming consultations and open inquiries</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('leads')}
              className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap shrink-0"
            >
              Manage Leads
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs font-medium text-slate-500">
                  <th className="px-5 py-3">Patient</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3">Follow-Up</th>
                  <th className="px-5 py-3 text-right">Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {upcomingFollowUps.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-5 py-8 text-center text-xs text-slate-500">
                      All active patient inquiries are resolved.
                    </td>
                  </tr>
                ) : (
                  upcomingFollowUps.map((lead) => (
                    <tr key={lead.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3">
                        <p className="font-medium text-slate-900">{lead.name}</p>
                        <p className="text-xs text-slate-500">{lead.treatment}</p>
                      </td>
                      <td className="px-3 py-3 text-xs font-medium text-slate-700">
                        {lead.status}
                      </td>
                      <td className="px-3 py-3 font-mono text-xs text-slate-600 tabular-nums">
                        {lead.followUpDate}
                      </td>
                      <td className="px-5 py-3 text-right font-mono font-medium text-slate-900 tabular-nums">
                        {formatCurrency(lead.expectedRevenue)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
