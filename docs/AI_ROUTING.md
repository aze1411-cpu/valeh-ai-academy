# AI Routing — hansı agent nə edir

Rejimlər: **AUTO / GPT Work / Claude / BOTH**. AUTO model çağırmadan, açar sözlərlə seçir (`src/lib/router.ts`, unit testlərlə).

| Agent | Rollar (role_hint) |
|---|---|
| GPT Work | research, video_sources, notes_az, translation, documents, planning, certificates, stats_review |
| Claude | tutor, code, practice, exam_simulation, error_review, english_practice |

- AUTO: GPT qaydalarına uyğunluq Claude-dan çoxdursa → GPT; əks halda → Claude (defolt: tutor).
- BOTH: iki tapşırıq eyni `group_id` ilə; GPT material/araşdırma, Claude öyrətmə/məşq. Kontekstdə `both_mode` partnyorun rolunu göstərir ki, iş təkrarlanmasın.
- Adi tapşırıq üçün paralel agent işə salınmır; yalnız BOTH-da iki agent.
- Claude modeli (Sonnet / Opus) scheduled task-ın öz ayarında seçilir; saytda saxta model seçicisi yoxdur. Tövsiyə: adi tapşırıqlar Sonnet, mürəkkəb planlama Opus (Pro planında mövcud olan qədər).
- Akademik dürüstlük filtri göndərmədən əvvəl işləyir (`src/lib/academic.ts`).
