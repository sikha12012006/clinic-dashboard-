export type UserRole = 'admin' | 'manager' | 'coordinator' | 'viewer';

export type LeadStatus =
  | 'New'
  | 'Contacted'
  | 'Consultation Booked'
  | 'Converted'
  | 'Lost';

export type TreatmentType =
  | 'FUE Hair Transplant'
  | 'DHI Implantation'
  | 'FUT Strip Surgery'
  | 'PRP Hair Restoration'
  | 'Beard & Eyebrow Transplant'
  | 'Scalp Micropigmentation';

export interface ClinicUser {
  id: number;
  uid: string;
  email: string;
  displayName: string;
  photoUrl: string | null;
  role: UserRole;
  createdAt?: string;
  lastLoginAt?: string;
}

export interface Campaign {
  id: number;
  name: string;
  platform: 'Meta Ads' | 'Google Ads';
  channel: 'Facebook' | 'Instagram' | 'Google Search' | 'Google Display' | 'YouTube';
  status: 'Active' | 'Paused' | 'Optimizing';
  budget: number;
  spend: number;
  impressions: number;
  clicks: number;
  leadsCount: number;
  conversions: number;
  revenue: number;
  period: string;
}

export interface Lead {
  id: number;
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
  createdAt?: string;
  updatedAt?: string;
}

export interface MonthlyMetric {
  id: number;
  monthKey: string;
  monthLabel: string;
  metaSpend: number;
  googleSpend: number;
  leadsTotal: number;
  consultations: number;
  procedures: number;
  revenue: number;
  isForecast: boolean;
}

export interface AiInsight {
  id: number;
  title: string;
  category:
    | 'Underperforming Campaign'
    | 'Cost Reduction'
    | 'Conversion Trend'
    | 'Budget Allocation'
    | 'Marketing Action';
  impactLevel: 'High' | 'Medium' | 'Low';
  summary: string;
  recommendation: string;
  estimatedImpact: string;
  sourceMode: 'gemini' | 'demo';
  createdAt?: string;
}

export type ActiveTab =
  | 'overview'
  | 'marketing'
  | 'leads'
  | 'revenue'
  | 'insights'
  | 'integrations'
  | 'team';
