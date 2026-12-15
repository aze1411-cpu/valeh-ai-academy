# Davam nöqtəsi

Yenilənib: 2026-12-15 axşam. Əvvəlki qeydlər (Codex auditi) [INDEPENDENT_AUDIT.md](INDEPENDENT_AUDIT.md) faylındadır.

## Hazırkı vəziyyət
- Canlı baza `rzuyhszgeipizwnbsfrf`: miqrasiyalar 1–16 tətbiq olunub. Biznes layihəsi `kwjgvycrwhnhzlfvutqg` toxunulmayıb.
- Edge: agent-api v4, github-webhook v2, bridge v2 (main ilə eyni kod).
- Sayt: https://aze1411-cpu.github.io/valeh-ai-academy/ (GitHub Actions ilə Pages).
- **Claude yalnız Claude Pro abunəliyi ilə** (sahibin qərarı, 2026-12-15). API açarı və API trigger tokeni yoxdur. Scheduled task “Valeh AI Academy · Claude Pro” (`trig_011CbBSy42mcHDZEysk9pu63`) növbəni poll edir. Köhnə “Valeh AI Academy agent” (`trig_019QZbGHyxs5d5BwcqUAPsTm`, API rejimi) söndürülüb.
- Testlər və canlı nəticələr: [TEST_REPORT.md](TEST_REPORT.md).

## Sahib gözləyir
1. Ayarlar → **Claude açarı yarat** → açarı Default bulud mühitinə network secret kimi əlavə et (`X-Academy-Poll-Key`, host `rzuyhszgeipizwnbsfrf.supabase.co`). Addımlar: [OWNER_FINAL_ACTIONS.md](OWNER_FINAL_ACTIONS.md).
2. Bundan sonra real Claude sınağı (Run now) və vaxt cədvəli seçimi.
3. İstəyə bağlı: GPT Work və Google Drive (NOT CONFIGURED).

## Növbəti sessiya üçün
- Əvvəl `claude_poll_status` (sahib kimi) və ya Ayarlardakı “Claude son yoxlama” sahəsinə bax.
- Açarı heç vaxt oxuma, çap etmə, prompta yazma.
- Yeni-thread açan scheduled task-ı bu alətlərlə dəyişmək olmur: dəyişiklik üçün yenisini yarat, köhnəsini söndür.
