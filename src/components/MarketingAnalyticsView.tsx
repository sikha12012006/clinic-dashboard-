import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { Campaign, UserRole } from '../types/clinic.ts';

interface MarketingAnalyticsViewProps {
  campaigns: Campaign[];
  loading: boolean;
  userRole: UserRole;
  isDemoMode: boolean;
  onUpdateCampaignStatus: (id: number, status: Campaign['status']) => Promise<void>;
}

type PlatformFilter = 'All' | 'Meta Ads' | 'Google Ads';

function formatCurrency(val: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(val);
}

export const MarketingAnalyticsView: React.FC<MarketingAnalyticsViewProps> = ({
  campaigns,
  loading,
  userRole,
  isDemoMode,
  onUpdateCampaignStatus,
}) => {
  const [platformFilter, setPlatformFilter] = useState<PlatformFilter>('All');
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  const canManage = isDemoMode || userRole === 'admin' || userRole === 'manager';

  const filteredCampaigns = useMemo(() => {
    if (platformFilter === 'All') return campaigns;
    return campaigns.filter((c) => c.platform === platformFilter);
  }, [campaigns, platformFilter]);

  const channelComparison = useMemo(() => {
    const summarize = (platform: 'Meta Ads' | 'Google Ads') => {
      const subset = campaigns.filter((c) => c.platform === platform);
      const spend = subset.reduce((s, c) => s + c.spend, 0);
      const impressions = subset.reduce((s, c) => s + c.impressions, 0);
      const clicks = subset.reduce((s, c) => s + c.clicks, 0);
      const leads = subset.reduce((s, c) => s + c.leadsCount, 0);
      const conversions = subset.reduce((s, c) => s + c.conversions, 0);
      const revenue = subset.reduce((s, c) => s + c.revenue, 0);
      return {
        platform,
        spend,
        impressions,
        clicks,
        ctr: impressions > 0 ? (clicks / impressions) * 100 : 0,
        cpc: clicks > 0 ? spend / clicks : 0,
        leads,
        cpl: leads > 0 ? spend / leads : 0,
        conversions,
        cpa: conversions > 0 ? spend / conversions : 0,
        revenue,
        roas: spend > 0 ? revenue / spend : 0,
      };
    };

    return [summarize('Meta Ads'), summarize('Google Ads')];
  }, [campaigns]);

  const campaignChartData = useMemo(
    () =>
      filteredCampaigns.map((c) => ({
        shortName: c.name.split('—')[0].trim().slice(0, 22),
        Leads: c.leadsCount,
        Conversions: c.conversions,
        CTR: c.impressions > 0 ? Number(((c.clicks / c.impressions) * 100).toFixed(2)) : 0,
        CPC: c.clicks > 0 ? Number((c.spend / c.clicks).toFixed(2)) : 0,
        CPA: c.conversions > 0 ? Math.round(c.spend / c.conversions) : 0,
      })),
    [filteredCampaigns],
  );

  const handleStatusChange = async (id: number, status: Campaign['status']) => {
    setUpdatingId(id);
    try {
      await onUpdateCampaignStatus(id, status);
    } finally {
      setUpdatingId(null);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="h-44 animate-pulse rounded-xl border border-slate-200 bg-white" />
          <div className="h-44 animate-pulse rounded-xl border border-slate-200 bg-white" />
        </div>
        <div className="h-80 animate-pulse rounded-xl border border-slate-200 bg-white" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header + Platform Filter */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Marketing Analytics
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Channel performance across Meta Ads (Facebook &amp; Instagram) and Google Ads (Search, Display &amp; YouTube).
          </p>
        </div>

        <div
          className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-1 self-start"
          role="group"
          aria-label="Ad platform filter"
        >
          {(['All', 'Meta Ads', 'Google Ads'] as PlatformFilter[]).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setPlatformFilter(item)}
              className={`h-8 rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                platformFilter === item
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {item === 'All' ? 'All Platforms' : item}
            </button>
          ))}
        </div>
      </div>

      {/* Meta vs Google Side-by-Side Comparison */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {channelComparison.map((ch) => (
          <div
            key={ch.platform}
            className="rounded-xl border border-slate-200 bg-white p-5"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900">
                  {ch.platform}
                </h2>
                <p className="text-xs text-slate-500">
                  {ch.platform === 'Meta Ads'
                    ? 'Facebook Feed, Reels & Instagram Stories'
                    : 'Google Search, Display Network & YouTube'}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-slate-500">Blended ROAS</p>
                <p className="font-mono text-lg font-semibold text-emerald-700 tabular-nums">
                  {ch.roas.toFixed(2)}x
                </p>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-4 sm:grid-cols-4">
              <div>
                <p className="text-xs text-slate-500">Spend</p>
                <p className="mt-0.5 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                  {formatCurrency(ch.spend)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Impressions</p>
                <p className="mt-0.5 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                  {(ch.impressions / 1000).toFixed(1)}k
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Clicks</p>
                <p className="mt-0.5 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                  {ch.clicks.toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">CTR</p>
                <p className="mt-0.5 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                  {ch.ctr.toFixed(2)}%
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Avg CPC</p>
                <p className="mt-0.5 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                  ${ch.cpc.toFixed(2)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Leads</p>
                <p className="mt-0.5 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                  {ch.leads}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">CPL</p>
                <p className="mt-0.5 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                  ${ch.cpl.toFixed(2)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">CPA</p>
                <p className="mt-0.5 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                  {formatCurrency(ch.cpa)}
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Interactive Charts */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="pb-4">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Campaign-Wise Lead Generation &amp; Surgeries
            </h2>
            <p className="text-xs text-slate-500">
              Total leads captured compared to converted procedures per campaign
            </p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={campaignChartData} margin={{ top: 8, right: 8, left: 0, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="shortName"
                  tick={{ fill: '#64748b', fontSize: 11 }}
                  angle={-15}
                  textAnchor="end"
                  height={50}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis tick={{ fill: '#64748b', fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="Leads" fill="#0f766e" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Conversions" fill="#1e293b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="pb-4">
            <h2 className="font-display text-base font-semibold text-slate-900">
              CTR (%) vs Cost Per Acquisition ($)
            </h2>
            <p className="text-xs text-slate-500">
              Ad engagement rate plotted against patient acquisition cost by campaign
            </p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={campaignChartData}
                margin={{ top: 8, right: 8, left: 0, bottom: 20 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="shortName"
                  tick={{ fill: '#64748b', fontSize: 11 }}
                  angle={-15}
                  textAnchor="end"
                  height={50}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="left"
                  tick={{ fill: '#64748b', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `$${v}`}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  tick={{ fill: '#64748b', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `${v}%`}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar yAxisId="left" dataKey="CPA" name="CPA ($)" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="CTR"
                  name="CTR (%)"
                  stroke="#0f766e"
                  strokeWidth={2.5}
                  dot={{ r: 3.5 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Detailed Campaign Table */}
      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Campaign Performance Ledger
          </h2>
          <p className="text-xs text-slate-500">
            Showing {filteredCampaigns.length} campaigns with impression, click, acquisition, and revenue metrics
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/60 text-xs font-medium text-slate-500">
                <th className="px-5 py-3">Campaign</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3 text-right">Spend</th>
                <th className="px-3 py-3 text-right">Impr.</th>
                <th className="px-3 py-3 text-right">Clicks</th>
                <th className="px-3 py-3 text-right">CTR</th>
                <th className="px-3 py-3 text-right">CPC</th>
                <th className="px-3 py-3 text-right">Leads</th>
                <th className="px-3 py-3 text-right">CPA</th>
                <th className="px-5 py-3 text-right">ROAS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredCampaigns.map((c) => {
                const ctr = c.impressions > 0 ? (c.clicks / c.impressions) * 100 : 0;
                const cpc = c.clicks > 0 ? c.spend / c.clicks : 0;
                const cpa = c.conversions > 0 ? c.spend / c.conversions : 0;
                const roas = c.spend > 0 ? c.revenue / c.spend : 0;
                return (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-slate-900">{c.name}</p>
                      <p className="text-xs text-slate-500">
                        {c.platform} · {c.channel}
                      </p>
                    </td>
                    <td className="px-3 py-3.5">
                      {canManage ? (
                        <select
                          aria-label={`Status for ${c.name}`}
                          value={c.status}
                          disabled={updatingId === c.id}
                          onChange={(e) =>
                            handleStatusChange(c.id, e.target.value as Campaign['status'])
                          }
                          className={`h-8 rounded-md border px-2 text-xs font-medium focus:outline-2 focus:outline-teal-700 ${
                            c.status === 'Active'
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                              : c.status === 'Optimizing'
                              ? 'border-amber-200 bg-amber-50 text-amber-800'
                              : 'border-slate-200 bg-slate-100 text-slate-700'
                          }`}
                        >
                          <option value="Active">Active</option>
                          <option value="Optimizing">Optimizing</option>
                          <option value="Paused">Paused</option>
                        </select>
                      ) : (
                        <span className="text-xs font-medium text-slate-700">{c.status}</span>
                      )}
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono text-slate-800 tabular-nums">
                      {formatCurrency(c.spend)}
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono text-slate-600 tabular-nums">
                      {c.impressions.toLocaleString()}
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono text-slate-600 tabular-nums">
                      {c.clicks.toLocaleString()}
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono text-slate-700 tabular-nums">
                      {ctr.toFixed(2)}%
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono text-slate-700 tabular-nums">
                      ${cpc.toFixed(2)}
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono font-medium text-slate-900 tabular-nums">
                      {c.leadsCount}
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono text-slate-700 tabular-nums">
                      {formatCurrency(cpa)}
                    </td>
                    <td
                      className={`px-5 py-3.5 text-right font-mono font-semibold tabular-nums ${
                        roas >= 6
                          ? 'text-emerald-700'
                          : roas >= 3
                          ? 'text-amber-700'
                          : 'text-rose-700'
                      }`}
                    >
                      {roas.toFixed(2)}x
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
