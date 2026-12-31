-- Rollback-only synthetic owners, run on a test database as postgres.
begin;
insert into auth.users(id,aud,role,email) values ('8c000000-0000-4000-8000-000000000001','authenticated','authenticated','vital-test-a@example.invalid'),('8c000000-0000-4000-8000-000000000002','authenticated','authenticated','vital-test-b@example.invalid');
set local role authenticated;
select set_config('request.jwt.claim.sub','8c000000-0000-4000-8000-000000000001',true);
insert into public.vital_assistant_snapshots(device_id,payload) values ('8d000000-0000-4000-8000-000000000001','{"version":1}');
insert into public.vital_assistant_keys(token_hash,device_id,expires_at) values (repeat('a',64),'8d000000-0000-4000-8000-000000000001',now()+interval '1 day');
do $$ begin if (select count(*) from public.vital_assistant_snapshots)<>1 or (select count(*) from public.vital_assistant_keys)<>1 then raise exception 'owner read failed'; end if; end $$;
select set_config('request.jwt.claim.sub','8c000000-0000-4000-8000-000000000002',true);
do $$ begin if exists(select 1 from public.vital_assistant_snapshots) or exists(select 1 from public.vital_assistant_keys) then raise exception 'cross owner read failed'; end if;
begin insert into public.vital_assistant_snapshots(user_id,device_id,payload) values ('8c000000-0000-4000-8000-000000000001','8d000000-0000-4000-8000-000000000002','{"version":1}'); raise exception 'cross owner insert allowed'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','8c000000-0000-4000-8000-000000000001',true);
delete from public.vital_assistant_snapshots where device_id='8d000000-0000-4000-8000-000000000001';
do $$ begin if exists(select 1 from public.vital_assistant_keys) then raise exception 'cascade revocation failed'; end if; end $$;
rollback;
