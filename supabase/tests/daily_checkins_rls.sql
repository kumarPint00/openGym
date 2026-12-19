begin;
insert into auth.users(id) values ('00000000-0000-4000-8000-000000000001'), ('00000000-0000-4000-8000-000000000002');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
insert into public.vital_daily_checkins(user_id,day,sleep_minutes,energy,mood) values ('00000000-0000-4000-8000-000000000001','2026-01-01',420,3,4);
do $$ begin
  if (select count(*) from public.vital_daily_checkins) <> 1 then raise exception 'own row not visible'; end if;
  begin
    update public.vital_daily_checkins set user_id='00000000-0000-4000-8000-000000000002' where day='2026-01-01';
    raise exception 'ownership reassignment allowed';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.vital_daily_checkins(user_id,day,energy) values ('00000000-0000-4000-8000-000000000001','2026-01-02',6);
    raise exception 'invalid energy allowed';
  exception when check_violation then null; end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$ declare n int; begin
  if exists(select 1 from public.vital_daily_checkins) then raise exception 'other user row visible'; end if;
  update public.vital_daily_checkins set mood=1 where day='2026-01-01';
  get diagnostics n=row_count; if n<>0 then raise exception 'cross-user update allowed'; end if;
  begin
    insert into public.vital_daily_checkins(user_id,day,energy) values ('00000000-0000-4000-8000-000000000001','2026-01-02',3);
    raise exception 'cross-user insert allowed';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin if has_table_privilege('anon','public.vital_daily_checkins','SELECT') then raise exception 'anon SELECT granted'; end if; end $$;
rollback;
