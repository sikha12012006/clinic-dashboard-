import { count, desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  aiInsights,
  campaigns,
  leads,
  monthlyMetrics,
  users,
} from './schema.ts';
import {
  DEMO_AI_INSIGHTS,
  DEMO_CAMPAIGNS,
  DEMO_LEADS,
  DEMO_MONTHLY_METRICS,
} from '../lib/demoData.ts';
import type {
  AiInsight,
  Campaign,
  ClinicUser,
  Lead,
  LeadStatus,
  MonthlyMetric,
  UserRole,
} from '../types/clinic.ts';

const OWNER_EMAIL = (process.env['ADMIN_EMAIL'] || 'sikha12012006@gmail.com').toLowerCase();

export async function upsertClinicUser(input: {
  uid: string;
  email: string;
  displayName: string;
  photoUrl: string | null;
}): Promise<ClinicUser> {
  try {
    const existing = await db
      .select()
      .from(users)
      .where(eq(users.uid, input.uid))
      .limit(1);

    if (existing.length > 0) {
      const updated = await db
        .update(users)
        .set({
          email: input.email,
          displayName: input.displayName,
          photoUrl: input.photoUrl,
          lastLoginAt: new Date(),
        })
        .where(eq(users.uid, input.uid))
        .returning();
      const row = updated[0];
      return {
        id: row.id,
        uid: row.uid,
        email: row.email,
        displayName: row.displayName,
        photoUrl: row.photoUrl,
        role: row.role as UserRole,
        createdAt: row.createdAt.toISOString(),
        lastLoginAt: row.lastLoginAt.toISOString(),
      };
    }

    const totalUsersResult = await db.select({ value: count() }).from(users);
    const totalUsers = Number(totalUsersResult[0]?.value ?? 0);
    const initialRole: UserRole =
      totalUsers === 0 || input.email.toLowerCase() === OWNER_EMAIL
        ? 'admin'
        : 'coordinator';

    const inserted = await db
      .insert(users)
      .values({
        uid: input.uid,
        email: input.email,
        displayName: input.displayName,
        photoUrl: input.photoUrl,
        role: initialRole,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: input.email,
          displayName: input.displayName,
          photoUrl: input.photoUrl,
          lastLoginAt: new Date(),
        },
      })
      .returning();

    const row = inserted[0];
    return {
      id: row.id,
      uid: row.uid,
      email: row.email,
      displayName: row.displayName,
      photoUrl: row.photoUrl,
      role: row.role as UserRole,
      createdAt: row.createdAt.toISOString(),
      lastLoginAt: row.lastLoginAt.toISOString(),
    };
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function ensureInitialSeed(): Promise<void> {
  try {
    const [campaignCountRow] = await db.select({ value: count() }).from(campaigns);
    const [leadCountRow] = await db.select({ value: count() }).from(leads);
    const [metricCountRow] = await db.select({ value: count() }).from(monthlyMetrics);
    const [insightCountRow] = await db.select({ value: count() }).from(aiInsights);

    if (Number(campaignCountRow?.value ?? 0) === 0) {
      await db.insert(campaigns).values(DEMO_CAMPAIGNS);
    }
    if (Number(leadCountRow?.value ?? 0) === 0) {
      await db.insert(leads).values(DEMO_LEADS);
    }
    if (Number(metricCountRow?.value ?? 0) === 0) {
      await db
        .insert(monthlyMetrics)
        .values(DEMO_MONTHLY_METRICS)
        .onConflictDoNothing();
    }
    if (Number(insightCountRow?.value ?? 0) === 0) {
      await db.insert(aiInsights).values(DEMO_AI_INSIGHTS);
    }
  } catch (error) {
    console.error('Database seed failed:', error);
    throw new Error('Failed to initialize workspace records.', { cause: error });
  }
}

export async function getDashboardBundle() {
  try {
    await ensureInitialSeed();

    const [campaignRows, leadRows, metricRows, insightRows] = await Promise.all([
      db.select().from(campaigns).orderBy(desc(campaigns.revenue)),
      db.select().from(leads).orderBy(desc(leads.createdAt), desc(leads.id)),
      db.select().from(monthlyMetrics).orderBy(monthlyMetrics.monthKey),
      db.select().from(aiInsights).orderBy(desc(aiInsights.createdAt), aiInsights.id),
    ]);

    return {
      campaigns: campaignRows as Campaign[],
      leads: leadRows.map((l) => ({
        ...l,
        status: l.status as LeadStatus,
        createdAt: l.createdAt.toISOString(),
        updatedAt: l.updatedAt.toISOString(),
      })) as Lead[],
      monthlyMetrics: metricRows as MonthlyMetric[],
      aiInsights: insightRows.map((i) => ({
        ...i,
        category: i.category as AiInsight['category'],
        impactLevel: i.impactLevel as AiInsight['impactLevel'],
        sourceMode: i.sourceMode as AiInsight['sourceMode'],
        createdAt: i.createdAt.toISOString(),
      })) as AiInsight[],
    };
  } catch (error) {
    console.error('Failed to load dashboard bundle:', error);
    throw new Error('Failed to load dashboard data from PostgreSQL.', { cause: error });
  }
}

export async function createLeadRecord(data: {
  name: string;
  phone: string;
  email?: string | null;
  source: string;
  campaignName?: string | null;
  treatment: string;
  status: LeadStatus;
  followUpDate: string;
  expectedRevenue: number;
  graftsEstimate?: number | null;
  notes?: string | null;
  assignedTo?: string | null;
}): Promise<Lead> {
  try {
    const [inserted] = await db
      .insert(leads)
      .values({
        name: data.name,
        phone: data.phone,
        email: data.email ?? null,
        source: data.source,
        campaignName: data.campaignName ?? null,
        treatment: data.treatment,
        status: data.status,
        followUpDate: data.followUpDate,
        expectedRevenue: data.expectedRevenue,
        graftsEstimate: data.graftsEstimate ?? 2500,
        notes: data.notes ?? null,
        assignedTo: data.assignedTo ?? null,
      })
      .returning();

    return {
      ...inserted,
      status: inserted.status as LeadStatus,
      createdAt: inserted.createdAt.toISOString(),
      updatedAt: inserted.updatedAt.toISOString(),
    };
  } catch (error) {
    console.error('Failed to create lead:', error);
    throw new Error('Failed to create lead record.', { cause: error });
  }
}

export async function updateLeadRecord(
  id: number,
  data: Partial<{
    name: string;
    phone: string;
    email: string | null;
    source: string;
    campaignName: string | null;
    treatment: string;
    status: LeadStatus;
    followUpDate: string;
    expectedRevenue: number;
    graftsEstimate: number | null;
    notes: string | null;
    assignedTo: string | null;
  }>,
): Promise<Lead | null> {
  try {
    const [updated] = await db
      .update(leads)
      .set({
        ...data,
        updatedAt: new Date(),
      })
      .where(eq(leads.id, id))
      .returning();

    if (!updated) return null;
    return {
      ...updated,
      status: updated.status as LeadStatus,
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
    };
  } catch (error) {
    console.error('Failed to update lead:', error);
    throw new Error('Failed to update lead record.', { cause: error });
  }
}

export async function deleteLeadRecord(id: number): Promise<boolean> {
  try {
    const deleted = await db
      .delete(leads)
      .where(eq(leads.id, id))
      .returning({ id: leads.id });
    return deleted.length > 0;
  } catch (error) {
    console.error('Failed to delete lead:', error);
    throw new Error('Failed to delete lead record.', { cause: error });
  }
}

export async function bulkInsertLeads(
  items: Array<{
    name: string;
    phone: string;
    email?: string | null;
    source: string;
    campaignName?: string | null;
    treatment: string;
    status: LeadStatus;
    followUpDate: string;
    expectedRevenue: number;
    graftsEstimate?: number | null;
    notes?: string | null;
    assignedTo?: string | null;
  }>,
): Promise<Lead[]> {
  try {
    if (items.length === 0) return [];
    const inserted = await db
      .insert(leads)
      .values(
        items.map((item) => ({
          name: item.name,
          phone: item.phone,
          email: item.email ?? null,
          source: item.source,
          campaignName: item.campaignName ?? null,
          treatment: item.treatment,
          status: item.status,
          followUpDate: item.followUpDate,
          expectedRevenue: item.expectedRevenue,
          graftsEstimate: item.graftsEstimate ?? 2500,
          notes: item.notes ?? null,
          assignedTo: item.assignedTo ?? null,
        })),
      )
      .returning();

    return inserted.map((l) => ({
      ...l,
      status: l.status as LeadStatus,
      createdAt: l.createdAt.toISOString(),
      updatedAt: l.updatedAt.toISOString(),
    }));
  } catch (error) {
    console.error('Failed to bulk import leads:', error);
    throw new Error('Failed to import leads into database.', { cause: error });
  }
}

export async function updateCampaignRecord(
  id: number,
  data: Partial<{ status: string; budget: number }>,
): Promise<Campaign | null> {
  try {
    const [updated] = await db
      .update(campaigns)
      .set(data)
      .where(eq(campaigns.id, id))
      .returning();
    return (updated as Campaign | undefined) ?? null;
  } catch (error) {
    console.error('Failed to update campaign:', error);
    throw new Error('Failed to update campaign.', { cause: error });
  }
}

export async function replaceAiInsights(
  items: Omit<AiInsight, 'id' | 'createdAt'>[],
): Promise<AiInsight[]> {
  try {
    await db.delete(aiInsights);
    const inserted = await db.insert(aiInsights).values(items).returning();
    return inserted.map((i) => ({
      ...i,
      category: i.category as AiInsight['category'],
      impactLevel: i.impactLevel as AiInsight['impactLevel'],
      sourceMode: i.sourceMode as AiInsight['sourceMode'],
      createdAt: i.createdAt.toISOString(),
    }));
  } catch (error) {
    console.error('Failed to save AI insights:', error);
    throw new Error('Failed to store AI insights.', { cause: error });
  }
}

export async function listTeamUsers(): Promise<ClinicUser[]> {
  try {
    const rows = await db.select().from(users).orderBy(users.id);
    return rows.map((row) => ({
      id: row.id,
      uid: row.uid,
      email: row.email,
      displayName: row.displayName,
      photoUrl: row.photoUrl,
      role: row.role as UserRole,
      createdAt: row.createdAt.toISOString(),
      lastLoginAt: row.lastLoginAt.toISOString(),
    }));
  } catch (error) {
    console.error('Failed to list team users:', error);
    throw new Error('Failed to load team members.', { cause: error });
  }
}

export async function updateTeamUserRole(
  id: number,
  role: UserRole,
): Promise<ClinicUser | null> {
  try {
    const [updated] = await db
      .update(users)
      .set({ role })
      .where(eq(users.id, id))
      .returning();
    if (!updated) return null;
    return {
      id: updated.id,
      uid: updated.uid,
      email: updated.email,
      displayName: updated.displayName,
      photoUrl: updated.photoUrl,
      role: updated.role as UserRole,
      createdAt: updated.createdAt.toISOString(),
      lastLoginAt: updated.lastLoginAt.toISOString(),
    };
  } catch (error) {
    console.error('Failed to update team user role:', error);
    throw new Error('Failed to update user role.', { cause: error });
  }
}
