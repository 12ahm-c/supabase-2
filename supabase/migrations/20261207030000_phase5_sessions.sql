create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  context text not null check (context in ('hackathon','graduation_project','investor','manager_official','research_study','custom')),
  difficulty text not null check (difficulty in ('beginner','intermediate','advanced','very_difficult')),
  language text not null check (language in ('ar','fr','en')),
  question_count integer not null check (question_count in (5,10,15)),
  training_mode text not null check (training_mode in ('critique_after_each_answer','continuous_simulation_then_review')),
  panel_roles_json jsonb not null default '["technical_expert","decision_maker","strategic_critic"]'::jsonb,
  status text not null default 'created' check (status in ('created','in_progress','finished')),
  started_at timestamptz,
  finished_at timestamptz,
  readiness_score numeric,
  finish_reason text check (finish_reason is null or finish_reason in ('completed','user_ended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.session_questions (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  question_order integer not null check (question_order > 0),
  panel_role text not null check (panel_role in ('technical_expert','decision_maker','strategic_critic')),
  question_text text not null check (char_length(question_text) between 1 and 3000),
  targeted_item_type text not null check (targeted_item_type in ('claim','evidence','assumption','risk_constraint','dependency','contradiction','unknown')),
  targeted_item_id uuid not null,
  targeted_item_summary text not null,
  issue_id uuid references public.project_issues(id) on delete set null,
  stress_test_id uuid references public.stress_tests(id) on delete set null,
  test_type text check (test_type is null or test_type in ('evidence_challenge','assumption_challenge','what_if_challenge','dependency_challenge','alternative_challenge','consistency_challenge','execution_challenge','counter_scenario')),
  selection_rationale text not null,
  skill_or_evidence_assessed text not null,
  strong_answer_indicators_json jsonb not null default '[]'::jsonb,
  source_refs_json jsonb not null default '[]'::jsonb,
  decision text check (decision is null or decision in ('follow_up','request_evidence','clarification','counter_scenario','next_topic','session_complete')),
  created_at timestamptz not null default now(),
  unique(session_id, question_order)
);
create table if not exists public.answers (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  question_id uuid not null unique references public.session_questions(id) on delete cascade,
  answer_text text not null check (char_length(answer_text) between 1 and 8000),
  modality text not null default 'text' check (modality in ('text','voice')),
  audio_answer_id uuid,
  transcript_corrected boolean not null default false,
  duration_ms integer,
  language_detected text,
  is_draft boolean not null default false,
  created_at timestamptz not null default now()
);
create table if not exists public.evaluations (
  id uuid primary key default gen_random_uuid(),
  answer_id uuid not null unique references public.answers(id) on delete cascade,
  scores_json jsonb not null,
  weights_json jsonb not null,
  overall_estimate numeric not null check (overall_estimate between 0 and 100),
  quality text not null check (quality in ('supported','partially_supported','generic','unaddressed')),
  rationale text not null,
  missing_evidence_json jsonb not null default '[]'::jsonb,
  potential_contradictions_json jsonb not null default '[]'::jsonb,
  unknowns_acknowledged boolean not null default false,
  references_json jsonb not null default '[]'::jsonb,
  skill_or_evidence_assessed text not null,
  selection_rationale text not null,
  strong_answer_indicators_json jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);
create table if not exists public.answer_issue_links (
  id uuid primary key default gen_random_uuid(),
  answer_id uuid not null references public.answers(id) on delete cascade,
  issue_id uuid not null references public.project_issues(id) on delete cascade,
  relation_type text not null check (relation_type in ('addressed','partially_addressed','unchanged','worsened')),
  created_at timestamptz not null default now(),
  unique(answer_id, issue_id)
);
create table if not exists public.user_skill_profiles (
  user_id uuid not null references auth.users(id) on delete cascade,
  context text not null,
  dimensions_json jsonb not null default '{}'::jsonb,
  answer_quality_counts_json jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key(user_id, context)
);
create table if not exists public.session_reports (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null unique references public.sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  report_json jsonb not null,
  readiness_score_estimate numeric check (readiness_score_estimate is null or readiness_score_estimate between 0 and 100),
  generated_at timestamptz not null default now()
);

create index if not exists sessions_project_created_idx on public.sessions(project_id, created_at desc);
create index if not exists sessions_user_created_idx on public.sessions(user_id, created_at desc);
create index if not exists session_questions_session_order_idx on public.session_questions(session_id, question_order);
create index if not exists session_questions_target_idx on public.session_questions(targeted_item_id);
create index if not exists answers_session_created_idx on public.answers(session_id, created_at);
create index if not exists evaluations_answer_idx on public.evaluations(answer_id);
create index if not exists answer_issue_links_issue_idx on public.answer_issue_links(issue_id, answer_id);
create index if not exists session_reports_user_idx on public.session_reports(user_id, generated_at desc);

do $$ declare t text; begin
  foreach t in array array['sessions','session_questions','answers','evaluations','answer_issue_links','user_skill_profiles','session_reports'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from anon, authenticated',t);
    execute format('grant select on public.%I to authenticated',t);
    execute format('drop policy if exists %I on public.%I',t||'_owner_read',t);
  end loop;
end $$;
create policy sessions_owner_read on public.sessions for select to authenticated using (user_id=auth.uid());
create policy session_questions_owner_read on public.session_questions for select to authenticated using (exists(select 1 from public.sessions s where s.id=session_id and s.user_id=auth.uid()));
create policy answers_owner_read on public.answers for select to authenticated using (exists(select 1 from public.sessions s where s.id=session_id and s.user_id=auth.uid()));
create policy evaluations_owner_read on public.evaluations for select to authenticated using (exists(select 1 from public.answers a join public.sessions s on s.id=a.session_id where a.id=answer_id and s.user_id=auth.uid()));
create policy answer_issue_links_owner_read on public.answer_issue_links for select to authenticated using (exists(select 1 from public.answers a join public.sessions s on s.id=a.session_id where a.id=answer_id and s.user_id=auth.uid()));
create policy user_skill_profiles_owner_read on public.user_skill_profiles for select to authenticated using (user_id=auth.uid());
create policy session_reports_owner_read on public.session_reports for select to authenticated using (user_id=auth.uid());

create or replace function public.start_session_with_question(p_session_id uuid,p_user_id uuid,p_question jsonb)
returns boolean language plpgsql security invoker set search_path=public as $$
begin
  update public.sessions set status='in_progress',started_at=now(),updated_at=now()
    where id=p_session_id and user_id=p_user_id and status='created';
  if not found then raise exception 'invalid session state'; end if;
  insert into public.session_questions(id,session_id,question_order,panel_role,question_text,targeted_item_type,targeted_item_id,targeted_item_summary,issue_id,stress_test_id,test_type,selection_rationale,skill_or_evidence_assessed,strong_answer_indicators_json,source_refs_json)
  values((p_question->>'id')::uuid,p_session_id,(p_question->>'question_order')::integer,p_question->>'panel_role',p_question->>'question_text',p_question->>'targeted_item_type',(p_question->>'targeted_item_id')::uuid,p_question->>'targeted_item_summary',nullif(p_question->>'issue_id','null')::uuid,nullif(p_question->>'stress_test_id','null')::uuid,nullif(p_question->>'test_type','null'),p_question->>'selection_rationale',p_question->>'skill_or_evidence_assessed',coalesce(p_question->'strong_answer_indicators_json','[]'::jsonb),coalesce(p_question->'source_refs_json','[]'::jsonb));
  return true;
end $$;
revoke all on function public.start_session_with_question(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.start_session_with_question(uuid,uuid,jsonb) to service_role;

create or replace function public.save_session_answer(p_user_id uuid,p_context text,p_answer jsonb,p_evaluation jsonb,p_links jsonb)
returns jsonb language plpgsql security invoker set search_path=public as $$
declare s public.sessions; q public.session_questions; a public.answers; e public.evaluations; link jsonb;
begin
  select ss.* into s from public.sessions ss where ss.id=(p_answer->>'session_id')::uuid and ss.user_id=p_user_id for update;
  if not found or s.status<>'in_progress' then raise exception 'invalid session state'; end if;
  select sq.* into q from public.session_questions sq where sq.id=(p_answer->>'question_id')::uuid and sq.session_id=s.id;
  if not found or q.id<>(select sq.id from public.session_questions sq where sq.session_id=s.id order by sq.question_order desc limit 1) then raise exception 'not active question'; end if;
  if exists(select 1 from public.answers where question_id=q.id) then raise exception 'question already answered'; end if;
  insert into public.answers(id,session_id,question_id,answer_text,modality,audio_answer_id,transcript_corrected,is_draft,created_at)
    values((p_answer->>'id')::uuid,s.id,q.id,p_answer->>'answer_text','text',null,false,false,coalesce((p_answer->>'created_at')::timestamptz,now())) returning * into a;
  insert into public.evaluations(id,answer_id,scores_json,weights_json,overall_estimate,quality,rationale,missing_evidence_json,potential_contradictions_json,unknowns_acknowledged,references_json,skill_or_evidence_assessed,selection_rationale,strong_answer_indicators_json)
    values((p_evaluation->>'id')::uuid,a.id,p_evaluation->'scores_json',p_evaluation->'weights_json',(p_evaluation->>'overall_estimate')::numeric,p_evaluation->>'quality',p_evaluation->>'rationale',coalesce(p_evaluation->'missing_evidence_json','[]'::jsonb),coalesce(p_evaluation->'potential_contradictions_json','[]'::jsonb),coalesce((p_evaluation->>'unknowns_acknowledged')::boolean,false),coalesce(p_evaluation->'references_json','[]'::jsonb),p_evaluation->>'skill_or_evidence_assessed',p_evaluation->>'selection_rationale',coalesce(p_evaluation->'strong_answer_indicators_json','[]'::jsonb)) returning * into e;
  for link in select * from jsonb_array_elements(coalesce(p_links,'[]'::jsonb)) loop
    if not exists(select 1 from public.project_issues i where i.id=(link->>'issue_id')::uuid and i.project_id=s.project_id) then raise exception 'invalid issue link'; end if;
    insert into public.answer_issue_links(answer_id,issue_id,relation_type) values(a.id,(link->>'issue_id')::uuid,link->>'relation_type');
  end loop;
  return jsonb_build_object('answer',to_jsonb(a),'evaluation',to_jsonb(e));
end $$;
revoke all on function public.save_session_answer(uuid,text,jsonb,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.save_session_answer(uuid,text,jsonb,jsonb,jsonb) to service_role;

create or replace function public.finish_session_with_report(p_session_id uuid,p_user_id uuid,p_report_id uuid,p_report_json jsonb,p_readiness_score numeric,p_finish_reason text)
returns public.session_reports language plpgsql security invoker set search_path=public as $$
declare s public.sessions; r public.session_reports;
begin
  select * into s from public.sessions where id=p_session_id for update;
  if not found or s.user_id<>p_user_id then raise exception 'session not found'; end if;
  select * into r from public.session_reports where session_id=p_session_id;
  if found then return r; end if;
  if s.status not in ('created','in_progress') then raise exception 'invalid session state'; end if;
  insert into public.session_reports(id,session_id,user_id,project_id,report_json,readiness_score_estimate)
    values(p_report_id,p_session_id,p_user_id,s.project_id,p_report_json,p_readiness_score) returning * into r;
  update public.sessions set status='finished',finished_at=now(),finish_reason=p_finish_reason,
    readiness_score=p_readiness_score,updated_at=now() where id=p_session_id and user_id=p_user_id;
  return r;
end $$;
revoke all on function public.finish_session_with_report(uuid,uuid,uuid,jsonb,numeric,text) from public,anon,authenticated;
grant execute on function public.finish_session_with_report(uuid,uuid,uuid,jsonb,numeric,text) to service_role;
