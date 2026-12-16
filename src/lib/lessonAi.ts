import { dispatchTasks } from "./actions";
import { routeMessage, type Mode } from "./router";
import { supabase } from "./supabase";
import type { Course, Lesson } from "./types";

export type LessonAction = "gpt_material" | "claude_tutor" | "both" | "claude_exam" | "gpt_terms";

export function lessonPrompt(action: LessonAction, lesson: Lesson, course: Pick<Course, "title" | "slug"> | null): { mode: Mode; text: string } {
  const src = [lesson.video_url && `Video: ${lesson.video_url}`, lesson.notes_url && `Rəsmi qeydlər (notes): ${lesson.notes_url}`, lesson.transcript_url && `Rəsmi transkript: ${lesson.transcript_url}`].filter(Boolean).join("\n");
  const head = `Kurs: ${course?.title ?? "—"}\nDərs: ${lesson.title}\n${lesson.topic ?? ""}\n${src}\nAZ dilində izah et. EN terminə tələffüz, tərcümə və nümunə əlavə et. Yalnız oxuduğun mənbəyə istinad et. Səhv etdiyim hissəni yeni müstəqil məşqlə yoxla.`;
  const honesty = course?.slug?.startsWith("cs50") ? "\nCS50 akademik dürüstlük: rəsmi problem set / final project həllini yazma; lazım olsa https://cs50.ai/ tövsiyə et." : "";
  switch (action) {
    case "gpt_material":
      return { mode: "GPT", text: `${head}\n\nBu dərs üçün material hazırla (konspekt):\n1) Qısa məlumat (nə öyrədilir)\n2) Mövzulara bölgü — vaxt kodları (timestamp) YALNIZ mənbədə varsa; uydurma\n3) Azərbaycan dilində konspekt\n4) İngilis dilində əsas anlayışlar + AZ tərcümə + tələffüz\n5) Sadə nümunələr və izahlı kod nümunələri\n6) 8–12 flashcard (EN termin → AZ izah)\n7) 5 təkrar sualı\n8) Mənbə istinadları (link)\nMüəllif hüququna hörmət et: uzun hissələri hərfi köçürmə, yalnız qısa sitat.${honesty}` };
    case "gpt_terms":
      return { mode: "GPT", text: `${head}\n\nBu dərsin 10–15 texniki ingilis terminini çıxar: termin, AZ tərcümə, tələffüz, sadə EN izah, EN nümunə, AZ nümunə.` };
    case "claude_tutor":
      return { mode: "CLAUDE", text: `${head}\n\nMəni bu dərs üzrə öyrət (tutor rejimi): hər dəfə YALNIZ BİR sual ver, cavabımı gözlə, səhvimi sadə dildə izah et, sonra növbəti suala keç. Sonda müstəqil (rəsmi tapşırıqdan fərqli) bir praktiki məşq ver.${honesty}` };
    case "claude_exam":
      return { mode: "CLAUDE", text: `${head}\n\nBu dərs üzrə imtahan simulyasiyası et: 5 sual, bir-bir ver, hər cavabı 0–2 bal ilə qiymətləndir, sonda zəif mövzularımı yaz.${honesty}` };
    case "both":
      return { mode: "BOTH", text: `${head}\n\nGPT: dərsin AZ konspektini, EN terminlərini və mənbə linklərini hazırla. Claude: həmin mövzunu bir-bir suallarla öyrət və praktiki məşq ver. Bir-birinizin işini təkrarlamayın.${honesty}` };
  }
}

/** Opens (or reuses) the lesson's conversation and sends a prepared request through the same queue as chat. */
export async function sendLessonAction(action: LessonAction, lesson: Lesson, course: Pick<Course, "title" | "slug"> | null): Promise<{ conversationId: string; note: string }> {
  const { data: existing } = await supabase.from("conversations").select("id").eq("lesson_id", lesson.id).is("archived_at", null).order("created_at", { ascending: false }).limit(1).maybeSingle();
  let convId = existing?.id as string | undefined;
  if (!convId) {
    const { data, error } = await supabase.from("conversations").insert({ title: `Dərs: ${lesson.title}`.slice(0, 200), course_id: lesson.course_id, lesson_id: lesson.id }).select("id").single();
    if (error) throw error;
    convId = data.id as string;
  }
  const p = lessonPrompt(action, lesson, course);
  const r = routeMessage(p.text, p.mode);
  const {data,error} = action==="both" || action==="gpt_material" ? await supabase.rpc("enqueue_learning",{
    p_conversation_id:convId,p_content:p.text,p_url:lesson.video_url??lesson.notes_url,p_lesson_id:lesson.id,p_both:action==="both",
  }) : await supabase.rpc("enqueue_message", {
    p_conversation_id: convId, p_content: p.text, p_mode: p.mode, p_agents: r.agents, p_route_reason: `lesson:${action}`,
    p_client_msg_id: crypto.randomUUID(), p_role_hints: r.roleHints, p_metadata: { lesson_id: lesson.id, lesson_action: action },
  });
  if (error) throw error;
  if(data.duplicate) return {conversationId:data.conversation_id??convId,note:"Əvvəlki dərs açıldı. Təkrar AI çağırışı edilmədi."};
  const d = await dispatchTasks((data as { task_ids: string[] }).task_ids ?? []);
  return { conversationId: convId, note: d.note };
}
