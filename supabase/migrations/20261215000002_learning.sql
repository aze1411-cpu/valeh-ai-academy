-- Valeh AI Academy — learning domain
-- Catalog rows have owner_id IS NULL (read-only for the owner, written by migrations).
-- Personal rows have owner_id = auth.uid().

create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete cascade,
  slug text not null check (slug ~ '^[a-z0-9-]{2,64}$'),
  institution text not null,
  title text not null,
  official_url text not null check (official_url ~ '^https://'),
  level text not null default 'beginner',
  prerequisites text,
  duration text,
  language text not null default 'English',
  course_free text not null default 'unknown' check (course_free in ('yes', 'no', 'partial', 'unknown')),
  certificate_type text not null default 'none' check (certificate_type in ('free_certificate', 'free_badge', 'paid_verified', 'none', 'unknown')),
  certificate_terms text,
  registration text,
  has_lessons boolean not null default true,
  has_practice boolean not null default false,
  roadmap_month int check (roadmap_month between 1 and 6),
  academic_policy_url text,
  verified_at date,
  verification_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists courses_slug_catalog on public.courses (slug) where owner_id is null;
create unique index if not exists courses_slug_owner on public.courses (owner_id, slug) where owner_id is not null;
create trigger courses_updated before update on public.courses for each row execute function public.set_updated_at();

create table if not exists public.course_modules (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  position int not null default 0,
  title text not null,
  official_url text check (official_url is null or official_url ~ '^https://'),
  created_at timestamptz not null default now(),
  unique (course_id, position)
);
create index if not exists course_modules_course on public.course_modules (course_id);

create table if not exists public.lessons (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  module_id uuid references public.course_modules(id) on delete set null,
  position int not null default 0,
  title text not null,
  topic text,
  video_url text check (video_url is null or video_url ~ '^https://'),
  youtube_id text check (youtube_id is null or youtube_id ~ '^[A-Za-z0-9_-]{11}$'),
  notes_url text check (notes_url is null or notes_url ~ '^https://'),
  transcript_url text check (transcript_url is null or transcript_url ~ '^https://'),
  duration_minutes int,
  source_verified_at date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists lessons_course on public.lessons (course_id, position);
create unique index if not exists lessons_owner_youtube on public.lessons (coalesce(owner_id, '00000000-0000-0000-0000-000000000000'::uuid), youtube_id) where youtube_id is not null;
create trigger lessons_updated before update on public.lessons for each row execute function public.set_updated_at();

create table if not exists public.lesson_progress (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  status text not null default 'not_started' check (status in ('not_started', 'in_progress', 'completed', 'review')),
  percent int not null default 0 check (percent between 0 and 100),
  understanding int check (understanding between 1 and 5),
  started_at timestamptz,
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (owner_id, lesson_id)
);
create trigger lesson_progress_updated before update on public.lesson_progress for each row execute function public.set_updated_at();

create table if not exists public.learning_sessions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  category text not null check (category in ('python', 'ai', 'practice', 'english', 'review', 'other')),
  lesson_id uuid references public.lessons(id) on delete set null,
  course_id uuid references public.courses(id) on delete set null,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  minutes int not null default 0 check (minutes between 0 and 720),
  note text check (char_length(note) <= 2000),
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists learning_sessions_owner_time on public.learning_sessions (owner_id, started_at desc);

create table if not exists public.daily_plans (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  plan_date date not null,
  total_minutes int not null check (total_minutes between 0 and 720),
  is_rest_day boolean not null default false,
  items jsonb not null default '[]'::jsonb,
  source text not null default 'generator' check (source in ('generator', 'compact', 'manual')),
  adjusted_from uuid references public.daily_plans(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, plan_date)
);
create trigger daily_plans_updated before update on public.daily_plans for each row execute function public.set_updated_at();

create table if not exists public.daily_reviews (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  review_date date not null,
  minutes_studied int not null default 0,
  completed_items int not null default 0,
  planned_items int not null default 0,
  summary text,
  checkpoint_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, review_date)
);
create trigger daily_reviews_updated before update on public.daily_reviews for each row execute function public.set_updated_at();

create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  content text not null default '' check (char_length(content) <= 200000),
  course_id uuid references public.courses(id) on delete set null,
  lesson_id uuid references public.lessons(id) on delete set null,
  source_message_id uuid,
  author text not null default 'owner' check (author in ('owner', 'claude', 'gpt')),
  tags text[] not null default '{}',
  fts tsvector generated always as (to_tsvector('simple', coalesce(title, '') || ' ' || coalesce(content, ''))) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists notes_owner on public.notes (owner_id, updated_at desc);
create index if not exists notes_fts on public.notes using gin (fts);
create trigger notes_updated before update on public.notes for each row execute function public.set_updated_at();

