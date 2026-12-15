# Backup və bərpa

**Ayarlar → BACKUP** və ya chat-da **BACKUP** bir ZIP yaradır. Cari limit 100 MiB, hər əlavə 10 MiB-dir. Limit aşılarsa ixrac xəta ilə dayanır. Hissələrə ayırma yoxdur. Arxiv şifrələnmir. Onu şəxsi yerdə saxlayın.

- `database.json` şəxsi təhsil cədvəlləri, mesajlar, nəticələr, yaddaş, mənbələr, kartlar, testlər, dərs irəliləyişi, sertifikatlar və əlaqəli metadatadır. Auth hesabı, sistem konfiqurasiyası, private sxem, integration_settings, API tokenləri və poll açarı ixrac edilmir. Yazışmaya daxil etdiyiniz şəxsi mətn arxivdə qalır.
- `files/<owner>/<file>` sahibin private attachments qovluğundakı faylları, sertifikat PDF-lərini və metadatada göstərilən obyektləri saxlayır. Fayl çatışmırsa uğurlu backup göstərilmir. `export.md` oxumaq üçündür.
- `manifest.json` versiya 2, sahib, JSON, Markdown və hər faylın SHA-256 izləridir. SHA-256 təsadüfi zədələnməni aşkarlayır. Həm məlumatı, həm də manifesti dəyişə bilən şəxsdən qorumaq üçün rəqəmsal imza tələb olunardı. Yalnız öz yaratdığınız arxivi açın.

**Ayarlar → Bərpa et**. Eyni Auth UID və uyğun kataloq tələb olunur. Tətbiq öz sıxılmamış ZIP formatını, fayl yollarını, növləri, ölçüləri, hash-ləri və sahib uyğunluğunu yoxlayır. Eyni fayl yenidən yazılmır. Fərqli fayl eyni yoldadırsa proses dayanır. Mövcud sətirlər dəyişdirilmir. Köhnə aktiv agent işi avtomatik işə düşmür. Köhnə SHA-256-li JSON fiziki faylları bərpa edə bilməz.

Storage ilə SQL ayrı xidmətlərdir. SQL xətasında əvvəl yüklənmiş obyektlər qala bilər. Səbəb aradan qalxdıqdan sonra eyni ZIP-i yenidən seçmək olar. İxrac çoxsaylı sorğudur, dəyişən məlumat üçün tam tranzaksiya snapshot-u deyil. Sakit vaxt seçin. Böyük JSON-a şəbəkə və server ölçü limitləri də tətbiq edilir.

Google Drive aktivləşdirilməyib. [İstəyə bağlı OAuth](OWNER_FINAL_ACTIONS.md) yalnız `drive.file` istəyir. Token brauzer yaddaşında bir yükləmə üçün istifadə olunur, bazaya yazılmır. Bərpa üçün Drive-dan ZIP-i yükləyin. Mövcud ChatGPT Drive qoşması sayta OAuth səlahiyyəti vermir. Pulsuz alternativ lokal ZIP-dir.
