-- Contextual Retrieval + Graph RAG. Curriculum data only - no personal data.

-- 1) the generated situating context that is embedded together with each chunk (see content/scripts/contextualize.ts)
alter table public.curriculum_chunks add column context text;

-- 2) Graph RAG: walk the concept graph (concepts.prerequisite_concept_id) and return one chunk per earlier concept
create or replace function public.prerequisite_chunks(p_concept_id text, p_language text, p_hops int default 1)
returns table (hop int, concept_id text, content text, page_ref smallint, pdf_page smallint)
language sql stable set search_path = '' as $$
  with recursive walk(concept, hop) as (
    select c.prerequisite_concept_id, 1 from public.concepts c where c.id = p_concept_id and c.prerequisite_concept_id is not null
    union all
    select c.prerequisite_concept_id, w.hop + 1 from walk w join public.concepts c on c.id = w.concept
    where c.prerequisite_concept_id is not null and w.hop < least(p_hops, 3)
  )
  select distinct on (w.hop) w.hop, w.concept, k.content, k.page_ref, k.pdf_page
  from walk w join public.curriculum_chunks k on k.concept_id = w.concept and k.approved and k.language = p_language
  where w.concept <> p_concept_id
  order by w.hop, k.pdf_page;
$$;
revoke execute on function public.prerequisite_chunks(text, text, int) from public, anon, authenticated;
grant execute on function public.prerequisite_chunks(text, text, int) to service_role;
