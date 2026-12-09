create table if not exists public.remediation_actions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  issue_id uuid not null references public.project_issues(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  user_action text not null check (char_length(user_action) between 10 and 2000),
  submitted_evidence_refs_json jsonb not null default '[]'::jsonb,
  note text check (note is null or char_length(note)<=1000),
  review_status text not null check (review_status in ('pending','accepted','rejected')),
  review_reason text,
  reviewed_at timestamptz,
  prior_issue_status text not null,
  next_issue_status text not null,
  affected_item_ids_json jsonb not null default '[]'::jsonb,
  retested_stress_test_id uuid references public.stress_tests(id) on delete set null,
  review_attempts integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists remediation_actions_issue_history_idx on public.remediation_actions(issue_id,created_at desc);
create index if not exists remediation_actions_project_idx on public.remediation_actions(project_id,created_at desc);
create index if not exists remediation_actions_pending_idx on public.remediation_actions(review_status,review_attempts) where review_status='pending';
alter table public.remediation_actions enable row level security;
revoke all on table public.remediation_actions from anon,authenticated;
grant select on table public.remediation_actions to authenticated;
drop policy if exists remediation_actions_owner_read on public.remediation_actions;
create policy remediation_actions_owner_read on public.remediation_actions for select to authenticated using (exists(select 1 from public.projects p where p.id=remediation_actions.project_id and p.user_id=auth.uid()));

create table if not exists public.project_integrity_reports (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  map_revision integer not null,
  report_json jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(project_id,map_revision)
);
create index if not exists project_integrity_reports_project_created_idx on public.project_integrity_reports(project_id,created_at desc);
alter table public.project_integrity_reports enable row level security;
revoke all on table public.project_integrity_reports from anon,authenticated;
grant select on table public.project_integrity_reports to authenticated;
drop policy if exists project_integrity_reports_owner_read on public.project_integrity_reports;
create policy project_integrity_reports_owner_read on public.project_integrity_reports for select to authenticated using (exists(select 1 from public.projects p where p.id=project_integrity_reports.project_id and p.user_id=auth.uid()));

create or replace function public.record_remediation_action(p_user_id uuid,p_issue_id uuid,p_action jsonb,p_next_status text,p_reason text,p_review_status text,p_snapshot_json jsonb)
returns jsonb language plpgsql security invoker set search_path=public as $$
declare i public.project_issues; a public.remediation_actions; r public.project_map_revisions; rev integer;
begin
  select * into i from public.project_issues where id=p_issue_id for update;
  if not found or not exists(select 1 from public.projects p where p.id=i.project_id and p.user_id=p_user_id) then raise exception 'issue not found'; end if;
  if i.status='resolved' then raise exception 'issue resolved'; end if;
  if p_next_status not in ('open','in_progress','provisionally_resolved','needs_external_verification','resolved') then raise exception 'invalid remediation status'; end if;
  if p_review_status not in ('pending','accepted','rejected') then raise exception 'invalid review status'; end if;
  if p_next_status='resolved' and (p_review_status<>'accepted' or jsonb_array_length(coalesce(p_action->'submitted_evidence_refs_json','[]'::jsonb))=0) then raise exception 'resolution requires visible evidence'; end if;
  perform pg_advisory_xact_lock(hashtextextended(i.project_id::text,0));
  insert into public.remediation_actions(id,project_id,issue_id,user_id,user_action,submitted_evidence_refs_json,note,review_status,review_reason,reviewed_at,prior_issue_status,next_issue_status,affected_item_ids_json,review_attempts)
  values((p_action->>'id')::uuid,i.project_id,i.id,p_user_id,p_action->>'user_action',coalesce(p_action->'submitted_evidence_refs_json','[]'::jsonb),p_action->>'note',p_review_status,p_reason,case when p_review_status='pending' then null else now() end,i.status,p_next_status,coalesce(p_action->'affected_item_ids_json','[]'::jsonb),case when p_review_status='pending' then 1 else 0 end) returning * into a;
  update public.project_issues set status=p_next_status,remediation_count=remediation_count+1,last_review_reason=p_reason,updated_at=now() where id=i.id returning * into i;
  if p_review_status='accepted' then
    select coalesce(max(revision_number),0)+1 into rev from public.project_map_revisions where project_id=i.project_id;
    insert into public.project_map_revisions(project_id,revision_number,change_summary,source_type,snapshot_json) values(i.project_id,rev,'Remediation action recorded and issue re-evaluated.','remediation',p_snapshot_json) returning * into r;
  end if;
  return jsonb_build_object('action',to_jsonb(a),'issue',to_jsonb(i),'revision',to_jsonb(r));
end $$;
revoke all on function public.record_remediation_action(uuid,uuid,jsonb,text,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.record_remediation_action(uuid,uuid,jsonb,text,text,text,jsonb) to service_role;

create or replace function public.finalize_remediation_review(p_action_id uuid,p_review_status text,p_next_status text,p_reason text,p_affected jsonb,p_snapshot_json jsonb)
returns jsonb language plpgsql security invoker set search_path=public as $$
declare a public.remediation_actions; i public.project_issues; r public.project_map_revisions; rev integer;
begin
  select * into a from public.remediation_actions where id=p_action_id for update;
  if not found or a.review_status<>'pending' then raise exception 'pending action not found'; end if;
  select * into i from public.project_issues where id=a.issue_id for update;
  if p_next_status='resolved' and (p_review_status<>'accepted' or jsonb_array_length(a.submitted_evidence_refs_json)=0) then raise exception 'resolution requires visible evidence'; end if;
  if i.status='resolved' then raise exception 'issue resolved'; end if;
  update public.remediation_actions set review_status=p_review_status,review_reason=p_reason,reviewed_at=now(),next_issue_status=p_next_status,affected_item_ids_json=coalesce(p_affected,'[]'::jsonb),updated_at=now() where id=a.id returning * into a;
  update public.project_issues set status=p_next_status,last_review_reason=p_reason,updated_at=now() where id=i.id returning * into i;
  if p_review_status='accepted' then
    perform pg_advisory_xact_lock(hashtextextended(i.project_id::text,0));
    select coalesce(max(revision_number),0)+1 into rev from public.project_map_revisions where project_id=i.project_id;
    insert into public.project_map_revisions(project_id,revision_number,change_summary,source_type,snapshot_json) values(i.project_id,rev,'Remediation review finalized.','remediation',p_snapshot_json) returning * into r;
  end if;
  return jsonb_build_object('action',to_jsonb(a),'issue',to_jsonb(i),'revision',to_jsonb(r));
end $$;
revoke all on function public.finalize_remediation_review(uuid,text,text,text,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.finalize_remediation_review(uuid,text,text,text,jsonb,jsonb) to service_role;
