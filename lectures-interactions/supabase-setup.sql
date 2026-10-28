-- Run once in the Supabase SQL Editor. Safe to run again.
create table if not exists public.study_responses (
  id text primary key check (length(id) between 10 and 100),
  created_at timestamptz not null default now(),
  answers jsonb not null
);
alter table public.study_responses enable row level security;
revoke all on table public.study_responses from public, anon, authenticated;

-- The public API can submit a response but cannot read or modify raw records.
create or replace function public.submit_study_response(p_id text, p_answers jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare a jsonb; i integer; n numeric;
begin
  if p_id is null or length(p_id) not between 10 and 100 or p_answers is null
     or jsonb_typeof(p_answers) <> 'array' or jsonb_array_length(p_answers) <> 3 then
    raise exception 'Invalid response';
  end if;
  for i in 0..2 loop
    a := p_answers -> i;
    if jsonb_typeof(a) <> 'object' or jsonb_typeof(a->'seconds') is distinct from 'number'
       or jsonb_typeof(a->'correct') is distinct from 'boolean' then raise exception 'Invalid answer'; end if;
    n := (a->>'seconds')::numeric;
    if n < 0 or n >= 86400 then raise exception 'Invalid time'; end if;
  end loop;
  if jsonb_typeof(p_answers->2->'sortUsed') is distinct from 'boolean' then raise exception 'Invalid sort flag'; end if;
  -- Store only the measurements needed for the class view.
  insert into public.study_responses (id, answers)
  values (p_id, jsonb_build_array(
    jsonb_build_object('seconds', p_answers->0->'seconds', 'correct', p_answers->0->'correct'),
    jsonb_build_object('seconds', p_answers->1->'seconds', 'correct', p_answers->1->'correct'),
    jsonb_build_object('seconds', p_answers->2->'seconds', 'correct', p_answers->2->'correct', 'sortUsed', p_answers->2->'sortUsed')
  )) on conflict (id) do nothing;
end $$;

create or replace function public.study_results()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('count', count(*), 'tasks', jsonb_build_array(
    jsonb_build_object('mean', coalesce(avg((answers->0->>'seconds')::numeric),0), 'stddev', stddev_pop((answers->0->>'seconds')::numeric), 'accuracy', coalesce(avg(case when (answers->0->>'correct')::boolean then 1 else 0 end),0)),
    jsonb_build_object('mean', coalesce(avg((answers->1->>'seconds')::numeric),0), 'stddev', stddev_pop((answers->1->>'seconds')::numeric), 'accuracy', coalesce(avg(case when (answers->1->>'correct')::boolean then 1 else 0 end),0)),
    jsonb_build_object('mean', coalesce(avg((answers->2->>'seconds')::numeric),0), 'stddev', stddev_pop((answers->2->>'seconds')::numeric), 'accuracy', coalesce(avg(case when (answers->2->>'correct')::boolean then 1 else 0 end),0))
  )) from public.study_responses;
$$;
revoke all on function public.submit_study_response(text,jsonb) from public;
revoke all on function public.study_results() from public;
grant execute on function public.submit_study_response(text,jsonb) to anon, authenticated;
grant execute on function public.study_results() to anon, authenticated;
