# Backup və bərpa (BACKUP / RESTORE)

- **BACKUP** (komanda və ya Ayarlar → BACKUP): bütün şəxsi cədvəllər (28 cədvəl: söhbətlər, mesajlar, konspektlər, sözlük, flashcard, testlər, yaddaş, checkpoint-lər, tapşırıqlar…) JSON faylına, oxunaqlı hissə Markdown faylına yazılır.
- Fayl `format: valeh-ai-academy-backup`, `version: 1`, server **manifesti** (`backup_manifest()`: hər cədvəlin sayı + arxiv hash-i) və `tables` blokunun **SHA-256** cəmini saxlayır. Yükləmədən sonra brauzer sayları manifestlə müqayisə edir; uyğun gəlməsə xəbərdarlıq edir.
- **Bərpa** (Ayarlar → Bərpa et): 1) SHA-256 yoxlanılır, 2) `restore_backup()` hər mesajın `content_sha256`-sını yoxlayır — bir dənə də uyğunsuzluq olsa **heç nə bərpa olunmur** (22023), 3) sətirlər `owner_id = auth.uid()` ilə yazılır (başqasının adına yazmaq mümkün deyil), 4) `on conflict do nothing` — təkrar bərpa dublikat yaratmır.
- Test: `supabase/tests/10_security_and_engine.sql` — backup → sil → bərpa → saylar və arxiv hash-i eynidir; dəyişdirilmiş backup rədd edilir.
- Saxlama: faylı Google Drive-da “Valeh AI Academy/Backups” qovluğunda saxlayın (avtomatik Drive yazısı NOT CONFIGURED).
- Fayllar (storage-dakı əlavələr) backup-a daxil deyil — yalnız metadata (`attachments`). Vacib PDF-ləri ayrıca saxlayın.
