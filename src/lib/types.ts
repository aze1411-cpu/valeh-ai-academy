export type IntegrationStatus = "NOT_CONFIGURED" | "CONFIGURED" | "VERIFIED" | "BLOCKED";
export type TaskStatus = "QUEUED" | "DISPATCHED" | "RUNNING" | "COMPLETED" | "FAILED" | "BLOCKED" | "CANCELLED";

export interface Profile {
  id: string; display_name: string; locale: "az" | "en"; timezone: string; daily_minutes: number;
  theme: "system" | "light" | "dark"; token_saver: boolean; context_budget_chars: number;
  current_month: number; level: string; demo_mode: boolean; gpt_instructions?: string; claude_instructions?: string;
}
export interface Course {
  id: string; owner_id: string | null; slug: string; institution: string; title: string; official_url: string; level: string;
  prerequisites: string | null; duration: string | null; language: string; course_free: string; certificate_type: string;
  certificate_terms: string | null; registration: string | null; has_lessons: boolean; has_practice: boolean;
  roadmap_month: number | null; academic_policy_url: string | null; verified_at: string | null; verification_note: string | null;
}
export interface Lesson {
  source_verified_at?: string|null;
  id: string; owner_id: string | null; course_id: string; module_id: string | null; position: number; title: string; topic: string | null;
  video_url: string | null; youtube_id: string | null; notes_url: string | null; transcript_url: string | null; duration_minutes: number | null;
}
export interface LessonProgress { id: string; lesson_id: string; status: string; percent: number; understanding: number | null; completed_at: string | null; updated_at: string }
export interface Conversation {
  id: string; title: string; course_id: string | null; lesson_id: string | null; topic: string | null; default_mode: string;
  archived_at: string | null; last_message_at: string | null; created_at: string;
}
export interface Message {
  id: string; conversation_id: string; role: "user" | "assistant" | "system"; agent_id: "claude" | "gpt" | null; content: string;
  content_sha256: string; mode: string | null; status: string; task_group_id: string | null; reply_to: string | null;
  metadata: Record<string, unknown>; created_at: string;
}
export interface AgentTask {
  id: string; agent_id: "claude" | "gpt"; conversation_id: string | null; source_message_id: string | null; source_type: string;
  group_id: string | null; mode: string; role_hint: string; route_reason: string | null; status: TaskStatus; status_reason: string | null;
  provider_ref: string | null; dispatch_count: number; dispatched_at: string | null; started_at: string | null; heartbeat_at: string | null;
  finished_at: string | null; created_at: string; context_chars: number | null;
}
export interface Vocab {
  id: string; term: string; translation_az: string; pronunciation: string | null; definition: string | null; example_en: string | null;
  example_az: string | null; course_id: string | null; lesson_id: string | null; difficulty: number; status: string; times_forgotten: number;
  source: string; created_at: string;
}
export interface Flashcard {
  id: string; vocabulary_id: string | null; front: string; back: string; deck: string; ease: number; interval_days: number;
  repetitions: number; lapses: number; due_at: string; last_reviewed_at: string | null;
}
export interface Note { id: string; title: string; content: string; course_id: string | null; lesson_id: string | null; author: string; tags: string[]; created_at: string; updated_at: string }
export interface MemoryEntry {
  id: string; tier: "working" | "compact" | "long_term"; kind: string; title: string; content: string; tags: string[]; importance: number;
  author: string; active: boolean; version: number; checkpoint_id: string | null; created_at: string; updated_at: string;
}
export interface Checkpoint {
  id: string; version: number; kind: string; day: string; status: "VERIFIED" | "PARTIAL" | "BLOCKED"; bootstrap_context: string;
  gpt_summary: string; claude_summary: string; stats: Record<string, unknown>; checks: Record<string, unknown>; message_count: number;
  archive_hash: string | null; created_at: string;
}
export interface PlanItem { id: string; category: string; title: string; minutes: number; done?: boolean; lesson_id?: string | null; url?: string | null; carried?: boolean }
export interface DailyPlan { id: string; plan_date: string; total_minutes: number; is_rest_day: boolean; items: PlanItem[]; source: string; adjusted_from: string | null }
export interface QuizQuestion { q: string; options?: string[]; answer: number | string; explanation?: string; topic?: string }
export interface Quiz { id: string; title: string; topic: string | null; course_id: string | null; lesson_id: string | null; questions: QuizQuestion[]; author: string; created_at: string }
export interface StepResult { step: number; name: string; status: string; detail?: unknown }
