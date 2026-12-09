alter table public.sessions
  alter column question_count set default 4;

alter table public.sessions
  drop constraint if exists sessions_question_count_check;

alter table public.sessions
  add constraint sessions_question_count_check
  check (question_count in (4, 5, 10, 15));

update public.sessions
set question_count = 4,
    updated_at = now()
where status in ('created', 'in_progress')
  and question_count <> 4;
