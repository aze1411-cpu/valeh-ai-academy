# AI Routing — hansı agent nə edir

Rejimlər: **AUTO / GPT Work / Claude / BOTH**. AUTO model çağırmadan, açar sözlərlə seçir (`src/lib/router.ts`, unit testlərlə).

| Agent | Rollar (role_hint) |
|---|---|
| GPT Work | research, video_sources, notes_az, translation, documents, planning, certificates, stats_review |
| Claude | tutor, code, practice, exam_simulation, error_review, english_practice |

- AUTO Azərbaycan dilində sadələşdirilmiş yazını da qiymətləndirir. Tək tanınmış video və kurs URL-i ardıcıl dərs axınına keçir.
- BOTH eyni qrupda GPT nəticəsini gözləyir. Claude yalnız qəbul edilmiş materialla izah və məşq hazırlayır. Detallar [AI_BRIDGE](AI_BRIDGE.md) sənədindədir.
- Claude modeli (Sonnet / Opus) scheduled task-ın öz ayarında seçilir; saytda saxta model seçicisi yoxdur. Tövsiyə: adi tapşırıqlar Sonnet, mürəkkəb planlama Opus (Pro planında mövcud olan qədər).
- Akademik dürüstlük filtri göndərmədən əvvəl işləyir (`src/lib/academic.ts`).
