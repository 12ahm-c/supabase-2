create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  preferences jsonb not null default '{"language":"en","audioAutoplay":false}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title varchar(200) not null check (char_length(title) between 2 and 200),
  description varchar(2000), original_file_path text, original_file_name text, file_type text,
  extracted_text text, analysis_json jsonb,
  processing_status text not null default 'received' check (processing_status in ('received','extracting','analyzed','map_building','map_ready','testing','failed')),
  processing_error text, language text check (language is null or language in ('ar','fr','en')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists projects_user_updated_idx on public.projects(user_id, updated_at desc);
alter table public.profiles enable row level security;
alter table public.projects enable row level security;
drop policy if exists profiles_owner_all on public.profiles;
create policy profiles_owner_all on public.profiles for all using (id = auth.uid()) with check (id = auth.uid());
drop policy if exists projects_owner_all on public.projects;
create policy projects_owner_all on public.projects for all using (user_id = auth.uid()) with check (user_id = auth.uid());
insert into storage.buckets (id,name,public,allowed_mime_types)
values ('project-documents','project-documents',false,array['application/pdf','application/vnd.openxmlformats-officedocument.presentationml.presentation','text/plain'])
on conflict (id) do update set public=false, allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists project_documents_owner_insert on storage.objects;
create policy project_documents_owner_insert on storage.objects for insert to authenticated with check (bucket_id='project-documents' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists project_documents_owner_select on storage.objects;
create policy project_documents_owner_select on storage.objects for select to authenticated using (bucket_id='project-documents' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists project_documents_owner_delete on storage.objects;
create policy project_documents_owner_delete on storage.objects for delete to authenticated using (bucket_id='project-documents' and (storage.foldername(name))[1]=auth.uid()::text);
