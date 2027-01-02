# Kanakupaaru

A personal money tracker for expenses, income, budgets, split bills, shared groups and reminders. The name comes from *kanakku paaru*, "check the accounts". Amounts are in Indian rupees (₹).

You enter what you spend. It does not connect to your bank.

## Features

### Adding entries

- Four entry types: **Expense**, **Income**, **Transfer** between your accounts, and **Give / Take** for lending and borrowing. A fifth, **Gain / Loss**, appears once you have an investment account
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
- What you get and owe across your groups, with payments waiting for you to confirm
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
- Filter by month, account and type, including gains and losses
- Edit, repeat or delete entries

### Split bills and people

- Split an expense **equally** or **unequally**; blank shares divide what is left
- Only your own share counts as your spending
- A running balance for each person: who owes you and whom you owe
- **Settle up** with the full amount filled in, or record a part payment
- **I gave** and **I got** for loans, with an optional reminder date
- History for each person, with an optional phone number
- Archive a person once their balance is zero

### Groups

Share expenses with friends who have their own accounts. **Split bills and people** above is your private record; a group is seen by everyone in it.

**Members and invites**

- Make a group with an icon, and add friends by name, so you can split before they join
- The owner sends an invite link by share sheet, WhatsApp or copy. It works for 7 days, and making a new one cancels the old one
- A friend opens the link, signs in or signs up, and picks their name
- The owner can rename the group and any member, unlink someone who took the wrong name, and remove members. Members can rename themselves
- Anyone can leave once their balance is zero. Their past entries and account balances stay as they were
- Up to 50 people in a group

**Expenses and settling up**

- A group has three tabs: **Expenses**, **Balances** and **Members**
- Anyone can add an expense, split equally (leave people out with a tap) or by exact amounts
- An expense can be changed or deleted by whoever added it, whoever paid it, or the group owner. It locks once someone in it has left
- **Balances** shows who pays whom and where everyone stands
- The payer taps **I paid** and the receiver confirms. The receiver can also tap **I got it**, which counts at once, and can undo it
- Open screens pick up friends' changes in about 15 seconds. There are no push notifications, and the app does not move money

**Your own accounts**

- Choose the account you paid from or received into, or **Don't track**. Nobody else can see the choice
- Account balances, Activity, budgets and reports then include your group entries. Only your share counts as spending, so don't also add them as personal entries
- Money you send leaves your account when you record it. Money coming to you arrives once you confirm it

### Menu order

- Arrange the menu in **Settings → Menu order**, with a reset to the default
- On phones the first three sit in the bottom bar and the rest are under **More**
- Saved in the browser, so each device can differ

### Accounts

- Bank, cash, wallet, card and investment (demat) accounts with opening balances
- For investment accounts, type the current balance and the difference is saved as a gain or loss, which counts as neither income nor spending
- Investment returns by month, financial year and all time show in Reports and Portfolio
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

### Portfolio and broker connection

- Connect a supported broker account by signing in on the broker's own page, or by pasting an access token. A connection lasts up to 24 hours
- Holdings with value, gain or loss and share of the total, today's positions and available cash
- Past trades with charges and taxes, saved to your account
- Read only: the app never places orders

### Reports and export

- Month-by-month view of income, spending and savings
- Plain-language highlights of what changed
- Spending by category, a 6-month trend and the biggest expenses
- **PDF report** for 1, 3, 6 or 12 months or all time, including category details, monthly figures, income sources, spending by account and weekday, biggest and repeating expenses, investment gains and losses, and account and people balances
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
- Row level security: your accounts, categories, budgets and personal entries are readable and changeable only by you
- Group data is readable by its members, and changed only through database functions that check who is asking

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

   Then run [`supabase/groups.sql`](supabase/groups.sql) for the Groups feature. It is also safe to run again, and should be after updates. Without it the rest of the app works and the Groups page asks you to run it.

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
    join/         Accepting a group invite
  components/
    landing/      Landing page
    money/        App components
    ui/           Base UI primitives
  lib/            Money logic, reminders, reports, preferences, Supabase clients
  proxy.ts        Sends signed-out visitors to sign in, and remembers invite links
supabase/
  schema.sql      Database tables and security policies
  groups.sql      Shared groups: tables, policies and functions
  groups-revert.sql  Removes the groups database objects
```

## Removing the Groups feature

Run [`supabase/groups-revert.sql`](supabase/groups-revert.sql). It **permanently deletes** all groups, invites, shared expenses and payments. Your own accounts and entries are kept, and account balances no longer include group entries. The app code has to be removed separately.
