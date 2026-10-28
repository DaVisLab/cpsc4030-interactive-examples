-- Run in the Supabase SQL Editor to update an existing study database.
create or replace function public.study_results()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('count', count(*), 'tasks', jsonb_build_array(
    jsonb_build_object('mean', coalesce(avg((answers->0->>'seconds')::numeric),0), 'stddev', stddev_pop((answers->0->>'seconds')::numeric), 'accuracy', coalesce(avg(case when (answers->0->>'correct')::boolean then 1 else 0 end),0)),
    jsonb_build_object('mean', coalesce(avg((answers->1->>'seconds')::numeric),0), 'stddev', stddev_pop((answers->1->>'seconds')::numeric), 'accuracy', coalesce(avg(case when (answers->1->>'correct')::boolean then 1 else 0 end),0)),
    jsonb_build_object('mean', coalesce(avg((answers->2->>'seconds')::numeric),0), 'stddev', stddev_pop((answers->2->>'seconds')::numeric), 'accuracy', coalesce(avg(case when (answers->2->>'correct')::boolean then 1 else 0 end),0))
  )) from public.study_responses;
$$;
