import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';
import { requireAuth, requireRole, type AuthRequest } from './src/middleware/auth.ts';
import {
  bulkInsertLeads,
  createLeadRecord,
  deleteLeadRecord,
  getDashboardBundle,
  listTeamUsers,
  replaceAiInsights,
  updateCampaignRecord,
  updateLeadRecord,
  updateTeamUserRole,
} from './src/db/queries.ts';
import { DEMO_AI_INSIGHTS } from './src/lib/demoData.ts';
import type { AiInsight, LeadStatus, UserRole } from './src/types/clinic.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const VALID_LEAD_STATUSES: LeadStatus[] = [
  'New',
  'Contacted',
  'Consultation Booked',
  'Converted',
  'Lost',
];

const VALID_ROLES: UserRole[] = ['admin', 'manager', 'coordinator', 'viewer'];

const app = express();
app.use(express.json({ limit: '2mb' }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'hairgrowth-analytics-ai' });
});

// Current authenticated user + RBAC profile
app.get('/api/me', requireAuth, (req: AuthRequest, res) => {
  res.json({ user: req.clinicUser });
});

// Complete dashboard bundle from Cloud SQL PostgreSQL
app.get('/api/dashboard', requireAuth, async (req: AuthRequest, res) => {
  try {
    const bundle = await getDashboardBundle();
    res.json({
      ...bundle,
      currentUser: req.clinicUser,
    });
  } catch (error: unknown) {
    console.error('Dashboard fetch error:', error);
    const message = error instanceof Error ? error.message : 'Failed to load dashboard';
    res.status(500).json({ error: message });
  }
});

// Leads CRM CRUD
app.post(
  '/api/leads',
  requireAuth,
  requireRole(['admin', 'manager', 'coordinator']),
  async (req: AuthRequest, res) => {
    try {
      const body = req.body ?? {};
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
      const source = typeof body.source === 'string' ? body.source.trim() : '';
      const treatment = typeof body.treatment === 'string' ? body.treatment.trim() : '';
      const status = VALID_LEAD_STATUSES.includes(body.status) ? (body.status as LeadStatus) : 'New';
      const followUpDate =
        typeof body.followUpDate === 'string' && body.followUpDate.trim()
          ? body.followUpDate.trim()
          : new Date().toISOString().slice(0, 10);
      const expectedRevenue = Number(body.expectedRevenue);

      if (!name || !phone || !source || !treatment || !Number.isFinite(expectedRevenue) || expectedRevenue < 0) {
        res.status(400).json({
          error: 'Invalid lead payload. Name, phone, source, treatment, and expected revenue are required.',
        });
        return;
      }

      const lead = await createLeadRecord({
        name: name.slice(0, 120),
        phone: phone.slice(0, 40),
        email: typeof body.email === 'string' ? body.email.trim().slice(0, 120) : null,
        source: source.slice(0, 80),
        campaignName: typeof body.campaignName === 'string' ? body.campaignName.trim().slice(0, 140) : null,
        treatment: treatment.slice(0, 80),
        status,
        followUpDate: followUpDate.slice(0, 20),
        expectedRevenue,
        graftsEstimate: Number.isFinite(Number(body.graftsEstimate)) ? Number(body.graftsEstimate) : 2500,
        notes: typeof body.notes === 'string' ? body.notes.trim().slice(0, 500) : null,
        assignedTo: typeof body.assignedTo === 'string' ? body.assignedTo.trim().slice(0, 80) : null,
      });

      res.status(201).json({ lead });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to create lead';
      res.status(500).json({ error: message });
    }
  },
);

