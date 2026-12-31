-- Additive, deliberately separate from training sync and wellness journal.
create table public.vital_assistant_snapshots (
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  device_id uuid not null,
  payload jsonb not null check (jsonb_typeof(payload) = 'object' and (payload->>'version') is not distinct from '1' and octet_length(payload::text) <= 1500000),
  updated_at timestamptz not null default now(),
  primary key (user_id, device_id)
);
create table public.vital_assistant_keys (
  token_hash text primary key check (token_hash ~ '^[0-9a-f]{64}$'),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  device_id uuid not null,
  expires_at timestamptz not null check (expires_at <= now() + interval '31 days'),
  foreign key (user_id, device_id) references public.vital_assistant_snapshots(user_id,device_id) on delete cascade
);
create index vital_assistant_keys_owner on public.vital_assistant_keys(user_id,device_id);
alter table public.vital_assistant_snapshots enable row level security;
alter table public.vital_assistant_keys enable row level security;
revoke all on public.vital_assistant_snapshots, public.vital_assistant_keys from public, anon, authenticated;
grant select, insert, update, delete on public.vital_assistant_snapshots to authenticated;
grant select, insert, delete on public.vital_assistant_keys to authenticated;
grant select on public.vital_assistant_snapshots, public.vital_assistant_keys to service_role;
create policy snapshots_read on public.vital_assistant_snapshots for select to authenticated using ((select auth.uid())=user_id);
create policy snapshots_insert on public.vital_assistant_snapshots for insert to authenticated with check ((select auth.uid())=user_id);
create policy snapshots_update on public.vital_assistant_snapshots for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
create policy snapshots_delete on public.vital_assistant_snapshots for delete to authenticated using ((select auth.uid())=user_id);
create policy keys_read on public.vital_assistant_keys for select to authenticated using ((select auth.uid())=user_id);
create policy keys_insert on public.vital_assistant_keys for insert to authenticated with check ((select auth.uid())=user_id);
create policy keys_delete on public.vital_assistant_keys for delete to authenticated using ((select auth.uid())=user_id);
