create table if not exists public.project_map_revisions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  revision_number integer not null check (revision_number > 0),
  change_summary text not null,
  source_type text not null,
  snapshot_json jsonb,
  created_at timestamptz not null default now(),
  unique(project_id, revision_number)
);
create index if not exists project_map_revisions_project_created_idx
  on public.project_map_revisions(project_id, created_at desc);
alter table public.project_map_revisions enable row level security;
revoke all on table public.project_map_revisions from anon, authenticated;
grant select, insert on table public.project_map_revisions to authenticated;
drop policy if exists project_map_revisions_owner_read on public.project_map_revisions;
create policy project_map_revisions_owner_read on public.project_map_revisions
  for select to authenticated using (exists (
    select 1 from public.projects p where p.id=project_id and p.user_id=auth.uid()
  ));
drop policy if exists project_map_revisions_owner_insert on public.project_map_revisions;
create policy project_map_revisions_owner_insert on public.project_map_revisions
  for insert to authenticated with check (exists (
    select 1 from public.projects p where p.id=project_id and p.user_id=auth.uid()
  ));

create or replace function public.record_project_revision(
  p_project_id uuid,
  p_change_summary text,
  p_source_type text,
  p_snapshot_json jsonb default null
) returns public.project_map_revisions
language plpgsql security invoker set search_path=''
as $$
declare next_revision integer; created public.project_map_revisions;
begin
  if not exists(select 1 from public.projects p where p.id=p_project_id and p.user_id=auth.uid()) then
    raise exception 'project not found' using errcode='P0002';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_project_id::text,0));
  select coalesce(max(r.revision_number),0)+1 into next_revision
    from public.project_map_revisions r where r.project_id=p_project_id;
  insert into public.project_map_revisions(project_id,revision_number,change_summary,source_type,snapshot_json)
    values(p_project_id,next_revision,p_change_summary,p_source_type,p_snapshot_json)
    returning * into created;
  return created;
end;
$$;
revoke all on function public.record_project_revision(uuid,text,text,jsonb) from public;
grant execute on function public.record_project_revision(uuid,text,text,jsonb) to authenticated;

create or replace function public.update_project_with_revision(
  p_project_id uuid,
  p_title text default null,
  p_description text default null,
  p_corrected_text text default null,
  p_change_summary text default null
) returns public.projects
language plpgsql security invoker set search_path=''
as $$
declare current_project public.projects; next_revision integer;
begin
  select * into current_project from public.projects p
    where p.id=p_project_id and p.user_id=auth.uid() for update;
  if not found then raise exception 'project not found' using errcode='P0002'; end if;
  if p_corrected_text is not null and current_project.processing_status <> 'analyzed' then
    raise exception 'analysis is not complete' using errcode='P0001';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_project_id::text,0));
  update public.projects set
    title=coalesce(p_title,title), description=coalesce(p_description,description),
    extracted_text=coalesce(p_corrected_text,extracted_text), updated_at=now()
    where id=p_project_id returning * into current_project;
  if p_corrected_text is not null then
    select coalesce(max(r.revision_number),0)+1 into next_revision
      from public.project_map_revisions r where r.project_id=p_project_id;
    insert into public.project_map_revisions(project_id,revision_number,change_summary,source_type,snapshot_json)
      values(p_project_id,next_revision,coalesce(p_change_summary,'Owner corrected extracted text.'),'user_correction',null);
  end if;
  return current_project;
end;
$$;
revoke all on function public.update_project_with_revision(uuid,text,text,text,text) from public;
grant execute on function public.update_project_with_revision(uuid,text,text,text,text) to authenticated;
