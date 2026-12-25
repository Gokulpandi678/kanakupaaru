-- Run this in Supabase SQL Editor to set up your database

-- Enable RLS helper
create extension if not exists "uuid-ossp";

-- ── Accounts ──────────────────────────────────────────────────────────────────
create table accounts (
  id bigint primary key generated always as identity,
  user_id uuid references auth.users(id) on delete cascade not null,
  name text not null check (char_length(name) between 1 and 60),
  type text not null check (type in ('bank','cash','wallet','card')),
  opening_balance bigint not null default 0,
  opening_date date not null,
  archived boolean not null default false,
  created_at timestamptz not null default now()
);
alter table accounts enable row level security;
create policy "users own accounts" on accounts for all using (auth.uid() = user_id);

-- ── Categories ────────────────────────────────────────────────────────────────
create table categories (
  id bigint primary key generated always as identity,
  user_id uuid references auth.users(id) on delete cascade not null,
  name text not null check (char_length(name) between 1 and 60),
  kind text not null check (kind in ('income','expense')),
  parent_id bigint references categories(id),
  archived boolean not null default false,
  created_at timestamptz not null default now()
);
alter table categories enable row level security;
create policy "users own categories" on categories for all using (auth.uid() = user_id);

-- ── People ────────────────────────────────────────────────────────────────────
create table people (
  id bigint primary key generated always as identity,
  user_id uuid references auth.users(id) on delete cascade not null,
  name text not null check (char_length(name) between 1 and 60),
  phone text,
  archived boolean not null default false,
  created_at timestamptz not null default now()
);
alter table people enable row level security;
create policy "users own people" on people for all using (auth.uid() = user_id);

-- ── Transactions ──────────────────────────────────────────────────────────────
create table transactions (
  id bigint primary key generated always as identity,
  user_id uuid references auth.users(id) on delete cascade not null,
  date date not null,
  account_id bigint references accounts(id),
  paid_by_person_id bigint references people(id),
  total_amount bigint not null check (total_amount >= 0),
  bill_amount bigint check (bill_amount is null or bill_amount >= 0),
  direction text not null check (direction in ('outflow','inflow')),
  note text not null default '',
  split_mode text not null default 'none' check (split_mode in ('none','equal','exact','percent','itemwise')),
  created_at timestamptz not null default now()
);
create index txn_date on transactions(user_id, date desc);
create index txn_account on transactions(account_id);
alter table transactions enable row level security;
create policy "users own transactions" on transactions for all using (auth.uid() = user_id);

-- ── Allocations ───────────────────────────────────────────────────────────────
create table allocations (
  id bigint primary key generated always as identity,
  user_id uuid references auth.users(id) on delete cascade not null,
  transaction_id bigint not null references transactions(id) on delete cascade,
  type text not null check (type in ('myShare','receivable','payable')),
  person_id bigint references people(id),
  category_id bigint references categories(id),
  amount bigint not null check (amount > 0)
);
create index alloc_txn on allocations(transaction_id);
create index alloc_person on allocations(person_id);
alter table allocations enable row level security;
create policy "users own allocations" on allocations for all using (auth.uid() = user_id);

-- ── Settlements ───────────────────────────────────────────────────────────────
create table settlements (
  id bigint primary key generated always as identity,
  user_id uuid references auth.users(id) on delete cascade not null,
  date date not null,
  person_id bigint not null references people(id),
  account_id bigint references accounts(id),
  amount bigint not null check (amount > 0),
  direction text not null check (direction in ('received','paid')),
  kind text not null default 'cash' check (kind in ('cash','writeOff')),
  write_off_category_id bigint references categories(id),
  note text not null default '',
  created_at timestamptz not null default now()
);
create index settlement_person on settlements(person_id);
alter table settlements enable row level security;
create policy "users own settlements" on settlements for all using (auth.uid() = user_id);

-- ── Settlement Links ──────────────────────────────────────────────────────────
create table settlement_links (
  settlement_id bigint not null references settlements(id) on delete cascade,
  allocation_id bigint not null references allocations(id) on delete restrict,
  amount_applied bigint not null check (amount_applied > 0),
  primary key (settlement_id, allocation_id)
);
alter table settlement_links enable row level security;
create policy "users own settlement_links" on settlement_links for all
  using (exists (select 1 from settlements s where s.id = settlement_id and s.user_id = auth.uid()));

-- ── Transfers ─────────────────────────────────────────────────────────────────
create table transfers (
  id bigint primary key generated always as identity,
  user_id uuid references auth.users(id) on delete cascade not null,
  date date not null,
  from_account_id bigint not null references accounts(id),
  to_account_id bigint not null references accounts(id),
  amount bigint not null check (amount > 0),
  note text not null default '',
  created_at timestamptz not null default now(),
  check (from_account_id <> to_account_id)
);
create index transfer_date on transfers(user_id, date desc);
alter table transfers enable row level security;
create policy "users own transfers" on transfers for all using (auth.uid() = user_id);

-- ── Budgets ───────────────────────────────────────────────────────────────────
create table budgets (
  id bigint primary key generated always as identity,
  user_id uuid references auth.users(id) on delete cascade not null,
  category_id bigint not null references categories(id) on delete cascade,
  effective_month text not null,
  monthly_limit bigint not null check (monthly_limit >= 0),
  include_subcategories boolean not null default true,
  unique (user_id, category_id, effective_month)
);
alter table budgets enable row level security;
create policy "users own budgets" on budgets for all using (auth.uid() = user_id);

-- ── Recurring Rules ───────────────────────────────────────────────────────────
create table recurring_rules (
  id bigint primary key generated always as identity,
  user_id uuid references auth.users(id) on delete cascade not null,
  name text not null check (char_length(name) between 1 and 60),
  kind text not null check (kind in ('transaction','transfer')),
  unit text not null check (unit in ('day','week','month','year')),
  interval integer not null default 1 check (interval >= 1),
  start_date date not null,
  end_date date,
  account_id bigint not null references accounts(id),
  to_account_id bigint references accounts(id),
  direction text check (direction in ('outflow','inflow')),
  amount bigint not null check (amount > 0),
  split_mode text not null default 'none',
  note text not null default '',
  auto_confirm boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table recurring_rules enable row level security;
create policy "users own recurring_rules" on recurring_rules for all using (auth.uid() = user_id);

-- ── User Settings ─────────────────────────────────────────────────────────────
create table user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  theme text not null default 'aurora',
  reminder_enabled boolean not null default true,
  reminder_threshold_days integer not null default 7,
  reminder_hour integer not null default 19,
  upi_id text,
  updated_at timestamptz not null default now()
);
alter table user_settings enable row level security;
create policy "users own settings" on user_settings for all using (auth.uid() = user_id);

-- Auto-create settings row on user signup
create or replace function handle_new_user()
returns trigger language plpgsql security definer as $$
begin
  insert into user_settings (user_id) values (new.id);
  return new;
end;
$$;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure handle_new_user();
