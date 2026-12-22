-- FridgeIQ: Abos über Stripe (einmal im Supabase SQL Editor ausführen, darf wiederholt werden)
-- Eine Zeile pro Konto. Jeder darf nur die eigene Zeile LESEN, schreiben kann nur der Server
-- (api/abo.ts mit dem geheimen Supabase-Schlüssel), nachdem er bei Stripe nachgefragt hat.
create table if not exists public.subscriptions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  customer_id text not null unique,
  subscription_id text,
  plan text check (plan in ('basis', 'premium')),
  period text check (period in ('monat', 'jahr')),
  status text,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  updated_at timestamptz not null default now()
);

alter table public.subscriptions enable row level security;

drop policy if exists "eigenes Abo lesen" on public.subscriptions;
create policy "eigenes Abo lesen" on public.subscriptions
  for select to authenticated using (user_id = (select auth.uid()));

revoke all on public.subscriptions from anon, authenticated;
grant select on public.subscriptions to authenticated;
grant all on public.subscriptions to service_role;
