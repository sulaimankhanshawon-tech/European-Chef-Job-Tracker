# European Chef Job Tracker

A private, personal job-search and application dashboard for international chef opportunities in Europe.

## Current scope

- Target countries: Ireland, Croatia, Poland, Slovenia, Austria, Switzerland, Liechtenstein, Malta, Romania, Hungary, Germany.
- Target roles: Junior Sous Chef, Chef de Partie, Appetizer Chef, and Sous Chef roles at small restaurants; genuine equivalent station titles only when duties match.
- Hard eligibility gate: the employer must explicitly accept international/non-EU applicants and provide verifiable work-permit sponsorship/support. Jobs requiring an existing EU/EEA/local work permit are excluded.
- Work-permit cost coverage is tracked separately as fully covered, partially covered, not stated, or not covered. Channel A direct-employer vacancies require employer eligibility and support evidence. Channel B requires a legitimate agency with an official site and real recruitment activity; the employer's sponsorship is verified separately for each vacancy.
- Applications are only marked submitted after a real submission confirmation.

## Architecture

- Web app: Next.js 16 / React 19
- Database and authentication: Supabase project `wmevydlnxosbjmndalsw` in EU West (Ireland)
- Hosting: Vercel, connected to the GitHub `main` branch
- Scheduled search/report: ChatGPT automation at 08:00 Asia/Riyadh; this currently sends a report and does not automatically write rows into this database.

## Database

The initial schema is live in Supabase and documented in [database-schema.sql](./docs/database-schema.sql).

Tables:
- `profiles` — personal search preferences
- `jobs` — verified vacancy records and sponsorship evidence
- `applications` — application status and submission confirmations
- `documents` — CV/cover-letter/document metadata
- `interviews` — interview schedule and preparation
- `search_runs` — daily/manual search run summaries
- `application_events` — application timeline

Every public table has Row Level Security enabled. Rows are scoped to the authenticated owner. Anonymous API access is revoked.

## Safety and data integrity

- Never fabricate CV facts, work authorization, sponsorship claims, or application confirmations.
- Do not bypass CAPTCHAs, identity checks, login controls, or employer terms.
- Stop and request user input when a form requires missing personal data, consent, documents, or a manual verification step.
- Keep Supabase secret/service-role keys server-side. Only a publishable key may be used in browser code.
- Do not upload passport or other sensitive identity documents until the user explicitly asks and secure storage policies are implemented.

## Local development

Install dependencies with `npm install`, then run `npm run dev`. Configure the variables listed in `.env.example`. Never commit real API keys or secrets.
