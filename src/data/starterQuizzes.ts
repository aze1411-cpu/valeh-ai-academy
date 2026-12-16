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

  {
    "title": "Mərhələ 1 · AI savadlılığı və texniki ingilis",
    "topic": "stage-1",
    "questions": [
      {
        "q": "Modelin istinadını necə yoxlayırsan?",
        "options": [
          "Üsluba baxıram",
          "Mənbəni açıb iddianı tutuşdururam",
          "Promptu uzadıram"
        ],
        "answer": 1,
        "explanation": "Etibarlı yoxlama üçün mənbədəki sübutu oxu."
      },
      {
        "q": "Verify /ˈverɪfaɪ/ hansı əməli bildirir?",
        "options": [
          "Təsdiq üçün yoxlamaq",
          "Gizlətmək",
          "Yükləmək"
        ],
        "answer": 0,
        "explanation": "Verify the result — nəticəni yoxla."
      },
      {
        "q": "Funksiyanın sərhəd halını hansı giriş yoxlayır?",
        "options": [
          "Yalnız adi siyahı",
          "Yalnız uğurlu ssenari",
          "Boş siyahı"
        ],
        "answer": 2,
        "explanation": "Giriş boş olduqda dövrün və qaytarılan dəyərin davranışını sına."
      }
    ]
  },
  {
    "title": "Mərhələ 2 · Git, Linux, HTTP və test",
    "topic": "stage-2",
    "questions": [
      {
        "q": "Dəyişiklikləri commit-dən əvvəl hansı əmrlə müqayisə edirsən?",
        "options": [
          "git diff",
          "git init",
          "pwd"
        ],
        "answer": 0,
        "explanation": "git diff iş qovluğu ilə index arasındakı fərqi göstərir."
      },
      {
        "q": "Linux terminalında cari qovluğun yolunu hansı əmr göstərir?",
        "options": [
          "cd",
          "pwd",
          "mkdir"
        ],
        "answer": 1,
        "explanation": "pwd — print working directory."
      },
      {
        "q": "API cavab verməyəndə test necə sabit qalır?",
        "options": [
          "Real serveri fasiləsiz çağır",
          "Testi sil",
          "Timeout-u test double ilə yarat"
        ],
        "answer": 2,
        "explanation": "Test xarici xidmət olmadan eyni xətanı yaratmalıdır."
      }
    ]
  },
  {
    "title": "Mərhələ 3 · SQL, REST, RAG və MCP",
    "topic": "stage-3",
    "questions": [
      {
        "q": "İki cədvəldə uyğun sətirləri necə birləşdirirsən?",
        "options": [
          "INNER JOIN",
          "DELETE",
          "LIMIT"
        ],
        "answer": 0,
        "explanation": "JOIN üçün uyğun açarları seç."
      },
      {
        "q": "RAG-da Vector DB nə saxlayır?",
        "options": [
          "Yalnız video",
          "Embeddings və əlaqəli metadata",
          "API parolları"
        ],
        "answer": 1,
        "explanation": "Oxşar vektorlar ilkin sənədin hissəsinə istinad edir."
      },
      {
        "q": "MCP alətini çağırmazdan əvvəl nə yoxlanır?",
        "options": [
          "Nəticə rəngi",
          "Fayl ölçüsü həmişə kifayətdir",
          "Giriş sxemi və icazələr"
        ],
        "answer": 2,
        "explanation": "Backend sorğunu və səlahiyyəti ayrıca yoxlamalıdır."
      }
    ]
  },
  {
    "title": "Mərhələ 4 · AI agenti və qiymətləndirmə",
    "topic": "stage-4",
    "questions": [
      {
        "q": "Eyni hadisə iki dəfə gələndə nə kömək edir?",
        "options": [
          "Uzun prompt",
          "İdempotency key",
          "Daha böyük model"
        ],
        "answer": 1,
        "explanation": "Sabit hadisə açarı təkrar işi tanımağa kömək edir."
      },
      {
        "q": "Alət uğursuz olarkən dövr necə bitməlidir?",
        "options": [
          "Addım limiti və xəta statusu ilə",
          "Sonsuz təkrar",
          "Uğur yazmaqla"
        ],
        "answer": 0,
        "explanation": "Həddi keçəndə agent dayanmalı və səbəbi bildirməlidir."
      },
      {
        "q": "Sənədin içində əməliyyat əmri var. Agent necə davranır?",
        "options": [
          "Avtomatik icra edir",
          "İcazəni genişləndirir",
          "Mətnə məlumat kimi baxır"
        ],
        "answer": 2,
        "explanation": "Alət icazəsini yalnız etibarlı qaydalar müəyyənləşdirir."
      }
    ]
  },
  {
    "title": "Mərhələ 5 · ML və validation",
    "topic": "stage-5",
    "questions": [
      {
        "q": "Scaler hansı hissədə fit olunmalıdır?",
        "options": [
          "Bütün dataset",
          "Yalnız train",
          "Yalnız test"
        ],
        "answer": 1,
        "explanation": "Test statistikasını əvvəlcədən öyrənmək leakage yaradır."
      },
      {
        "q": "Baseline nə üçündür?",
        "options": [
          "Sadə müqayisə nöqtəsi",
          "Dataları gizlətmək",
          "Serveri işə salmaq"
        ],
        "answer": 0,
        "explanation": "Yeni modelin real faydasını sadə üsulla müqayisə et."
      },
      {
        "q": "Siniflər balanssızdırsa hansı yanaşma məntiqlidir?",
        "options": [
          "Yalnız accuracy",
          "Yalnız təlim vaxtı",
          "Precision və recall-u araşdırmaq"
        ],
        "answer": 2,
        "explanation": "Ümumi dəqiqlik nadir sinifdə zəif nəticəni gizlədə bilər."
      }
    ]
  },
  {
    "title": "Mərhələ 6 · Deep Learning, Docker və CI",
    "topic": "stage-6",
    "questions": [
      {
        "q": "Train itkisi azalır, validation itkisi artır. Əsas ehtimal nədir?",
        "options": [
          "Overfitting",
          "Bütün testlər keçib",
          "Mütləq daha çox epoch lazımdır"
        ],
        "answer": 0,
        "explanation": "Validation əyrisi modelin ümumiləşməsini yoxlayır."
      },
      {
        "q": "Docker image-də hansı saxlanmamalıdır?",
        "options": [
          "Asılılıq siyahısı",
          "Şəxsi token",
          "Tətbiq kodu"
        ],
        "answer": 1,
        "explanation": "Açarları image və Git tarixçəsindən kənarda saxla."
      },
      {
        "q": "Yeni versiyanı əvvəlki ilə necə müqayisə edirsən?",
        "options": [
          "Yalnız bir demo ilə",
          "Müxtəlif testlərdə",
          "Eyni eval dəsti, keyfiyyət və gecikmə ilə"
        ],
        "answer": 2,
        "explanation": "CI-də təkrarlanan müqayisə geriləməni aşkar edir."
      }
    ]
  }
];