app.patch(
  '/api/leads/:id',
  requireAuth,
  requireRole(['admin', 'manager', 'coordinator']),
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid lead ID' });
        return;
      }

      const body = req.body ?? {};
      const patch: Record<string, unknown> = {};

      if (typeof body.name === 'string' && body.name.trim()) patch.name = body.name.trim().slice(0, 120);
      if (typeof body.phone === 'string' && body.phone.trim()) patch.phone = body.phone.trim().slice(0, 40);
      if (body.email !== undefined) patch.email = typeof body.email === 'string' ? body.email.trim().slice(0, 120) : null;
      if (typeof body.source === 'string' && body.source.trim()) patch.source = body.source.trim().slice(0, 80);
      if (body.campaignName !== undefined) {
        patch.campaignName = typeof body.campaignName === 'string' ? body.campaignName.trim().slice(0, 140) : null;
      }
      if (typeof body.treatment === 'string' && body.treatment.trim()) {
        patch.treatment = body.treatment.trim().slice(0, 80);
      }
      if (body.status !== undefined) {
        if (!VALID_LEAD_STATUSES.includes(body.status)) {
          res.status(400).json({ error: 'Invalid lead status' });
          return;
        }
        patch.status = body.status;
      }
      if (typeof body.followUpDate === 'string' && body.followUpDate.trim()) {
        patch.followUpDate = body.followUpDate.trim().slice(0, 20);
      }
      if (body.expectedRevenue !== undefined) {
        const rev = Number(body.expectedRevenue);
        if (!Number.isFinite(rev) || rev < 0) {
          res.status(400).json({ error: 'Invalid expected revenue' });
          return;
        }
        patch.expectedRevenue = rev;
      }
      if (body.graftsEstimate !== undefined) {
        const g = Number(body.graftsEstimate);
        patch.graftsEstimate = Number.isFinite(g) && g >= 0 ? g : 0;
      }
      if (body.notes !== undefined) {
        patch.notes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 500) : null;
      }
      if (body.assignedTo !== undefined) {
        patch.assignedTo = typeof body.assignedTo === 'string' ? body.assignedTo.trim().slice(0, 80) : null;
      }

      const updated = await updateLeadRecord(id, patch);
      if (!updated) {
        res.status(404).json({ error: 'Lead not found' });
        return;
      }
      res.json({ lead: updated });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to update lead';
      res.status(500).json({ error: message });
    }
  },
);

app.delete(
  '/api/leads/:id',
  requireAuth,
  requireRole(['admin', 'manager']),
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid lead ID' });
        return;
      }
      const deleted = await deleteLeadRecord(id);
      if (!deleted) {
        res.status(404).json({ error: 'Lead not found' });
        return;
      }
      res.json({ ok: true, id });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to delete lead';
      res.status(500).json({ error: message });
    }
  },
);

// Bulk import leads (CSV or Google Sheets)
app.post(
  '/api/leads/import',
  requireAuth,
  requireRole(['admin', 'manager', 'coordinator']),
  async (req: AuthRequest, res) => {
    try {
      const rawLeads = Array.isArray(req.body?.leads) ? req.body.leads : [];
      if (rawLeads.length === 0) {
        res.status(400).json({ error: 'No valid lead rows provided for import.' });
        return;
      }
      if (rawLeads.length > 200) {
        res.status(400).json({ error: 'Import limit is 200 rows per batch.' });
        return;
      }

      const sanitized = rawLeads
        .filter((item: any) => item && typeof item.name === 'string' && item.name.trim())
        .map((item: any) => ({
          name: String(item.name).trim().slice(0, 120),
          phone: String(item.phone || 'Not provided').trim().slice(0, 40),
          email: item.email ? String(item.email).trim().slice(0, 120) : null,
          source: String(item.source || 'Google Sheets Import').trim().slice(0, 80),
          campaignName: item.campaignName ? String(item.campaignName).trim().slice(0, 140) : null,
          treatment: String(item.treatment || 'FUE Hair Transplant').trim().slice(0, 80),
          status: VALID_LEAD_STATUSES.includes(item.status)
            ? (item.status as LeadStatus)
            : 'New',
          followUpDate:
            typeof item.followUpDate === 'string' && item.followUpDate.trim()
              ? item.followUpDate.trim().slice(0, 20)
              : new Date().toISOString().slice(0, 10),
          expectedRevenue:
            Number.isFinite(Number(item.expectedRevenue)) && Number(item.expectedRevenue) >= 0
              ? Number(item.expectedRevenue)
              : 4500,
          graftsEstimate:
            Number.isFinite(Number(item.graftsEstimate)) && Number(item.graftsEstimate) >= 0
              ? Number(item.graftsEstimate)
              : 2500,
          notes: item.notes ? String(item.notes).trim().slice(0, 500) : null,
          assignedTo: item.assignedTo ? String(item.assignedTo).trim().slice(0, 80) : null,
        }));

      if (sanitized.length === 0) {
        res.status(400).json({ error: 'No rows contained a valid patient lead name.' });
        return;
      }

      const created = await bulkInsertLeads(sanitized);
      res.status(201).json({ importedCount: created.length, leads: created });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to import leads';
      res.status(500).json({ error: message });
    }
  },
);

