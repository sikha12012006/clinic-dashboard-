import {
  boolean,
  doublePrecision,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name').notNull(),
  photoUrl: text('photo_url'),
  role: text('role').notNull().default('coordinator'), // 'admin' | 'manager' | 'coordinator' | 'viewer'
  createdAt: timestamp('created_at').defaultNow().notNull(),
  lastLoginAt: timestamp('last_login_at').defaultNow().notNull(),
});

export const campaigns = pgTable('campaigns', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  platform: text('platform').notNull(), // 'Meta Ads' | 'Google Ads'
  channel: text('channel').notNull(), // 'Facebook' | 'Instagram' | 'Google Search' | 'Google Display' | 'YouTube'
  status: text('status').notNull().default('Active'), // 'Active' | 'Paused' | 'Optimizing'
  budget: doublePrecision('budget').notNull(),
  spend: doublePrecision('spend').notNull(),
  impressions: integer('impressions').notNull(),
  clicks: integer('clicks').notNull(),
  leadsCount: integer('leads_count').notNull(),
  conversions: integer('conversions').notNull(),
  revenue: doublePrecision('revenue').notNull(),
  period: text('period').notNull().default('2026-12'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const leads = pgTable('leads', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  phone: text('phone').notNull(),
  email: text('email'),
  source: text('source').notNull(),
  campaignName: text('campaign_name'),
  treatment: text('treatment').notNull(),
  status: text('status').notNull().default('New'), // 'New' | 'Contacted' | 'Consultation Booked' | 'Converted' | 'Lost'
  followUpDate: text('follow_up_date').notNull(),
  expectedRevenue: doublePrecision('expected_revenue').notNull(),
  graftsEstimate: integer('grafts_estimate').default(2500),
  notes: text('notes'),
  assignedTo: text('assigned_to'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const monthlyMetrics = pgTable('monthly_metrics', {
  id: serial('id').primaryKey(),
  monthKey: text('month_key').notNull().unique(),
  monthLabel: text('month_label').notNull(),
  metaSpend: doublePrecision('meta_spend').notNull(),
  googleSpend: doublePrecision('google_spend').notNull(),
  leadsTotal: integer('leads_total').notNull(),
  consultations: integer('consultations').notNull(),
  procedures: integer('procedures').notNull(),
  revenue: doublePrecision('revenue').notNull(),
  isForecast: boolean('is_forecast').notNull().default(false),
});

export const aiInsights = pgTable('ai_insights', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  category: text('category').notNull(),
  impactLevel: text('impact_level').notNull(),
  summary: text('summary').notNull(),
  recommendation: text('recommendation').notNull(),
  estimatedImpact: text('estimated_impact').notNull(),
  sourceMode: text('source_mode').notNull().default('gemini'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
