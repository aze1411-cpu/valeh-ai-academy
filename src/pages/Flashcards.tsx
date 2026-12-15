import { RotateCcw, Volume2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Button, Card, Empty, ErrorState, Input, Loading, PageHeader, cx, toast } from "../components/ui";
import { clozeSentence, nextInterval, normalizeAnswer } from "../lib/srs";
import { humanError, supabase } from "../lib/supabase";
import type { Flashcard, Vocab } from "../lib/types";
import { useAsync } from "../state/useAsync";
import { speak } from "./Vocabulary";

type Mode = "flashcard" | "word_test" | "cloze" | "translation" | "sentence";
const MODES: Array<[Mode, string]> = [["flashcard", "Flashcard"], ["word_test", "Söz testi"], ["cloze", "Boşluq doldur"], ["translation", "Tərcümə"], ["sentence", "Cümlə qur"]];
type Card2 = Flashcard & { vocab: Vocab | null };

function shuffle<T>(a: T[]): T[] { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; }

export default function Flashcards() {
  const [mode, setMode] = useState<Mode>("flashcard");
  const [idx, setIdx] = useState(0);
  const [flip, setFlip] = useState(false);
  const [answer, setAnswer] = useState("");
  const [checked, setChecked] = useState<null | boolean>(null);
  const [built, setBuilt] = useState<string[]>([]);
  const [doneCount, setDoneCount] = useState(0);
  const { data, error, loading, reload } = useAsync(async () => {
    const [c, v] = await Promise.all([
      supabase.from("flashcards").select("*").lte("due_at", new Date().toISOString()).order("due_at").limit(100),
      supabase.from("vocabulary").select("*").limit(2000),
    ]);
    for(const response of [c, v]) if(response.error) throw response.error;
    const vocab = (v.data ?? []) as Vocab[];
    return { cards: (c.data as Flashcard[]).map((x) => ({ ...x, vocab: vocab.find((y) => y.id === x.vocabulary_id) ?? null })) as Card2[], vocab };
  }, []);

  const cards = useMemo(() => {
    const all = data?.cards ?? [];
    if (mode === "cloze") return all.filter((c) => c.vocab?.example_en && clozeSentence(c.vocab.example_en, c.vocab.term));
    if (mode === "sentence") return all.filter((c) => (c.vocab?.example_en ?? "").split(" ").length >= 3);
    return all;
  }, [data, mode]);
  const card = cards[idx];
  const options = useMemo(() => {
    if (!card || !data) return [];
    const others = shuffle(data.vocab.filter((v) => v.id !== card.vocabulary_id)).slice(0, 3).map((v) => v.translation_az);
    return shuffle([card.back, ...others]);
  }, [card, data]);
  const pieces = useMemo(() => (card?.vocab?.example_en ? shuffle(card.vocab.example_en.replace(/[.!?]$/, "").split(/\s+/)) : []), [card]);

  const reset = () => { setFlip(false); setAnswer(""); setChecked(null); setBuilt([]); };
  const grade = async (g: number) => {
    if (!card) return;
    const { error } = await supabase.rpc("review_flashcard", { p_flashcard_id: card.id, p_grade: g, p_mode: mode });
    if (error) return toast(humanError(error), "err");
    setDoneCount((n) => n + 1); reset();
    if (idx + 1 >= cards.length) void reload().then(() => setIdx(0)); else setIdx(idx + 1);
  };
  const check = (ok: boolean) => setChecked(ok);

  return (
    <div className="mx-auto max-w-3xl p-4 sm:p-6">
      <PageHeader title="Flashcards" en="Spaced repetition (SM-2)" desc="Təkrar vaxtı gələn kartlar. Qiymət növbəti təkrarın tarixini müəyyən edir." />
      <div className="mb-4 flex flex-wrap gap-1" role="group" aria-label="Kart rejimi">{MODES.map(([k, v]) => <Button key={k} aria-pressed={mode===k} size="sm" variant={mode === k ? "primary" : "ghost"} onClick={() => { setMode(k); setIdx(0); reset(); }}>{v}</Button>)}</div>
      {loading && <Loading />}{error && <ErrorState error={error} onRetry={reload} />}
      {data && !card && <Empty title={doneCount ? `Əla! ${doneCount} kart təkrarlandı.` : "Hazırda təkrar gözləyən kart yoxdur"} hint={<>Yeni kart üçün <Link className="text-accent-600 underline" to="/vocabulary">Sözlük</Link> bölməsinə termin əlavə edin.{mode === "cloze" || mode === "sentence" ? " Bu rejim üçün kartın EN nümunə cümləsi olmalıdır." : ""}</>} />}
      {card && (
        <Card className="p-6">
          <div className="mb-4 flex justify-between text-xs text-zinc-500"><span>{idx + 1} / {cards.length}</span><span>interval: {card.interval_days} gün · ease {Number(card.ease).toFixed(2)}</span></div>
          {mode === "flashcard" && (
            <>
              <button onClick={() => setFlip(!flip)} className="grid min-h-[180px] w-full place-items-center rounded-xl bg-zinc-50 p-6 text-center dark:bg-zinc-950" aria-label="Kartı çevir">
                <div><div className="text-2xl font-semibold">{flip ? card.back : card.front}</div>{flip && card.vocab?.example_en && <div className="mt-3 text-sm text-zinc-500">{card.vocab.example_en}<br />{card.vocab.example_az}</div>}{!flip && card.vocab?.pronunciation && <div className="mt-2 text-sm text-zinc-500">/{card.vocab.pronunciation}/</div>}</div>
              </button>
              <div className="mt-3 flex justify-center"><Button size="sm" variant="ghost" onClick={() => speak(card.front)}><Volume2 className="h-4 w-4" />Səsləndir</Button></div>
            </>
          )}
          {mode === "word_test" && (
            <div><div className="mb-4 text-center text-2xl font-semibold">{card.front}</div>
              <div className="grid gap-2 sm:grid-cols-2">{options.map((o) => <button key={o} disabled={checked !== null} onClick={() => { setAnswer(o); check(o === card.back); }} className={cx("rounded-lg border px-3 py-2.5 text-left text-sm", checked !== null && o === card.back ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-500/10" : checked === false && o === answer ? "border-red-500 bg-red-50 dark:bg-red-500/10" : "border-zinc-200 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900")}>{o}</button>)}</div></div>
          )}
          {mode === "cloze" && card.vocab?.example_en && (
            <div><div className="mb-2 text-lg">{clozeSentence(card.vocab.example_en, card.vocab.term)}</div><div className="mb-3 text-sm text-zinc-500">İpucu: {card.back}</div>
              <form onSubmit={(e) => { e.preventDefault(); check(normalizeAnswer(answer) === normalizeAnswer(card.vocab!.term)); }} className="flex gap-2"><Input value={answer} onChange={(e) => setAnswer(e.target.value)} aria-label="Cavab" disabled={checked !== null} /><Button type="submit" disabled={checked !== null}>Yoxla</Button></form></div>
          )}
          {mode === "translation" && (
            <div><div className="mb-3 text-center text-2xl font-semibold">{card.back}</div><div className="mb-3 text-center text-sm text-zinc-500">İngiliscə yazın</div>
              <form onSubmit={(e) => { e.preventDefault(); check(normalizeAnswer(answer) === normalizeAnswer(card.front)); }} className="flex gap-2"><Input value={answer} onChange={(e) => setAnswer(e.target.value)} aria-label="Cavab" disabled={checked !== null} /><Button type="submit" disabled={checked !== null}>Yoxla</Button></form></div>
          )}
          {mode === "sentence" && card.vocab?.example_en && (
            <div><div className="mb-2 text-sm text-zinc-500">{card.vocab.example_az ?? "Cümləni düzgün qaydada qurun"}</div>
              <div className="mb-3 min-h-[44px] rounded-lg border border-dashed border-zinc-300 p-2 dark:border-zinc-700">{built.join(" ")}</div>
              <div className="flex flex-wrap gap-1.5">{pieces.map((p, i) => <button key={i} disabled={built.length > pieces.length || checked !== null} onClick={() => setBuilt([...built, p])} className="rounded-md bg-zinc-100 px-2 py-1 text-sm hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700">{p}</button>)}</div>
              <div className="mt-3 flex gap-2"><Button size="sm" variant="ghost" onClick={() => setBuilt([])}><RotateCcw className="h-3.5 w-3.5" />Sıfırla</Button><Button size="sm" disabled={checked !== null || !built.length} onClick={() => check(normalizeAnswer(built.join(" ")) === normalizeAnswer(card.vocab!.example_en!))}>Yoxla</Button></div></div>
          )}
          {checked !== null && <div role="status" className={cx("mt-4 rounded-lg px-3 py-2 text-sm", checked ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200" : "bg-red-50 text-red-800 dark:bg-red-950/40 dark:text-red-200")}>{checked ? "Düzdür!" : <>Səhv. Düzgün: <b>{mode === "translation" ? card.front : mode === "cloze" ? card.vocab?.term : mode === "sentence" ? card.vocab?.example_en : card.back}</b></>}</div>}
          {(mode === "flashcard" ? flip : checked !== null) && (
            <div className="mt-5 grid grid-cols-4 gap-2">
              {[[1, "Unutdum"], [3, "Çətin"], [4, "Yaxşı"], [5, "Asan"]].map(([g, l]) => {
                const n = nextInterval({ ease: Number(card.ease), interval_days: card.interval_days, repetitions: card.repetitions }, g as number);
                const disabled = mode !== "flashcard" && ((checked === false && (g as number) > 2) || (checked === true && (g as number) < 3));
                return <Button key={g} variant={g === 1 ? "danger" : g === 4 ? "primary" : "secondary"} disabled={disabled} onClick={() => void grade(g as number)} className="flex-col !h-auto py-2"><span>{l}</span><span className="text-[10px] opacity-75">{n.interval} gün</span></Button>;
              })}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
