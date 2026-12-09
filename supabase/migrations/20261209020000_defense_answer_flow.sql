create or replace function public.start_session_with_questions(
  p_session_id uuid,
  p_user_id uuid,
  p_questions jsonb
)
returns boolean
language plpgsql
security invoker
set search_path = public
as $$
declare
  q jsonb;
begin
  if jsonb_typeof(p_questions) <> 'array' or jsonb_array_length(p_questions) <> 4 then
    raise exception 'exactly four prepared questions are required';
  end if;

  update public.sessions
  set status = 'in_progress', started_at = now(), updated_at = now()
  where id = p_session_id and user_id = p_user_id and status = 'created';
  if not found then raise exception 'invalid session state'; end if;

  for q in select value from jsonb_array_elements(p_questions)
  loop
    insert into public.session_questions(
      id, session_id, question_order, panel_role, question_text,
      targeted_item_type, targeted_item_id, targeted_item_summary,
      issue_id, stress_test_id, test_type, selection_rationale,
      skill_or_evidence_assessed, strong_answer_indicators_json, source_refs_json
    ) values (
      (q->>'id')::uuid, p_session_id, (q->>'question_order')::integer,
      q->>'panel_role', q->>'question_text', q->>'targeted_item_type',
      (q->>'targeted_item_id')::uuid, q->>'targeted_item_summary',
      nullif(q->>'issue_id','null')::uuid, nullif(q->>'stress_test_id','null')::uuid,
      nullif(q->>'test_type','null'), q->>'selection_rationale',
      q->>'skill_or_evidence_assessed',
      coalesce(q->'strong_answer_indicators_json','[]'::jsonb),
      coalesce(q->'source_refs_json','[]'::jsonb)
    );
  end loop;
  return true;
end;
$$;

revoke all on function public.start_session_with_questions(uuid,uuid,jsonb) from public, anon, authenticated;
grant execute on function public.start_session_with_questions(uuid,uuid,jsonb) to service_role;

create or replace function public.save_session_answer(
  p_user_id uuid,
  p_context text,
  p_answer jsonb,
  p_evaluation jsonb,
  p_links jsonb
)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  s public.sessions;
  q public.session_questions;
  a public.answers;
  e public.evaluations;
  link jsonb;
begin
  select ss.* into s
  from public.sessions ss
  where ss.id = (p_answer->>'session_id')::uuid and ss.user_id = p_user_id
  for update;
  if not found or s.status <> 'in_progress' then raise exception 'invalid session state'; end if;

  select sq.* into q
  from public.session_questions sq
  where sq.id = (p_answer->>'question_id')::uuid and sq.session_id = s.id;
  if not found or q.id <> (
    select sq.id from public.session_questions sq
    where sq.session_id = s.id
      and not exists (select 1 from public.answers a where a.question_id = sq.id)
    order by sq.question_order asc limit 1
  ) then raise exception 'not active question'; end if;
  if exists(select 1 from public.answers where question_id = q.id) then
    raise exception 'question already answered';
  end if;

  insert into public.answers(id,session_id,question_id,answer_text,modality,audio_answer_id,transcript_corrected,is_draft,created_at)
  values((p_answer->>'id')::uuid,s.id,q.id,p_answer->>'answer_text','text',null,false,false,coalesce((p_answer->>'created_at')::timestamptz,now()))
  returning * into a;

  if p_evaluation is not null then
    insert into public.evaluations(id,answer_id,scores_json,weights_json,overall_estimate,quality,rationale,missing_evidence_json,potential_contradictions_json,unknowns_acknowledged,references_json,skill_or_evidence_assessed,selection_rationale,strong_answer_indicators_json)
    values((p_evaluation->>'id')::uuid,a.id,p_evaluation->'scores_json',p_evaluation->'weights_json',(p_evaluation->>'overall_estimate')::numeric,p_evaluation->>'quality',p_evaluation->>'rationale',coalesce(p_evaluation->'missing_evidence_json','[]'::jsonb),coalesce(p_evaluation->'potential_contradictions_json','[]'::jsonb),coalesce((p_evaluation->>'unknowns_acknowledged')::boolean,false),coalesce(p_evaluation->'references_json','[]'::jsonb),p_evaluation->>'skill_or_evidence_assessed',p_evaluation->>'selection_rationale',coalesce(p_evaluation->'strong_answer_indicators_json','[]'::jsonb))
    returning * into e;
  end if;

  for link in select * from jsonb_array_elements(coalesce(p_links,'[]'::jsonb)) loop
    if not exists(select 1 from public.project_issues i where i.id=(link->>'issue_id')::uuid and i.project_id=s.project_id) then raise exception 'invalid issue link'; end if;
    insert into public.answer_issue_links(answer_id,issue_id,relation_type) values(a.id,(link->>'issue_id')::uuid,link->>'relation_type');
  end loop;

  return jsonb_build_object(
    'answer', to_jsonb(a),
    'evaluation', case when p_evaluation is null then null else to_jsonb(e) end
  );
end;
$$;

revoke all on function public.save_session_answer(uuid,text,jsonb,jsonb,jsonb) from public, anon, authenticated;
grant execute on function public.save_session_answer(uuid,text,jsonb,jsonb,jsonb) to service_role;