// Campaign status & budget management
app.patch(
  '/api/campaigns/:id',
  requireAuth,
  requireRole(['admin', 'manager']),
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid campaign ID' });
        return;
      }
      const patch: Partial<{ status: string; budget: number }> = {};
      if (['Active', 'Paused', 'Optimizing'].includes(req.body?.status)) {
        patch.status = req.body.status;
      }
      if (req.body?.budget !== undefined) {
        const b = Number(req.body.budget);
        if (!Number.isFinite(b) || b <= 0) {
          res.status(400).json({ error: 'Invalid campaign budget' });
          return;
        }
        patch.budget = b;
      }
      const updated = await updateCampaignRecord(id, patch);
      if (!updated) {
        res.status(404).json({ error: 'Campaign not found' });
        return;
      }
      res.json({ campaign: updated });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to update campaign';
      res.status(500).json({ error: message });
    }
  },
);

// Team & RBAC management
app.get(
  '/api/team',
  requireAuth,
  requireRole(['admin', 'manager']),
  async (_req: AuthRequest, res) => {
    try {
      const members = await listTeamUsers();
      res.json({ members });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to load team';
      res.status(500).json({ error: message });
    }
  },
);

app.patch(
  '/api/team/:id/role',
  requireAuth,
  requireRole(['admin']),
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      const role = req.body?.role as UserRole;
      if (!Number.isInteger(id) || id <= 0 || !VALID_ROLES.includes(role)) {
        res.status(400).json({ error: 'Invalid user ID or role' });
        return;
      }
      if (req.clinicUser?.id === id && role !== 'admin') {
        res.status(400).json({ error: 'Cannot downgrade your own admin access.' });
        return;
      }
      const updated = await updateTeamUserRole(id, role);
      if (!updated) {
        res.status(404).json({ error: 'Team member not found' });
        return;
      }
      res.json({ member: updated });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to update role';
      res.status(500).json({ error: message });
    }
  },
);

