// SM-2 preview (same formula as public.review_flashcard) used to show the next interval on the buttons.
export interface CardState { ease: number; interval_days: number; repetitions: number }
export function nextInterval(c: CardState, grade: number): { interval: number; ease: number; repetitions: number } {
  const ease = Math.max(1.3, Math.min(3.0, c.ease + (0.1 - (5 - grade) * (0.08 + (5 - grade) * 0.02))));
  if (grade < 3) return { interval: 1, ease, repetitions: 0 };
  const reps = c.repetitions + 1;
  const interval = reps === 1 ? 1 : reps === 2 ? 6 : Math.max(1, Math.round(c.interval_days * ease));
  return { interval, ease, repetitions: reps };
}
export function clozeSentence(sentence: string, term: string): string | null {
  const re = new RegExp(`\\b${term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
  return re.test(sentence) ? sentence.replace(re, "_____") : null;
}
export function normalizeAnswer(s: string): string {
  return s.trim().toLowerCase().replace(/[.,!?;:"'()]/g, "").replace(/\s+/g, " ");
}
