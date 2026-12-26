-- Which lessons a child has finished (Practice and "Show what you know" both done), so it survives leaving the lesson.
-- Written only by the lesson-complete Edge Function (service role); a child can only read their own rows.
create table public.lesson_progress (
  student_id uuid not null references public.students on delete cascade,
  lesson_id text not null,
  completed_at timestamptz not null default now(),
  primary key (student_id, lesson_id)
);
alter table public.lesson_progress enable row level security;
revoke all on public.lesson_progress from anon, authenticated;
grant select on public.lesson_progress to authenticated;
create policy "student reads own lesson progress" on public.lesson_progress for select to authenticated using (student_id = (select auth.uid()));