create table if not exists public.vocabulary (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  term text not null check (char_length(term) between 1 and 120),
  translation_az text not null check (char_length(translation_az) between 1 and 200),
  pronunciation text check (char_length(pronunciation) <= 120),
  definition text check (char_length(definition) <= 1000),
  example_en text check (char_length(example_en) <= 500),
  example_az text check (char_length(example_az) <= 500),
  course_id uuid references public.courses(id) on delete set null,
  lesson_id uuid references public.lessons(id) on delete set null,
  difficulty int not null default 2 check (difficulty between 1 and 5),
  status text not null default 'new' check (status in ('new', 'learning', 'review', 'learned')),
  times_forgotten int not null default 0,
  source text not null default 'owner' check (source in ('owner', 'starter', 'claude', 'gpt', 'compact')),
  fts tsvector generated always as (to_tsvector('simple', coalesce(term, '') || ' ' || coalesce(translation_az, '') || ' ' || coalesce(definition, ''))) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists vocabulary_owner_term on public.vocabulary (owner_id, lower(term));
create index if not exists vocabulary_fts on public.vocabulary using gin (fts);
create trigger vocabulary_updated before update on public.vocabulary for each row execute function public.set_updated_at();

create table if not exists public.flashcards (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  vocabulary_id uuid references public.vocabulary(id) on delete cascade,
  front text not null check (char_length(front) between 1 and 1000),
  back text not null check (char_length(back) between 1 and 2000),
  deck text not null default 'general' check (char_length(deck) <= 60),
  ease numeric(4,2) not null default 2.5 check (ease between 1.3 and 3.0),
  interval_days int not null default 0 check (interval_days >= 0),
  repetitions int not null default 0,
  lapses int not null default 0,
  due_at timestamptz not null default now(),
  last_reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists flashcards_vocab on public.flashcards (owner_id, vocabulary_id) where vocabulary_id is not null;
create index if not exists flashcards_due on public.flashcards (owner_id, due_at);
create trigger flashcards_updated before update on public.flashcards for each row execute function public.set_updated_at();

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  flashcard_id uuid not null references public.flashcards(id) on delete cascade,
  grade int not null check (grade between 0 and 5),
  mode text not null default 'flashcard' check (mode in ('flashcard', 'word_test', 'cloze', 'translation', 'sentence')),
  reviewed_at timestamptz not null default now(),
  prev_interval int,
  new_interval int
);
create index if not exists reviews_owner_time on public.reviews (owner_id, reviewed_at desc);

create table if not exists public.quizzes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  topic text,
  course_id uuid references public.courses(id) on delete set null,
  lesson_id uuid references public.lessons(id) on delete set null,
  questions jsonb not null default '[]'::jsonb check (jsonb_typeof(questions) = 'array'),
  author text not null default 'owner' check (author in ('owner', 'claude', 'gpt', 'starter')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger quizzes_updated before update on public.quizzes for each row execute function public.set_updated_at();

create table if not exists public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  quiz_id uuid not null references public.quizzes(id) on delete cascade,
  answers jsonb not null default '[]'::jsonb,
  score int not null check (score >= 0),
  max_score int not null check (max_score > 0),
  topic text,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists quiz_attempts_owner on public.quiz_attempts (owner_id, created_at desc);

create table if not exists public.exercises (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  description text not null default '' check (char_length(description) <= 20000),
  topic text,
  difficulty int not null default 1 check (difficulty between 1 and 5),
  course_id uuid references public.courses(id) on delete set null,
  lesson_id uuid references public.lessons(id) on delete set null,
  source_message_id uuid,
  is_official_assignment boolean not null default false,
  status text not null default 'open' check (status in ('open', 'in_progress', 'done', 'skipped')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists exercises_owner on public.exercises (owner_id, status);
create trigger exercises_updated before update on public.exercises for each row execute function public.set_updated_at();

create table if not exists public.exercise_results (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  exercise_id uuid not null references public.exercises(id) on delete cascade,
  submission text check (char_length(submission) <= 50000),
  feedback text,
  score int check (score between 0 and 100),
  created_at timestamptz not null default now()
);

create table if not exists public.certificates (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 200),
  institution text not null,
  course_id uuid references public.courses(id) on delete set null,
  kind text not null default 'certificate' check (kind in ('certificate', 'badge', 'paid_verified', 'course_access_only')),
  requirements text,
  verification_url text check (verification_url is null or verification_url ~ '^https://'),
  credential_id text check (char_length(credential_id) <= 200),
  file_path text,
  completed_on date,
  linkedin_info text,
  cv_info text,
  status text not null default 'planned' check (status in ('planned', 'in_progress', 'earned', 'expired')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status <> 'earned' or completed_on is not null)
);
create trigger certificates_updated before update on public.certificates for each row execute function public.set_updated_at();

create table if not exists public.portfolio_projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  slug text not null check (slug ~ '^[a-z0-9-]{2,64}$'),
  title text not null,
  month int check (month between 1 and 6),
  goal text,
  skills text[] not null default '{}',
  milestones jsonb not null default '[]'::jsonb,
  repo_url text check (repo_url is null or repo_url ~ '^https://'),
  demo_url text check (demo_url is null or demo_url ~ '^https://'),
  status text not null default 'planned' check (status in ('planned', 'in_progress', 'done', 'paused')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, slug)
);
create trigger portfolio_projects_updated before update on public.portfolio_projects for each row execute function public.set_updated_at();
