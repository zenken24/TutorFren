-- Multiple classes (3, 4, 5, 6). Curriculum rows now carry their class so one child's dashboard,
-- planner and retrieval only ever see that child's own book. Curriculum data only - no personal data.
--
-- Id scheme: Class 5 keeps its existing ids (concept 'g5m-c1-...', lesson 'c1-l1'); the other classes are
-- prefixed (concept 'g3m-c1-...', lesson 'g3-c1-l1') so lesson_content / curriculum_chunks / items never collide.

-- 1) concepts belong to one class (all existing rows are Class 5)
alter table public.concepts add column grade smallint not null default 5 check (grade between 1 and 12);
create index concepts_grade_idx on public.concepts (grade, chapter);

-- 2) retrieval is filtered by class, then (optionally) by chapter
drop function if exists public.match_chunks(extensions.vector, text, text[], smallint[], int);
create or replace function public.match_chunks(query_embedding extensions.vector(768), p_language text,
  concept_ids text[] default null, chapter_filter smallint[] default null, k int default 5, p_grade smallint default null)
returns table (id uuid, content text, chapter smallint, lesson_id text, concept_id text, page_ref smallint, pdf_page smallint, similarity real)
language sql stable set search_path = '' as $$
  select c.id, c.content, c.chapter, c.lesson_id, c.concept_id, c.page_ref, c.pdf_page,
         (1 - (c.embedding operator(extensions.<=>) query_embedding))::real
  from public.curriculum_chunks c
  where c.approved and c.language = p_language and c.embedding is not null
    and (p_grade is null or c.grade = p_grade)
    and (concept_ids is null or c.concept_id = any(concept_ids))
    and (chapter_filter is null or c.chapter = any(chapter_filter))
  order by c.embedding operator(extensions.<=>) query_embedding limit least(k, 10);
$$;
revoke execute on function public.match_chunks(extensions.vector, text, text[], smallint[], int, smallint) from public, anon;
grant execute on function public.match_chunks(extensions.vector, text, text[], smallint[], int, smallint) to authenticated, service_role;

-- 3) guardian dashboard: aggregates only, and only for the child's CURRENT class
create or replace function public.guardian_summary(p_student uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare result jsonb; g smallint;
begin
  if (select auth.uid()) is null or not public.is_active_guardian_of(p_student) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  select s.grade into g from public.students s where s.id = p_student;
  with st as (
    select c.id, c.chapter,
      case when m.evidence_count is null or m.evidence_count = 0 then 'not_started'
           when m.mastery >= 0.8 then 'mastered' else 'in_progress' end as status
    from public.concepts c
    left join public.concept_mastery m on m.concept_id = c.id and m.student_id = p_student
    where c.grade = g
  )
  select jsonb_build_object(
    'mastered', coalesce((select jsonb_agg(jsonb_build_object('concept_id', c.id, 'title_en', c.title_en, 'title_bn', c.title_bn) order by c.id)
        from public.concept_mastery m join public.concepts c on c.id = m.concept_id
        where m.student_id = p_student and c.grade = g and m.mastery >= 0.8), '[]'::jsonb),
    'gaps', coalesce((select jsonb_agg(x) from (
        select jsonb_build_object('concept_id', c.id, 'title_en', c.title_en, 'title_bn', c.title_bn) x
        from public.concept_mastery m join public.concepts c on c.id = m.concept_id
        where m.student_id = p_student and c.grade = g and m.mastery < 0.5 and m.evidence_count > 0 order by m.mastery limit 5) gp), '[]'::jsonb),
    'suggested_practice', coalesce((select jsonb_agg(x) from (
        select jsonb_build_object('concept_id', c.id, 'title_en', c.title_en, 'title_bn', c.title_bn) x
        from public.concept_mastery m join public.concepts c on c.id = m.concept_id
        where m.student_id = p_student and c.grade = g and m.mastery < 0.8 and m.evidence_count > 0 order by m.mastery limit 3) s), '[]'::jsonb),
    'sessions_this_week', (select count(distinct e.day) from public.session_events e
        where e.student_id = p_student and e.day > current_date - 7),
    'totals', (select jsonb_build_object(
        'mastered', count(*) filter (where status = 'mastered'),
        'in_progress', count(*) filter (where status = 'in_progress'),
        'not_started', count(*) filter (where status = 'not_started')) from st),
    'chapters', coalesce((select jsonb_agg(jsonb_build_object(
        'chapter', chapter, 'total', total, 'mastered', mastered, 'in_progress', in_progress) order by chapter)
        from (select chapter, count(*) total,
                     count(*) filter (where status = 'mastered') mastered,
                     count(*) filter (where status = 'in_progress') in_progress
              from st group by chapter) ch), '[]'::jsonb),
    'active_days', coalesce((select jsonb_agg(jsonb_build_object('day', day, 'n', n) order by day)
        from (select e.day, count(*) n from public.session_events e
              where e.student_id = p_student and e.day > current_date - 84
              group by e.day) d), '[]'::jsonb)
  ) into result;
  insert into public.audit_log (actor_id, action, subject_id) values ((select auth.uid()), 'guardian_summary_viewed', p_student);
  return result;
end $$;
revoke execute on function public.guardian_summary(uuid) from public, anon;
grant execute on function public.guardian_summary(uuid) to authenticated;
