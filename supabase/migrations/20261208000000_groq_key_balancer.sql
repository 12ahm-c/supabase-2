create table if not exists public.groq_api_keys (
  id uuid primary key default gen_random_uuid(),
  label text not null,
  key_ciphertext text not null,
  key_iv text not null,
  key_tag text not null,
  key_fingerprint text not null unique,
  key_last_four text not null,
  status text not null default 'active' check (status in ('active','disabled','cooldown','invalid')),
  tpm_limit integer not null default 12000 check (tpm_limit > 0),
  rpm_limit integer not null default 30 check (rpm_limit > 0),
  cooldown_until timestamptz,
  total_requests bigint not null default 0,
  total_input_tokens bigint not null default 0,
  total_output_tokens bigint not null default 0,
  total_429 bigint not null default 0,
  total_failovers bigint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists groq_api_keys_status_idx on public.groq_api_keys(status,created_at);

create table if not exists public.groq_request_events (
  id uuid primary key,
  api_key_id uuid not null references public.groq_api_keys(id) on delete cascade,
  status text not null check (status in ('reserved','confirmed','failed')),
  estimated_tokens integer not null check (estimated_tokens >= 0),
  actual_tokens integer not null default 0 check (actual_tokens >= 0),
  input_tokens integer not null default 0 check (input_tokens >= 0),
  output_tokens integer not null default 0 check (output_tokens >= 0),
  created_at timestamptz not null default now(),
  finished_at timestamptz,
  http_status integer
);
create index if not exists groq_request_events_window_idx on public.groq_request_events(api_key_id,created_at desc);
create index if not exists groq_request_events_created_idx on public.groq_request_events(created_at);
create table if not exists public.groq_request_queue (
  request_id uuid primary key,
  estimated_tokens integer not null check (estimated_tokens >= 0),
  created_at timestamptz not null default now()
);
create index if not exists groq_request_queue_created_idx on public.groq_request_queue(created_at);

alter table public.groq_api_keys enable row level security;
alter table public.groq_request_events enable row level security;
alter table public.groq_request_queue enable row level security;
revoke all on public.groq_api_keys,public.groq_request_events,public.groq_request_queue from anon,authenticated;
grant all on public.groq_api_keys,public.groq_request_events,public.groq_request_queue to service_role;

create or replace function public.groq_reserve_capacity(p_request_id uuid,p_estimated_tokens integer)
returns table(reserved_key_id uuid,wait_ms integer)
language plpgsql security definer set search_path=public,pg_temp as $$
declare k public.groq_api_keys%rowtype; v_queue_id uuid; v_used bigint; v_requests bigint; v_wait integer;
begin
  if p_estimated_tokens<0 or p_estimated_tokens>100000 then raise exception 'invalid token estimate'; end if;
  perform pg_advisory_xact_lock(hashtext('hiwar-groq-capacity'));
  delete from groq_request_queue where created_at<now()-interval '6 minutes';
  if mod(abs(hashtext(p_request_id::text)::bigint),100)=0 then delete from groq_request_events where created_at<now()-interval '1 day'; end if;
  update groq_api_keys set status='active',cooldown_until=null where status='cooldown' and cooldown_until<=now();
  insert into groq_request_queue(request_id,estimated_tokens) values(p_request_id,p_estimated_tokens)
  on conflict(request_id) do update set estimated_tokens=excluded.estimated_tokens;
  select request_id into v_queue_id from groq_request_queue order by created_at,request_id limit 1;
  if v_queue_id<>p_request_id then return query select null::uuid,250; return; end if;
  if not exists(select 1 from groq_api_keys where status in ('active','cooldown')) then
    delete from groq_request_queue where request_id=p_request_id;
    return query select null::uuid,-2; return;
  end if;
  if not exists(select 1 from groq_api_keys where status in ('active','cooldown') and p_estimated_tokens<=floor(tpm_limit*0.95)) then
    delete from groq_request_queue where request_id=p_request_id;
    return query select null::uuid,-1; return;
  end if;
  for k in select * from groq_api_keys where status='active' and (cooldown_until is null or cooldown_until<=now()) order by total_requests asc,created_at asc for update loop
    select coalesce(sum(case when status='reserved' then estimated_tokens when status='confirmed' and created_at>now()-interval '60 seconds' then actual_tokens else 0 end),0),count(*) filter(where created_at>now()-interval '60 seconds')
      into v_used,v_requests from groq_request_events where api_key_id=k.id and (created_at>now()-interval '60 seconds' or status='reserved');
    if v_used+p_estimated_tokens<=greatest(1,floor(k.tpm_limit*0.95))
      and v_requests<greatest(1,floor(k.rpm_limit*0.95)) then
      insert into groq_request_events(id,api_key_id,status,estimated_tokens) values(p_request_id,k.id,'reserved',p_estimated_tokens);
      update groq_api_keys set total_requests=total_requests+1,updated_at=now() where id=k.id;
      delete from groq_request_queue where request_id=p_request_id;
      return query select k.id,0; return;
    end if;
  end loop;
  select greatest(250,least(5000,coalesce((select ceil(extract(epoch from (min(created_at)+interval '60 seconds'-now()))*1000)::integer from groq_request_events where status<>'failed' and created_at>now()-interval '60 seconds'),1000))) into v_wait;
  return query select null::uuid,v_wait;
end $$;

create or replace function public.groq_finish_request(p_request_id uuid,p_status text,p_input_tokens integer,p_output_tokens integer,p_http_status integer default null)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare v_key uuid; v_actual integer;
begin
  if p_status not in ('confirmed','failed') then raise exception 'invalid request status'; end if;
  v_actual:=greatest(0,coalesce(p_input_tokens,0)+coalesce(p_output_tokens,0));
  update groq_request_events set status=p_status,actual_tokens=case when p_status='confirmed' then v_actual else 0 end,input_tokens=greatest(0,coalesce(p_input_tokens,0)),output_tokens=greatest(0,coalesce(p_output_tokens,0)),finished_at=now(),http_status=p_http_status
   where id=p_request_id and status='reserved' returning api_key_id into v_key;
  if v_key is not null and p_status='confirmed' then update groq_api_keys set total_input_tokens=total_input_tokens+greatest(0,coalesce(p_input_tokens,0)),total_output_tokens=total_output_tokens+greatest(0,coalesce(p_output_tokens,0)),updated_at=now() where id=v_key; end if;
  delete from groq_request_queue where request_id=p_request_id;
end $$;

create or replace function public.groq_mark_rate_limit(p_request_id uuid,p_cooldown_seconds integer,p_input_tokens integer default 0,p_output_tokens integer default 0)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare v_key uuid;
begin
  update groq_request_events set status='failed',finished_at=now(),http_status=429,input_tokens=greatest(0,p_input_tokens),output_tokens=greatest(0,p_output_tokens)
  where id=p_request_id and status='reserved' returning api_key_id into v_key;
  if v_key is not null then update groq_api_keys set total_429=total_429+1,status='cooldown',cooldown_until=now()+make_interval(secs=>greatest(1,least(3600,p_cooldown_seconds))),updated_at=now() where id=v_key; end if;
  delete from groq_request_queue where request_id=p_request_id;
end $$;

create or replace function public.groq_mark_key_invalid(p_key_id uuid)
returns void language sql security definer set search_path=public,pg_temp as $$ update groq_api_keys set status='invalid',updated_at=now() where id=p_key_id $$;
create or replace function public.groq_record_failover(p_key_id uuid)
returns void language sql security definer set search_path=public,pg_temp as $$ update groq_api_keys set total_failovers=total_failovers+1,updated_at=now() where id=p_key_id $$;
create or replace function public.groq_update_key_limits(p_key_id uuid,p_tpm integer,p_rpm integer)
returns void language sql security definer set search_path=public,pg_temp as $$ update groq_api_keys set tpm_limit=coalesce(p_tpm,tpm_limit),rpm_limit=coalesce(p_rpm,rpm_limit),updated_at=now() where id=p_key_id $$;
revoke all on function public.groq_reserve_capacity(uuid,integer),public.groq_finish_request(uuid,text,integer,integer,integer),public.groq_mark_rate_limit(uuid,integer,integer,integer),public.groq_mark_key_invalid(uuid),public.groq_record_failover(uuid),public.groq_update_key_limits(uuid,integer,integer) from public,anon,authenticated;
grant execute on function public.groq_reserve_capacity(uuid,integer),public.groq_finish_request(uuid,text,integer,integer,integer),public.groq_mark_rate_limit(uuid,integer,integer,integer),public.groq_mark_key_invalid(uuid),public.groq_record_failover(uuid),public.groq_update_key_limits(uuid,integer,integer) to service_role;
