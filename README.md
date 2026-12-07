# Hospital e-Prescription

A web app where hospital doctors write prescriptions and print them on the hospital letterhead. It is hosted on **Vercel** and uses a **Google Sheet** as its database: each tab is a table, and the app creates the tabs and column headers on first run.

**Stack:** Next.js 16 (App Router), TypeScript, Tailwind CSS 4, Google Sheets API (service account).

## Features

- **Prescription workspace** (`/prescriptions/new`)
  - Patient lookup by MRN, name or mobile number, plus quick registration.
  - Chief complaints, and history in six tabs: past, drug, family, personal, allergy, and OB/GYN with LMP and EDD.
  - Vitals with an automatic BMI. General signs (anaemia, jaundice, …). Systemic examination findings.
  - Investigations, diagnosis, advice, follow-up date and note, and referral.
  - **Medication:** search by brand or generic name, and add a medicine that is not in the list. Dose, duration and instruction quick-picks (Bangla and English). Swap to another brand of the same generic. Reorder rows.
  - **Templates:** save the current prescription as a template and apply it later.
  - **Quick-picks:** every phrase a doctor uses is saved and ranked first for that doctor next time. Doctors can also pin or delete phrases.
  - **Previous visits** panel: copy medicines from an earlier prescription.
  - Unsaved drafts are kept in the browser and offered for restore. `Ctrl+S` saves.
- **A4 print:** hospital letterhead, doctor block (English and Bangla), patient strip, allergy banner, a two-column clinical/Rx body, and a signature line.
- **Prescriptions list:** search, date range, and my patients vs all doctors.
- **Patients:** registry with automatic MRNs, and a per-patient visit timeline (EMR) with follow-up prescriptions.
- **Dashboard:** today's counts, follow-ups that are due or overdue, and recent prescriptions.
- **Medicines:** formulary with add, edit and deactivate, plus bulk import from Excel or CSV (admin).
- **Settings:** doctor profile (printed on the Rx), password, templates, quick-picks, hospital letterhead (admin), and users (admin).

## Setup

1. Create a Google Sheet. Share it as **Editor** with the service account email.
2. In Vercel (or in `.env.local` for local development), set the variables listed in `.env.example`:
   `GOOGLE_SHEET_ID`, `GOOGLE_SERVICE_ACCOUNT_EMAIL`, `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY`, `SESSION_SECRET` and `ADMIN_SETUP_CODE`.
3. Deploy, or run `npm install` and then `npm run dev`.
4. **First sign-in:** user ID `admin`, with the **setup code** as the password. You are then asked to choose your own password. The setup code stops working once the admin password is set.
5. Fill in **Settings → Hospital letterhead**, then create doctor accounts under **Settings → Users**. Each doctor chooses their own password at first sign-in.

## Medicines

The seed adds a small starter formulary. Load the pharmacy's full list from **Medicines → Bulk import** by pasting rows in this format:

```
form, brand, strength, generic, company
Tab., Napa, 500 mg, Paracetamol, Beximco Pharmaceuticals
```

## Data and backups

All data lives in the Google Sheet, in the tabs Hospital, Users, Patients, Medicines, Prescriptions, Templates, Favourites and Counters. Google keeps version history (File → Version history). To take a snapshot, use File → Make a copy. Don't rename tabs or column headers; extra columns you add are ignored by the app.

## Configuration

| Variable | Purpose |
| --- | --- |
| `GOOGLE_SHEET_ID` | ID from the sheet URL |
| `GOOGLE_SERVICE_ACCOUNT_EMAIL` / `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY` | Service account credentials |
| `SESSION_SECRET` | Signs login sessions. Use 32 or more random characters. |
| `ADMIN_SETUP_CODE` | One-time code for the first admin sign-in |
| `NEXT_PUBLIC_APP_TIMEZONE` | Optional. Defaults to `Asia/Dhaka`. |

## Project layout

```
src/proxy.ts          auth gate (Next 16 “proxy”, formerly middleware)
src/app/(app)/        signed-in pages: dashboard, prescriptions, patients, medicines, settings
src/app/actions/      server actions (auth, patients, prescriptions, admin)
src/app/api/          typeahead endpoints (medicines, patients, visit history)
src/components/rx/    prescription workspace, medicine panel, print sheet
src/lib/sheets.ts     Google Sheets table client
src/lib/store.ts      tables, first-run setup, MRN / Rx numbering
```
