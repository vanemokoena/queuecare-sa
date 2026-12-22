# QueueCare SA

Appointment booking and live queue management for South African clinics.
Next.js + React + TypeScript + Tailwind, PostgreSQL on **Neon**, deployed on Vercel.

## What's inside

| Area | Where |
|---|---|
| Patient portal: book, reschedule, cancel, check in, live position | `/portal` |
| Staff console: live monitor, walk-ins, counter, appointments, history | `/staff` |
| Daily volume reports with CSV export and print | `/staff/reports` |
| Multiple clinics, services, team | `/staff/clinics`, `/staff/settings` |
| Waiting-room TV screen (numbers only, chime and voice) | `/display/<clinic-slug>` |
| Ticket tracking link sent by SMS | `/track/<token>` |

## Run it locally

```bash
npm install
cp .env.example .env.local     # fill in DATABASE_URL and AUTH_SECRET
npm run db:seed                # creates tables + demo data, prints the demo password
npm run dev
```

Use `npm run db:setup` instead of `db:seed` for an empty database (production).

Demo accounts: `owner@demo.co.za`, `staff@demo.co.za`, `patient@demo.co.za`.
**Never seed your production database**; register your practice at `/register?type=practice`.

## Deploy

1. Create a Neon project and copy the **pooled** connection string.
2. Run `npm run db:setup` once with that `DATABASE_URL` (or paste `db/schema.sql` into Neon's SQL editor).
3. Push to GitHub, import the repo in Vercel.
4. In Vercel > Settings > Environment Variables add `DATABASE_URL`, `AUTH_SECRET`, `CRON_SECRET`, `APP_URL` and the SMS variables, then redeploy.

## SMS

`SMS_PROVIDER=log` (default) only records messages (see the SMS log). For real texts set
`clickatell`, `bulksms` or `twilio` with the matching keys from `.env.example`.

Reminders run from `/api/cron/reminders` once a day at 16:00 SAST (`vercel.json`): it reminds
today's remaining and tomorrow's patients, marks no-shows and clears old tickets.

## Live updates

Screens refresh every 3–5 seconds and pause in hidden tabs. While a TV screen is open the
Neon database stays awake, which counts against compute hours on Neon's plan.

## Tests

With a **seeded test database** and the app running:

```bash
SEED_PASSWORD=<printed password> CRON_SECRET=<same as app> npm run test:e2e
```

The same-day check-in test is skipped outside clinic hours.

## Before real patients (POPIA)

- Have the privacy notice (`app/privacy/page.tsx`) reviewed and add your Information Officer.
- Register the Information Officer with the Information Regulator.
- Check operator agreements with Neon, Vercel and your SMS provider, including where data is hosted.
- Decide how long to keep appointment and message history.
- There is no email verification or "forgot password" flow yet.

No medical records or diagnoses are stored, by design.
