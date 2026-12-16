# Davam nöqtəsi · 16 dekabr 2026

[Buraxılış və canlı yoxlama qeydi](https://github.com/aze1411-cpu/valeh-ai-academy/pull/3) · [Yekun audit](FINAL_AUDIT.md) · [Sayt](https://aze1411-cpu.github.io/valeh-ai-academy/)

- #2 birləşdirilib. Kataloq yeniləməsini yenidən işə salma. #3 üçün gözlənilən vəziyyət 27 kurs, 282 modul, 835 qeyd, boş kurs 0. Tətbiq sübutlarını PR təsviri və Academy miqrasiya tarixçəsi ilə tutuşdur. Eyni testləri, sertifikat hədəflərini və layihələri təkrar yaratma.
- 1–20 miqrasiyaları əvvəlki buraxılışa aiddir. agent-api v5, bridge v4 və github-webhook v3 aktivdir. GPT Work canlı testini bu sessiyada keçdi. [AI_BRIDGE](AI_BRIDGE.md) təlimatlarını saxla. Claude Pro yalnız Dərs rejimi → Run now ilə işləyir. Ödənişli API və avtomatik Claude cədvəli yoxdur.
- İrəliləyişi şəxsi bazadan oxu. Bugünkü planı Gündəlik dərslər bölməsində qur. Praktika tamamlanmadan dərsi, layihəni və sertifikatı hazır kimi işarələmə. Dərsin rəsmi proqramı ilə əlavə oxunu fərqləndir.
- Sonrakı işdə istifadəçi sualını birbaşa həll et. Yalnız dəyişən mənbəni və təsirlənən hissəni təkrar yoxla.

## Əvvəlki buraxılışların tarixçəsi

Yenilənib: 2026-12-15, 22:55 Bakı. Miqrasiyalar 1–17 canlı, agent-api v5. Əvvəlki qeydlər (Codex auditi) [INDEPENDENT_AUDIT.md](INDEPENDENT_AUDIT.md) faylındadır.

## Hazırkı vəziyyət
- Canlı baza `rzuyhszgeipizwnbsfrf`: miqrasiyalar 1–17 tətbiq olunub. Biznes layihəsi `kwjgvycrwhnhzlfvutqg` toxunulmayıb.
- Edge: agent-api v5, github-webhook v2, bridge v2 (main ilə eyni kod).
- Sayt: https://aze1411-cpu.github.io/valeh-ai-academy/ (GitHub Actions ilə Pages).
- **Claude yalnız Claude Pro abunəliyi ilə** (sahibin qərarı, 2026-12-15). API açarı və API trigger tokeni yoxdur. Aktiv: “Valeh AI Academy · Dərs rejimi” (`trig_01Rs9XGtU4W9EKtZFva848rE`). Söndürülüb: “Valeh AI Academy · Claude Pro” (`trig_011CbBSy42mcHDZEysk9pu63`), “Valeh AI Academy agent” (`trig_019QZbGHyxs5d5BwcqUAPsTm`, API rejimi).
- Testlər və canlı nəticələr: [TEST_REPORT.md](TEST_REPORT.md).

## Vəziyyət (22:52 Bakı)
1. Claude Pro polling real sınağı PASS, inteqrasiya VERIFIED. Açar Default mühitində network secret kimidir (sahib əlavə edib).
2. Sahibin qərarı: Claude yalnız dərs zamanı işləyir. “Valeh AI Academy · Dərs rejimi” (`trig_01Rs9XGtU4W9EKtZFva848rE`, cron yoxdur) → Run now; dərs rejimi canlı sınaqdan keçib. Yeni-thread tapşırığı bu alətlərlə dəyişdirilmir: dəyişiklik üçün yenisini yarat, köhnəsini söndür.
3. GPT Work: VERIFIED and automatic. ChatGPT event-triggered task "Academy draft PR replies" answered PR #4 in 46 s with no manual step (2026-12-15 20:52 UTC); webhook accepted; github-webhook v3 closed the PR. Fallback: `Run` in the ChatGPT Work chat. Google Drive: NOT CONFIGURED.

## Növbəti sessiya üçün
- Əvvəl `claude_poll_status` (sahib kimi) və ya Ayarlardakı “Claude son yoxlama” sahəsinə bax.
- Açarı heç vaxt oxuma, çap etmə, prompta yazma.
- Yeni-thread açan scheduled task-ı bu alətlərlə dəyişmək olmur: dəyişiklik üçün yenisini yarat, köhnəsini söndür.

- 2026-12-16: Owner AI tutor instructions, two fields in Settings: profiles.gpt_instructions and profiles.claude_instructions, ≤1500 chars each (migrations 18+19 live). build_agent_context sends each agent only its own text as context.owner.instructions: GPT via bridge v3, Claude via study-mode task trig_01Rs9XGtU4W9EKtZFva848rE (old trig_012x7Hhty8RqwTiTkzZWuGX1 switched off).
- 2026-12-16 01:30 Baku: BOTH Lecture 0 attempt 1 FAIL (GPT BLOCKED: request/lesson sat in Data). Fixed: bridge v4 writes request, lesson, topic and official links into the task section; migration 20: an agent BLOCKED answer no longer downgrades a VERIFIED channel (only FAILED does); GPT restored to VERIFIED. Retry PASS 01:32 Baku: GPT notes (PR #7, auto-closed) then Claude tutor on top of them. Compact + GPT AI summary LIVE PASS 01:38 Baku (checkpoint v1, PR #8). All planned live tests done; only optional Google Drive (NOT CONFIGURED) and Pro-only leaked-password protection remain.
