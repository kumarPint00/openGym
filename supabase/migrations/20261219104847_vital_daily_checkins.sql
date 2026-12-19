create table public.vital_daily_checkins (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  sleep_minutes integer check (sleep_minutes between 0 and 1440),
  energy smallint check (energy between 1 and 5),
  mood smallint check (mood between 1 and 5),
  note text not null default '' check (char_length(note) <= 1000),
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);
alter table public.vital_daily_checkins enable row level security;
revoke all on public.vital_daily_checkins from public, anon, authenticated;
grant select, insert, update, delete on public.vital_daily_checkins to authenticated;
create policy vital_checkin_read on public.vital_daily_checkins for select to authenticated using ((select auth.uid()) = user_id);
create policy vital_checkin_insert on public.vital_daily_checkins for insert to authenticated with check ((select auth.uid()) = user_id);
create policy vital_checkin_update on public.vital_daily_checkins for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy vital_checkin_delete on public.vital_daily_checkins for delete to authenticated using ((select auth.uid()) = user_id);
