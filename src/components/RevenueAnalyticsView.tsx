import React, { useMemo } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { WEEKLY_COMPARISONS } from '../lib/demoData.ts';
import type { Lead, MonthlyMetric } from '../types/clinic.ts';

interface RevenueAnalyticsViewProps {
  leads: Lead[];
  monthlyMetrics: MonthlyMetric[];
  loading: boolean;
}

function formatCurrency(val: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(val);
}

export const RevenueAnalyticsView: React.FC<RevenueAnalyticsViewProps> = ({
  leads,
  monthlyMetrics,
  loading,
}) => {
  const actualMonths = useMemo(
    () => monthlyMetrics.filter((m) => !m.isForecast),
    [monthlyMetrics],
  );
  const forecastMonths = useMemo(
    () => monthlyMetrics.filter((m) => m.isForecast),
    [monthlyMetrics],
  );

  const convertedStats = useMemo(() => {
    const converted = leads.filter((l) => l.status === 'Converted');
    const booked = leads.filter((l) => l.status === 'Consultation Booked');
    const convertedRevenue = converted.reduce((s, l) => s + l.expectedRevenue, 0);
    const bookedPipeline = booked.reduce((s, l) => s + l.expectedRevenue, 0);
    const avgTicket = converted.length > 0 ? convertedRevenue / converted.length : 0;

    return {
      convertedCount: converted.length,
      convertedRevenue,
      bookedPipeline,
      avgTicket,
    };
  }, [leads]);

  const treatmentBreakdown = useMemo(() => {
    // Combine baseline clinic monthly procedure volume with live CRM lead revenue
    const baselineByTreatment: Record<string, { clinicRevenue: number; cases: number }> = {
      'FUE Hair Transplant': { clinicRevenue: 218000, cases: 34 },
      'DHI Implantation': { clinicRevenue: 112000, cases: 19 },
      'FUT Strip Surgery': { clinicRevenue: 41000, cases: 6 },
      'PRP Hair Restoration': { clinicRevenue: 24500, cases: 14 },
      'Beard & Eyebrow Transplant': { clinicRevenue: 11200, cases: 3 },
      'Scalp Micropigmentation': { clinicRevenue: 7450, cases: 3 },
    };

    const crmMap: Record<string, { convertedRev: number; pipelineRev: number; count: number }> = {};
    for (const lead of leads) {
      if (!crmMap[lead.treatment]) {
        crmMap[lead.treatment] = { convertedRev: 0, pipelineRev: 0, count: 0 };
      }
      crmMap[lead.treatment].count += 1;
      if (lead.status === 'Converted') {
        crmMap[lead.treatment].convertedRev += lead.expectedRevenue;
      } else if (lead.status !== 'Lost') {
        crmMap[lead.treatment].pipelineRev += lead.expectedRevenue;
      }
    }

    const allTreatments = new Set([
      ...Object.keys(baselineByTreatment),
      ...Object.keys(crmMap),
    ]);

    return Array.from(allTreatments)
      .map((treatment) => {
        const base = baselineByTreatment[treatment] ?? { clinicRevenue: 0, cases: 0 };
        const crm = crmMap[treatment] ?? { convertedRev: 0, pipelineRev: 0, count: 0 };
        return {
          treatment,
          shortName: treatment.replace(' Hair Transplant', '').replace(' Restoration', ''),
          TotalRevenue: base.clinicRevenue + crm.convertedRev,
          CrmConverted: crm.convertedRev,
          PipelineValue: crm.pipelineRev,
          Cases: base.cases + crm.count,
        };
      })
      .sort((a, b) => b.TotalRevenue - a.TotalRevenue);
  }, [leads]);

  const forecastSeries = useMemo(() => {
    return monthlyMetrics.map((m) => ({
      month: m.monthLabel,
      ActualRevenue: m.isForecast ? null : Math.round(m.revenue),
      ForecastRevenue: m.isForecast ? Math.round(m.revenue) : null,
      Procedures: m.procedures,
    }));
  }, [monthlyMetrics]);

  const latestActual = actualMonths[actualMonths.length - 1];
  const prevActual = actualMonths[actualMonths.length - 2];
  const momDelta =
    latestActual && prevActual && prevActual.revenue > 0
      ? ((latestActual.revenue - prevActual.revenue) / prevActual.revenue) * 100
      : 0;
  const nextQuarterForecast = forecastMonths.reduce((s, m) => s + m.revenue, 0);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white" />
          ))}
        </div>
        <div className="h-80 animate-pulse rounded-xl border border-slate-200 bg-white" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
          Revenue &amp; Forecasting
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Monthly and weekly revenue tracking, procedure-level breakdown, CRM converted value, and Q1 forecast.
        </p>
      </div>

      {/* Top 4 Financial Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Current Month Revenue</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {formatCurrency(latestActual?.revenue ?? 0)}
          </p>
          <p className="mt-1.5 text-xs font-medium text-emerald-700 tabular-nums">
            {momDelta >= 0 ? '+' : ''}
            {momDelta.toFixed(1)}% vs {prevActual?.monthLabel ?? 'prior month'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">CRM Converted Leads Revenue</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {formatCurrency(convertedStats.convertedRevenue)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {convertedStats.convertedCount} converted · Avg {formatCurrency(convertedStats.avgTicket)}/case
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Booked Consultation Pipeline</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {formatCurrency(convertedStats.bookedPipeline)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            Scheduled surgical evaluations
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">90-Day Projected Revenue</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-teal-800 tabular-nums">
            {formatCurrency(nextQuarterForecast)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            Jan–Mar 2027 trend forecast
          </p>
        </div>
      </div>

      {/* Monthly Tracking + Forecasting Chart */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Monthly Revenue Tracking &amp; 3-Month Forecast
            </h2>
            <p className="text-xs text-slate-500">
              Historical actuals (Apr–Dec 2026) connected to weighted pipeline forecast (Jan–Mar 2027)
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-slate-600">
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-sm bg-teal-700" />
              Actual Revenue
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-sm bg-amber-600" />
              Forecasted Revenue
            </span>
          </div>
        </div>

        <div className="h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={forecastSeries} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis
                dataKey="month"
                tick={{ fill: '#64748b', fontSize: 11 }}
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
                formatter={(value: any) => (value ? formatCurrency(Number(value)) : '—')}
                contentStyle={{
                  borderRadius: '8px',
                  border: '1px solid #e2e8f0',
                  fontSize: '12px',
                }}
              />
              <Area
                type="monotone"
                dataKey="ActualRevenue"
                name="Actual Revenue"
                stroke="#0f766e"
                strokeWidth={2.5}
                fill="#0f766e"
                fillOpacity={0.14}
                connectNulls={false}
              />
              <Area
                type="monotone"
                dataKey="ForecastRevenue"
                name="Forecasted Revenue"
                stroke="#d97706"
                strokeWidth={2.5}
                strokeDasharray="5 5"
                fill="#d97706"
                fillOpacity={0.12}
                connectNulls={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Weekly Comparison & Treatment-Wise Revenue */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="pb-4">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Weekly Revenue Comparison
            </h2>
            <p className="text-xs text-slate-500">
              Current month weekly collections vs prior month by week
            </p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={WEEKLY_COMPARISONS} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="week"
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
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="thisMonth" name="This Month" fill="#0f766e" radius={[4, 4, 0, 0]} />
                <Bar dataKey="lastMonth" name="Last Month" fill="#cbd5e1" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="pb-4">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Treatment-Wise Revenue Breakdown
            </h2>
            <p className="text-xs text-slate-500">
              Revenue attribution across hair restoration procedures and CRM converted deals
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                  <th className="py-2.5 pr-3">Treatment</th>
                  <th className="px-3 py-2.5 text-right">CRM Converted</th>
                  <th className="px-3 py-2.5 text-right">Open Pipeline</th>
                  <th className="pl-3 py-2.5 text-right">Total Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {treatmentBreakdown.map((item) => (
                  <tr key={item.treatment} className="hover:bg-slate-50/70">
                    <td className="py-3 pr-3">
                      <p className="font-medium text-slate-900">{item.treatment}</p>
                      <p className="text-xs text-slate-500 tabular-nums">{item.Cases} cases tracked</p>
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-emerald-700 tabular-nums">
                      {formatCurrency(item.CrmConverted)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-slate-600 tabular-nums">
                      {formatCurrency(item.PipelineValue)}
                    </td>
                    <td className="pl-3 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                      {formatCurrency(item.TotalRevenue)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
