# Kanakupaaru

A personal money tracker for expenses, income, budgets, split bills and reminders. The name comes from *kanakku paaru*, "check the accounts". Amounts are in Indian rupees (₹).

You enter what you spend. It does not connect to your bank.

## Features

### Adding entries

- Four entry types: **Expense**, **Income**, **Transfer** between your accounts, and **Give / Take** for lending and borrowing
- Press **N** anywhere on a signed-in screen to add an entry
- Your last-used account is preselected, and your most-used categories come first
- Pick today, yesterday or any past date, and add an optional note
- Create a new category or person without leaving the form
- **Save & add another** for entering several at once
- **Undo** straight after saving
- Repeat a past entry instead of typing it again

### Home

- Total balance, income, spent, money to collect and money to pay
- Income and spending compared with last month
- A "Needs your attention" list of current alerts
- Cards you can show, hide and reorder:
  - This month at a glance: average per day, biggest expense, saved or overspent, top category, entry count, no-spend days
  - Daily spending for the last 30 days
  - Income and spending for the last 6 months
  - Recent activity
  - Where your money went, by category
  - Monthly budget, with what you can safely spend each day
  - Account balances
  - People balances

### Activity

- Every entry in one list, newest first
- Search by note, category, person or amount
- Filter by month, account and type
- Edit, repeat or delete entries

### Split bills and people

- Split an expense **equally** or **unequally**; blank shares divide what is left
- Only your own share counts as your spending
- A running balance for each person: who owes you and whom you owe
- **Settle up** with the full amount filled in, or record a part payment
- **I gave** and **I got** for loans, with an optional reminder date
- History for each person, with an optional phone number
- Archive a person once their balance is zero

### Accounts

- Bank, cash, wallet and card accounts with opening balances
- Balances update from expenses, income, transfers and settlements
- Move money between accounts without it counting as spending
- Archive accounts while keeping their past entries

### Categories

- Separate expense and income categories
- An emoji for each, guessed from the name and changeable (synced to your account)
- One-tap starter categories
- This month's spending shown on each expense category

### Budgets and reminders

- A monthly budget, synced to your account
- Spending limits by week, month or custom dates, for one category or all spending
- Alerts at 50, 80, 90 or 100 percent, and again when the limit is crossed
- Payment reminders for money to pay or collect, once, weekly or monthly
- Payments show as due soon from 3 days before
- Record the payment from the reminder, or just mark it done
- A notification badge, in-app alerts and optional device notifications. Alerts are checked while the app is open; nothing is pushed when it is closed

### Reports and export

- Month-by-month view of income, spending and savings
- Plain-language highlights of what changed
- Spending by category, a 6-month trend and the biggest expenses
- **PDF report** for 1, 3, 6 or 12 months or all time, including category details, monthly figures, income sources, spending by account and weekday, biggest and repeating expenses, and account and people balances
- **CSV export** of every entry

### Look and feel

- Five styles: **Modern**, **Professional**, **Legacy**, **Vintage** and **Minimal**
- Light, dark or system theme
- Six accent colours for the Modern style
- Hide amounts for privacy (PDF and CSV exports still show real figures)
- Works on phone and desktop, and can be installed to the home screen

### Accounts and security

- Sign in with email and password, or Google
- Reset a forgotten password by email
- Row level security: each user can read and change only their own data

### Landing page

The page at `/` for signed-out visitors (signed-in users go straight to Home), in the Minimal style, with an interactive dashboard replica on sample data, three calculators (safe to spend, split a bill, cost of small habits), a preview of the five styles and an FAQ.

## Tech stack

- [Next.js](https://nextjs.org) 16 (App Router) and React 19
- TypeScript and Tailwind CSS 4
- [Supabase](https://supabase.com) for authentication and the Postgres database
- TanStack Query, Zustand, Base UI and Lucide icons
- pdfmake for PDF reports

## Getting started

You need Node.js 20.9 or later and a Supabase project.

1. Install dependencies:

   ```bash
   npm install
   ```

2. In the Supabase SQL Editor, run [`supabase/schema.sql`](supabase/schema.sql). It is safe to run again and leaves existing data alone. Run it again after updating the app, so new columns are added.

3. Copy `.env.local.example` to `.env.local` and fill in your project's values:

   ```
   NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
   ```

4. For Google sign-in, enable the Google provider in Supabase Authentication and add `<your-site-url>/auth/callback` to the allowed redirect URLs.

   For password reset emails, also allow `<your-site-url>/auth/callback?next=/reset-password`. The link must be opened in the browser that asked for it.

5. Start the app:

   ```bash
   npm run dev
   ```

   Then open <http://localhost:3000>.

| Command         | What it does                  |
| --------------- | ----------------------------- |
| `npm run dev`   | Start the development server  |
| `npm run build` | Build for production          |
| `npm run start` | Serve the production build    |
| `npm run lint`  | Run ESLint                    |

## Project layout

```
src/
  app/            Pages and routes
    (app)/        Signed-in screens
  components/
    landing/      Landing page
    money/        App components
    ui/           Base UI primitives
  lib/            Money logic, reminders, reports, preferences, Supabase clients
  proxy.ts        Sends signed-out visitors to the login page
supabase/
  schema.sql      Database tables and security policies
```
