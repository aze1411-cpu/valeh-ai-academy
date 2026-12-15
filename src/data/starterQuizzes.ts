import type { QuizQuestion } from "../lib/types";
// Original practice questions (not CS50 problem sets). They test concepts, not official assignments.
export const STARTER_QUIZZES: Array<{ title: string; topic: string; questions: QuizQuestion[] }> = [
  {
    title: "Python əsasları — Functions & Variables", topic: "python-week0",
    questions: [
      { q: "print(\"Salam\" + \" \" + \"Valeh\") nə çap edir?", options: ["Salam Valeh", "SalamValeh", "Xəta verir", "\"Salam\" \"Valeh\""], answer: 0, explanation: "+ operatoru sətirləri birləşdirir (concatenation); ortadakı \" \" boşluq verir.", topic: "strings" },
      { q: "input() funksiyası hansı tipdə dəyər qaytarır?", options: ["int", "str", "float", "bool"], answer: 1, explanation: "input() həmişə str (string) qaytarır; ədəd lazımdırsa int() ilə çevirmək lazımdır.", topic: "types" },
      { q: "def hello(name): ... — burada name nədir?", options: ["argument", "parameter", "return value", "module"], answer: 1, explanation: "Funksiya təyinindəki ad parameter-dir; çağırışda ötürülən dəyər argument-dir.", topic: "functions" },
      { q: "round(3.14159, 2) nəticəsi?", options: ["3.14", "3.1", "3", "3.142"], answer: 0, explanation: "İkinci arqument onluq rəqəm sayıdır.", topic: "numbers" },
      { q: "Funksiyada return yazılmayıbsa nə qaytarılır?", options: ["0", "\"\"", "None", "Xəta"], answer: 2, explanation: "Python-da return olmayan funksiya None qaytarır.", topic: "functions" },
      { q: "\"  salam  \".strip() nəticəsi?", options: ["\"salam\"", "\"  salam\"", "\"salam  \"", "\"SALAM\""], answer: 0, explanation: "strip() hər iki tərəfdəki boşluqları silir.", topic: "strings" },
    ],
  },
  {
    title: "Conditionals & Loops", topic: "python-week1-2",
    questions: [
      { q: "x = 7 olduqda: if x > 5 and x < 10 nə qaytarır?", options: ["True", "False", "None", "Xəta"], answer: 0, explanation: "Hər iki şərt doğrudur.", topic: "conditionals" },
      { q: "for i in range(3): print(i) — neçə sətir çap olunur?", options: ["2", "3", "4", "0"], answer: 1, explanation: "range(3) → 0, 1, 2.", topic: "loops" },
      { q: "while True dövründən çıxmaq üçün hansı açar söz istifadə olunur?", options: ["stop", "exit", "break", "continue"], answer: 2, explanation: "break dövrü dayandırır; continue növbəti iterasiyaya keçir.", topic: "loops" },
      { q: "match ifadəsində 'case _:' nəyi bildirir?", options: ["Heç nə", "Default (digər bütün hallar)", "Xəta", "Boş sətir"], answer: 1, explanation: "_ joker kimi bütün qalan halları tutur.", topic: "conditionals" },
      { q: "x % 2 == 0 nəyi yoxlayır?", options: ["x müsbətdir", "x cütdür", "x təkdir", "x 2-yə bərabərdir"], answer: 1, explanation: "% qalığı verir; qalıq 0-dırsa ədəd cütdür.", topic: "operators" },
    ],
  },
  {
    title: "Texniki ingilis dili — AI terminləri", topic: "english-ai",
    questions: [
      { q: "\"hallucination\" AI kontekstində nə deməkdir?", options: ["Sürətli cavab", "Əminliklə verilən yanlış cavab", "Şəkil yaratmaq", "Model öyrətmə"], answer: 1, topic: "english" },
      { q: "\"context window\" nədir?", options: ["Brauzer pəncərəsi", "Modelin bir dəfəyə nəzərə ala bildiyi mətn həcmi", "Kod redaktoru", "Proqram menyusu"], answer: 1, topic: "english" },
      { q: "\"inference\" sözünün mənası?", options: ["Öyrətmə", "Öyrədilmiş modeldən cavab almaq", "Məlumat silmək", "Kod yazmaq"], answer: 1, topic: "english" },
      { q: "\"tool calling\" nədir?", options: ["Telefon zəngi", "Modelin funksiya/alət çağırmağı istəməsi", "Alət satmaq", "Kodun silinməsi"], answer: 1, topic: "english" },
    ],
  },
];
