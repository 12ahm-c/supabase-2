create table if not exists public.project_claims (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  claim_type text not null check (claim_type in ('problem','solution','audience','outcome','figure','market','technical','impact','feasibility')),
  claim_text text not null,
  epistemic_status text not null check (epistemic_status in ('documented','user_asserted','inferred','unsupported','contradicted','unknown')),
  confidence numeric not null check (confidence between 0 and 1),
  importance integer not null check (importance between 1 and 5),
  source_refs_json jsonb not null default '[]'::jsonb,
  analysis_reason text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.project_evidence (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  evidence_text text not null,
  evidence_type text,
  epistemic_status text not null check (epistemic_status in ('documented','user_asserted','inferred','unsupported','contradicted','unknown')),
  confidence numeric not null check (confidence between 0 and 1),
  importance integer not null check (importance between 1 and 5),
  source_refs_json jsonb not null default '[]'::jsonb,
  extracted_from_file boolean not null default true,
  analysis_reason text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.claim_evidence_links (
  id uuid primary key default gen_random_uuid(),
  claim_id uuid not null references public.project_claims(id) on delete cascade,
  evidence_id uuid not null references public.project_evidence(id) on delete cascade,
  relation_type text not null check (relation_type in ('supported_by','contradicts')),
  sufficiency_note text,
  created_at timestamptz not null default now(),
  unique(claim_id,evidence_id,relation_type)
);
create table if not exists public.project_assumptions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  assumption_text text not null,
  epistemic_status text not null check (epistemic_status in ('documented','user_asserted','inferred','unsupported','contradicted','unknown')),
  confidence numeric not null check (confidence between 0 and 1),
  importance integer not null check (importance between 1 and 5),
  source_refs_json jsonb not null default '[]'::jsonb,
  analysis_reason text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.project_dependencies (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  source_item_type text not null,
  source_item_id uuid not null,
  target_item_type text not null,
  target_item_id uuid not null,
  dependency_text text not null,
  epistemic_status text not null check (epistemic_status in ('documented','user_asserted','inferred','unsupported','contradicted','unknown')),
  confidence numeric not null check (confidence between 0 and 1),
  importance integer not null check (importance between 1 and 5),
  source_refs_json jsonb not null default '[]'::jsonb,
  analysis_reason text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.project_issues (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  issue_type text not null check (issue_type in ('gap','risk','contradiction','unknown','unsupported_claim')),
  description text not null,
  severity text not null check (severity in ('low','medium','high','critical')),
  confidence numeric not null check (confidence between 0 and 1),
  related_item_ids_json jsonb not null default '[]'::jsonb,
  epistemic_status text not null default 'inferred' check (epistemic_status in ('documented','user_asserted','inferred','unsupported','contradicted','unknown')),
  importance integer not null default 3 check (importance between 1 and 5),
  classification_rationale text not null default '',
  source_refs_json jsonb not null default '[]'::jsonb,
  status text not null default 'open' check (status in ('open','in_progress','provisionally_resolved','needs_external_verification','resolved')),
  recommended_action text not null,
  remediation_count integer not null default 0,
  last_review_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists project_claims_project_idx on public.project_claims(project_id);
create index if not exists project_evidence_project_idx on public.project_evidence(project_id);
create index if not exists claim_evidence_links_evidence_idx on public.claim_evidence_links(evidence_id,claim_id);
create index if not exists project_assumptions_project_idx on public.project_assumptions(project_id);
create index if not exists project_dependencies_project_idx on public.project_dependencies(project_id);
create index if not exists project_issues_project_rank_idx on public.project_issues(project_id,importance desc,severity,confidence desc);
create index if not exists project_issues_project_status_idx on public.project_issues(project_id,status,severity);

alter table public.project_claims enable row level security;
alter table public.project_evidence enable row level security;
alter table public.claim_evidence_links enable row level security;
alter table public.project_assumptions enable row level security;
alter table public.project_dependencies enable row level security;
alter table public.project_issues enable row level security;

do $$ declare t text; begin
  foreach t in array array['project_claims','project_evidence','claim_evidence_links','project_assumptions','project_dependencies','project_issues'] loop
    execute format('revoke all on table public.%I from anon, authenticated',t);
    execute format('grant select on table public.%I to authenticated',t);
    execute format('drop policy if exists %I on public.%I',t||'_owner_all',t);
    execute format('drop policy if exists %I on public.%I',t||'_owner_read',t);
    if t='claim_evidence_links' then
      execute 'create policy claim_evidence_links_owner_read on public.claim_evidence_links for select to authenticated using (exists (select 1 from public.project_claims c join public.projects p on p.id=c.project_id where c.id=claim_id and p.user_id=auth.uid()) and exists (select 1 from public.project_evidence e join public.projects p on p.id=e.project_id where e.id=evidence_id and p.user_id=auth.uid()))';
    else
      execute format('create policy %I on public.%I for select to authenticated using (exists (select 1 from public.projects p where p.id=project_id and p.user_id=auth.uid()))',t||'_owner_read',t);
    end if;
  end loop;
end $$;

create table if not exists public.stress_tests (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  session_id uuid,
  issue_id uuid references public.project_issues(id) on delete set null,
  test_type text not null check (test_type in ('evidence_challenge','assumption_challenge','what_if_challenge','dependency_challenge','alternative_challenge','consistency_challenge','execution_challenge','counter_scenario')),
  test_prompt text not null,
  expected_signals_json jsonb not null default '{}'::jsonb,
  result_json jsonb not null default '{}'::jsonb,
  status text not null check (status in ('planned','running','completed','failed')),
  created_at timestamptz not null default now()
);
create index if not exists stress_tests_project_issue_idx on public.stress_tests(project_id,issue_id);
create index if not exists stress_tests_project_created_idx on public.stress_tests(project_id,created_at desc);
alter table public.stress_tests enable row level security;
revoke all on table public.stress_tests from anon, authenticated;
grant select on table public.stress_tests to authenticated;
drop policy if exists stress_tests_owner_all on public.stress_tests;
drop policy if exists stress_tests_owner_read on public.stress_tests;
create policy stress_tests_owner_read on public.stress_tests for select to authenticated using (exists (select 1 from public.projects p where p.id=project_id and p.user_id=auth.uid()));

grant execute on function public.record_project_revision(uuid,text,text,jsonb) to service_role;
create or replace function public.record_project_revision_for_job(
  p_project_id uuid,
  p_user_id uuid,
  p_change_summary text,
  p_source_type text,
  p_snapshot_json jsonb
) returns public.project_map_revisions
language plpgsql security invoker set search_path=''
as $$
declare next_revision integer; created public.project_map_revisions;
begin
  if not exists(select 1 from public.projects p where p.id=p_project_id and p.user_id=p_user_id) then
    raise exception 'project not found' using errcode='P0002';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_project_id::text,0));
  select coalesce(max(r.revision_number),0)+1 into next_revision from public.project_map_revisions r where r.project_id=p_project_id;
  insert into public.project_map_revisions(project_id,revision_number,change_summary,source_type,snapshot_json)
    values(p_project_id,next_revision,p_change_summary,p_source_type,p_snapshot_json) returning * into created;
  return created;
end;
$$;
revoke all on function public.record_project_revision_for_job(uuid,uuid,text,text,jsonb) from public, anon, authenticated;
grant execute on function public.record_project_revision_for_job(uuid,uuid,text,text,jsonb) to service_role;
create or replace function public.update_project_map_item_for_job(
  p_project_id uuid,
  p_user_id uuid,
  p_item_id uuid,
  p_item_type text,
  p_changes jsonb,
  p_change_summary text,
  p_source_type text,
  p_snapshot_json jsonb
) returns public.project_map_revisions
language plpgsql security invoker set search_path=''
as $$
declare next_revision integer; changed integer; created public.project_map_revisions;
begin
  if p_source_type not in ('user_correction','user_clarification') then raise exception 'invalid change source' using errcode='22023'; end if;
  if not exists(select 1 from public.projects p where p.id=p_project_id and p.user_id=p_user_id and p.processing_status='map_ready') then
    raise exception 'project not found or map not ready' using errcode='P0002';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_project_id::text,0));
  if p_item_type='claim' then
    update public.project_claims set claim_text=coalesce(p_changes->>'text',claim_text),epistemic_status=coalesce(p_changes->>'epistemicStatus',epistemic_status),importance=coalesce((p_changes->>'importance')::integer,importance),source_refs_json=coalesce(p_changes->'sourceRefs',source_refs_json),updated_at=now() where id=p_item_id and project_id=p_project_id;
  elsif p_item_type='evidence' then
    update public.project_evidence set evidence_text=coalesce(p_changes->>'text',evidence_text),epistemic_status=coalesce(p_changes->>'epistemicStatus',epistemic_status),importance=coalesce((p_changes->>'importance')::integer,importance),source_refs_json=coalesce(p_changes->'sourceRefs',source_refs_json),updated_at=now() where id=p_item_id and project_id=p_project_id;
  elsif p_item_type='assumption' then
    update public.project_assumptions set assumption_text=coalesce(p_changes->>'text',assumption_text),epistemic_status=coalesce(p_changes->>'epistemicStatus',epistemic_status),importance=coalesce((p_changes->>'importance')::integer,importance),source_refs_json=coalesce(p_changes->'sourceRefs',source_refs_json),updated_at=now() where id=p_item_id and project_id=p_project_id;
  elsif p_item_type='dependency' then
    update public.project_dependencies set dependency_text=coalesce(p_changes->>'text',dependency_text),epistemic_status=coalesce(p_changes->>'epistemicStatus',epistemic_status),importance=coalesce((p_changes->>'importance')::integer,importance),source_refs_json=coalesce(p_changes->'sourceRefs',source_refs_json),updated_at=now() where id=p_item_id and project_id=p_project_id;
  elsif p_item_type='risk_constraint' then
    update public.project_issues set description=coalesce(p_changes->>'text',description),epistemic_status=coalesce(p_changes->>'epistemicStatus',epistemic_status),importance=coalesce((p_changes->>'importance')::integer,importance),source_refs_json=coalesce(p_changes->'sourceRefs',source_refs_json),updated_at=now() where id=p_item_id and project_id=p_project_id and issue_type='risk';
  elsif p_item_type='contradiction' then
    update public.project_issues set description=coalesce(p_changes->>'text',description),epistemic_status=coalesce(p_changes->>'epistemicStatus',epistemic_status),importance=coalesce((p_changes->>'importance')::integer,importance),source_refs_json=coalesce(p_changes->'sourceRefs',source_refs_json),updated_at=now() where id=p_item_id and project_id=p_project_id and issue_type='contradiction';
  elsif p_item_type='unknown' then
    update public.project_issues set description=coalesce(p_changes->>'text',description),epistemic_status=coalesce(p_changes->>'epistemicStatus',epistemic_status),importance=coalesce((p_changes->>'importance')::integer,importance),source_refs_json=coalesce(p_changes->'sourceRefs',source_refs_json),updated_at=now() where id=p_item_id and project_id=p_project_id and issue_type='unknown';
  else raise exception 'unsupported map item type' using errcode='22023';
  end if;
  get diagnostics changed=row_count;
  if changed<>1 then raise exception 'map item not found' using errcode='P0002'; end if;
  select coalesce(max(r.revision_number),0)+1 into next_revision from public.project_map_revisions r where r.project_id=p_project_id;
  insert into public.project_map_revisions(project_id,revision_number,change_summary,source_type,snapshot_json)
    values(p_project_id,next_revision,p_change_summary,p_source_type,p_snapshot_json) returning * into created;
  return created;
end;
$$;
revoke all on function public.update_project_map_item_for_job(uuid,uuid,uuid,text,jsonb,text,text,jsonb) from public, anon, authenticated;
grant execute on function public.update_project_map_item_for_job(uuid,uuid,uuid,text,jsonb,text,text,jsonb) to service_role;