// Gemini AI Marketing Insights Generator
app.post(
  '/api/ai/insights',
  requireAuth,
  requireRole(['admin', 'manager', 'coordinator']),
  async (req: AuthRequest, res) => {
    try {
      const apiKey = process.env['GEMINI_API_KEY'];
      const focusArea =
        typeof req.body?.focusArea === 'string' && req.body.focusArea.trim()
          ? req.body.focusArea.trim().slice(0, 120)
          : 'Full Clinic Funnel & Ad Spend Optimization';

      if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
        const savedDemo = await replaceAiInsights(DEMO_AI_INSIGHTS);
        res.json({
          mode: 'demo',
          notice: 'No GEMINI_API_KEY configured — displaying clearly labelled demo insights.',
          insights: savedDemo,
        });
        return;
      }

      const bundle = await getDashboardBundle();

      // Summarize aggregated metrics without sending raw patient PII
      const campaignSummary = bundle.campaigns.map((c) => ({
        name: c.name,
        platform: c.platform,
        channel: c.channel,
        status: c.status,
        spend: c.spend,
        impressions: c.impressions,
        clicks: c.clicks,
        ctrPct: c.impressions > 0 ? Number(((c.clicks / c.impressions) * 100).toFixed(2)) : 0,
        cpc: c.clicks > 0 ? Number((c.spend / c.clicks).toFixed(2)) : 0,
        leads: c.leadsCount,
        cpl: c.leadsCount > 0 ? Number((c.spend / c.leadsCount).toFixed(2)) : 0,
        conversions: c.conversions,
        cpa: c.conversions > 0 ? Number((c.spend / c.conversions).toFixed(2)) : 0,
        revenue: c.revenue,
        roas: c.spend > 0 ? Number((c.revenue / c.spend).toFixed(2)) : 0,
      }));

      const statusBreakdown = bundle.leads.reduce<Record<string, number>>((acc, l) => {
        acc[l.status] = (acc[l.status] ?? 0) + 1;
        return acc;
      }, {});

      const treatmentBreakdown = bundle.leads.reduce<Record<string, { count: number; expectedRevenue: number }>>(
        (acc, l) => {
          if (!acc[l.treatment]) acc[l.treatment] = { count: 0, expectedRevenue: 0 };
          acc[l.treatment].count += 1;
          acc[l.treatment].expectedRevenue += l.expectedRevenue;
          return acc;
        },
        {},
      );

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const prompt = `Analyze the following hair transplant clinic marketing and CRM metrics and generate 5 concrete, quantitative recommendations.
Focus area: ${focusArea}

Campaign Performance:
${JSON.stringify(campaignSummary, null, 2)}

Lead Funnel Status Counts:
${JSON.stringify(statusBreakdown, null, 2)}

Treatment Pipeline Breakdown:
${JSON.stringify(treatmentBreakdown, null, 2)}

Cover all 5 categories:
1. Underperforming Campaign (identify wasted ad spend using exact campaign names & CPA/ROAS)
2. Cost Reduction (how to lower CPL / CPC on Meta or Google)
3. Conversion Trend (lead-to-consultation-to-surgery velocity insights)
4. Budget Allocation (exact Meta vs Google budget reallocation recommendation)
5. Marketing Action (high-impact creative, retargeting, or follow-up play for hair restoration patients)`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'You are a senior growth & performance marketing strategist specializing exclusively in hair transplant and medical aesthetics clinics (FUE, DHI, FUT, PRP, SMP). Ground every insight strictly in the numbers provided. Keep titles crisp (<= 12 words), summaries concise (1-2 sentences), and estimatedImpact concrete with dollar or percentage figures.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                category: {
                  type: Type.STRING,
                  description:
                    'Must be one of: Underperforming Campaign, Cost Reduction, Conversion Trend, Budget Allocation, Marketing Action',
                },
                impactLevel: {
                  type: Type.STRING,
                  description: 'Must be one of: High, Medium, Low',
                },
                summary: { type: Type.STRING },
                recommendation: { type: Type.STRING },
                estimatedImpact: { type: Type.STRING },
              },
              required: [
                'title',
                'category',
                'impactLevel',
                'summary',
                'recommendation',
                'estimatedImpact',
              ],
            },
          },
        },
      });

      const rawText = (response.text ?? '[]').trim();
      const parsed = JSON.parse(rawText) as Array<Record<string, string>>;

      const validCategories = new Set([
        'Underperforming Campaign',
        'Cost Reduction',
        'Conversion Trend',
        'Budget Allocation',
        'Marketing Action',
      ]);
      const validImpacts = new Set(['High', 'Medium', 'Low']);

      const normalized: Omit<AiInsight, 'id' | 'createdAt'>[] = parsed.slice(0, 6).map((item) => ({
        title: String(item.title || 'Clinic Marketing Recommendation').slice(0, 140),
        category: (validCategories.has(item.category)
          ? item.category
          : 'Marketing Action') as AiInsight['category'],
        impactLevel: (validImpacts.has(item.impactLevel)
          ? item.impactLevel
          : 'Medium') as AiInsight['impactLevel'],
        summary: String(item.summary || '').slice(0, 400),
        recommendation: String(item.recommendation || '').slice(0, 500),
        estimatedImpact: String(item.estimatedImpact || 'Projected conversion lift').slice(0, 120),
        sourceMode: 'gemini',
      }));

      if (normalized.length === 0) {
        res.status(502).json({ error: 'Gemini returned an empty recommendations payload.' });
        return;
      }

      const saved = await replaceAiInsights(normalized);
      res.json({ mode: 'gemini', insights: saved });
    } catch (error: unknown) {
      console.error('Gemini AI insights error:', error);
      const msg = error instanceof Error ? error.message : 'Failed to generate AI insights.';
      if (msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID') || msg.includes('403') || msg.includes('400')) {
        res.status(400).json({
          error: 'Gemini API authentication failed. Please verify GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }
      if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
        res.status(429).json({
          error: 'Gemini API quota temporarily exceeded. Please retry shortly or check Settings > Secrets.',
        });
        return;
      }
      res.status(500).json({ error: msg });
    }
  },
);

async function startServer() {
  const port = Number(process.env['PORT'] || 3000);

  if (process.env['NODE_ENV'] !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`HairGrowth Analytics AI running on http://0.0.0.0:${port}`);
  });
}

startServer();
