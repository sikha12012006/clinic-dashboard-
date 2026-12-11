import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  RefreshCw,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import type { AiInsight, UserRole } from '../types/clinic.ts';

interface AiInsightsViewProps {
  insights: AiInsight[];
  loading: boolean;
  isDemoMode: boolean;
  userRole: UserRole;
  onGenerateInsights: (focusArea: string) => Promise<{
    mode: 'gemini' | 'demo';
    notice?: string;
  }>;
  onSignIn: () => void;
}

const FOCUS_OPTIONS = [
  'Full Clinic Funnel & Ad Spend Optimization',
  'Identify Underperforming Campaigns & Cut Wasted Spend',
  'Reduce Cost Per Lead (CPL) on Meta & Google Ads',
  'Improve Consultation-to-Surgery Conversion Trends',
  'Optimal Budget Allocation Across FUE, DHI & PRP',
];

const IMPACT_TEXT_COLOR: Record<AiInsight['impactLevel'], string> = {
  High: 'text-emerald-700',
  Medium: 'text-amber-700',
  Low: 'text-slate-600',
};

export const AiInsightsView: React.FC<AiInsightsViewProps> = ({
  insights,
  loading,
  isDemoMode,
  userRole,
  onGenerateInsights,
  onSignIn,
}) => {
  const [focusArea, setFocusArea] = useState(FOCUS_OPTIONS[0]);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const canRun = !isDemoMode && ['admin', 'manager', 'coordinator'].includes(userRole);
  const isShowingDemo =
    isDemoMode || insights.some((item) => item.sourceMode === 'demo');

  const handleGenerate = async () => {
    setError(null);
    setNotice(null);
    setGenerating(true);
    try {
      const result = await onGenerateInsights(focusArea);
      if (result.notice) {
        setNotice(result.notice);
      }
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Unable to generate AI recommendations.',
      );
    } finally {
      setGenerating(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-24 animate-pulse rounded-xl border border-slate-200 bg-white" />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-48 animate-pulse rounded-xl border border-slate-200 bg-white" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            AI Marketing Insights
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Automated diagnosis of underperforming campaigns, CPL reduction levers, conversion trends, and budget allocation.
          </p>
        </div>

        <div className="text-xs font-medium text-slate-600">
          {isShowingDemo ? (
            <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-3 py-1.5 text-amber-800">
              Demo Insights Mode
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-md border border-teal-200 bg-teal-50 px-3 py-1.5 text-teal-800">
              Live Gemini Analysis
            </span>
          )}
        </div>
      </div>

      {/* Analysis Control Bar */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex-1 max-w-xl">
            <label
              htmlFor="ai-focus-select"
              className="block text-xs font-medium text-slate-700"
            >
              Optimization Focus
            </label>
            <select
              id="ai-focus-select"
              value={focusArea}
              onChange={(e) => setFocusArea(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
            >
              {FOCUS_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {isDemoMode ? (
              <button
                type="button"
                onClick={onSignIn}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                <Sparkles className="h-4 w-4 text-teal-400" />
                <span>Sign in to Run Live Gemini Analysis</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleGenerate}
                disabled={generating || !canRun}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-teal-700 px-4 text-xs font-semibold text-white transition-colors hover:bg-teal-800 disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                <RefreshCw className={`h-4 w-4 ${generating ? 'animate-spin' : ''}`} />
                <span>
                  {generating ? 'Analyzing Clinic Data...' : 'Generate AI Recommendations'}
                </span>
              </button>
            )}
          </div>
        </div>

        {notice && (
          <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900">
            {notice}
          </div>
        )}

        {error && (
          <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* Insight Cards Grid */}
      {insights.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
          <p className="font-display text-base font-semibold text-slate-900">
            No AI recommendations generated yet
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Click Generate AI Recommendations above to analyze your campaigns and patient pipeline.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {insights.map((insight) => (
            <article
              key={insight.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-slate-300"
            >
              <div>
                <div className="flex items-center justify-between gap-3 text-xs text-slate-500">
                  <span className="font-medium text-slate-600">
                    {insight.category} ·{' '}
                    <span className={IMPACT_TEXT_COLOR[insight.impactLevel]}>
                      {insight.impactLevel} Impact
                    </span>
                  </span>
                  <span className="text-slate-400">
                    {insight.sourceMode === 'demo' ? 'Demo Insight' : 'Gemini AI'}
                  </span>
                </div>

                <h2 className="mt-2.5 font-display text-base font-semibold text-slate-900">
                  {insight.title}
                </h2>

                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {insight.summary}
                </p>

                <div className="mt-4 border-t border-slate-100 pt-3.5">
                  <p className="text-xs font-semibold text-slate-800">Recommended Action</p>
                  <p className="mt-1 text-sm leading-relaxed text-slate-700">
                    {insight.recommendation}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-teal-800">
                  <TrendingUp className="h-3.5 w-3.5" />
                  {insight.estimatedImpact}
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
