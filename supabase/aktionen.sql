-- FridgeIQ: Aktionen und Rabatte (z. B. Billa -5 % auf Milch)
-- Einmal im Supabase-Dashboard unter „SQL Editor“ einfügen und auf „Run“ klicken
-- (nach wg-setup.sql). Kann gefahrlos mehrmals ausgeführt werden.
--
-- Die Aktionen trägst du selbst im Dashboard ein: „Table Editor“ -> deals -> Insert row.
-- Angemeldete Nutzer dürfen sie nur lesen, nicht ändern (Row Level Security).
-- Beispiel: store = Billa, product = Vollmilch, keyword = milch, discount_percent = 5,
--           valid_until = 2026-12-26

create table if not exists public.deals (
  id uuid primary key default gen_random_uuid(),
  store text not null check (char_length(store) between 1 and 40),
  product text not null check (char_length(product) between 1 and 80),
  -- Suchwort für den Abgleich mit der Einkaufsliste, klein geschrieben (z. B. milch)
  keyword text not null check (char_length(keyword) between 2 and 40),
  discount_percent int check (discount_percent between 1 and 100),
  -- Angebotspreis als Text, z. B. „1,29 €“ (optional)
  price_text text check (char_length(price_text) <= 30),
  valid_from date not null default current_date,
  valid_until date not null,
  created_at timestamptz not null default now()
);

create index if not exists deals_valid_until_idx on public.deals (valid_until);

alter table public.deals enable row level security;

drop policy if exists "Aktionen lesen" on public.deals;
create policy "Aktionen lesen" on public.deals for select to authenticated using (true);

-- Nur lesen für angemeldete Nutzer, nie für „anon“. Schreiben geht nur im Dashboard.
revoke all on public.deals from anon, authenticated;
grant select on public.deals to authenticated;
