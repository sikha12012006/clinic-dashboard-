# HairGrowth Analytics AI

An AI-powered marketing analytics, patient CRM, revenue forecasting, and Google Sheets sync platform built for hair transplant clinics.

## Core Modules

1. **Executive Overview**: Tracks Total Ad Spend, Total Leads Generated, Cost Per Lead (CPL), Conversion Rate, Total Revenue, and Return on Ad Spend (ROAS) with period-over-period comparisons and trajectory charts.
2. **Marketing Analytics**: Compares Meta Ads (Facebook & Instagram) against Google Ads (Search, Display, YouTube) with impressions, clicks, CTR, CPC, CPA, campaign-wise lead generation, and status management.
3. **Lead Management CRM**: Manages patient inquiries across `New`, `Contacted`, `Consultation Booked`, `Converted`, and `Lost` stages with search, filtering, inline status updates, and expected revenue tracking.
4. **Revenue & Forecasting**: Tracks monthly and weekly revenue comparisons, converted lead revenue, treatment-wise attribution (FUE, DHI, FUT, PRP, Beard/Eyebrow, SMP), and 90-day projections.
5. **AI Insights**: Uses Google Gemini (`@google/genai`, `gemini-4-hydrogen`) on the server to identify underperforming campaigns, lower CPL, forecast conversion trends, and optimize budget allocation—with clearly labelled demo insights when no API key is configured.
6. **CSV & Google Sheets Integration**: RFC-4180 CSV import/export plus live Google Sheets API v4 spreadsheet creation, tab inspection, import, and confirmed sync.
7. **Authentication & Role-Based Access**: Firebase Google Sign-In verified server-side via `firebase-admin` with `admin`, `manager`, `coordinator`, and `viewer` permissions stored in PostgreSQL.

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables in `.env` (see `.env.example`):
   - `GEMINI_API_KEY`: Server-side Gemini API key (optional; demo insights display if omitted).
   - `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME`, `SQL_ADMIN_USER`, `SQL_ADMIN_PASSWORD`: Cloud SQL PostgreSQL connection parameters.
   - `ADMIN_EMAIL` (optional): Email automatically granted `admin` role on first sign-in.
3. Push the Drizzle PostgreSQL schema:
   ```bash
   npx drizzle-kit push --config=src/db/drizzle.config.ts --force
   ```
4. Start the development server on port `3000`:
   ```bash
   npm run dev
   ```
5. Build for production:
   ```bash
   npm run build
   npm start
   ```
