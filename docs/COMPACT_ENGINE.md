# Compact Engine — “GÜNÜ BİTİR — COMPACT & SAVE”

`compact_day(p_run_type 'day_end'|'compact_now')` — bir tranzaksiyada 15 addım:
1 aktiv tapşırıqlar yoxlanılır · 2 yeni dispatch dayandırılır (compact_in_progress) · 3 yarımçıq işlər siyahısı · 4 arxiv bütövlüyü (SHA-256) · 5 GPT xülasəsi · 6 Claude xülasəsi · 7 vahid checkpoint · 8 yeni terminlər → sözlük + flashcard · 9 imtahan nəticələri · 10 zəif mövzular → compact yaddaş · 11 bitməmiş dərslər · 12 sabahın planı (`generate_daily_plan(+1)`) · 13 yaddaş versiyası · 14 bootstrap konteksti · 15 növbəti günə hazır.

- **İdempotent**: açar = girişlərin barmaq izi (`fp:<sha256>`); dəyişiklik yoxdursa eyni nəticə qaytarılır, ikinci checkpoint yaranmır.
- **Status**: VERIFIED (hamısı OK) / PARTIAL (məs. işləyən agent tapşırığı var — gün “bağlandı” sayılmır) / BLOCKED.
- **Native /compact**: `NOT_AVAILABLE` — ChatGPT/Claude söhbətləri üçün rəsmi compact API yoxdur; bu açıq göstərilir. Xülasələr deterministikdir (model çağırışı yoxdur, token sərf olunmur) və “(deterministic, no model call)” ilə işarələnir.
- **COMPACT NOW**: istənilən vaxt eyni mexanizm (`compact_now`).
- Yeni sessiya (`new_session`) son checkpoint-in bootstrap kontekstindən başlayır, yaddaş silinmir.
