# Memory Engine

Üç səviyyə (`memory_entries.tier`): **working** (agent cavablarından yeni terminlər/anlayışlar), **compact** (gün sonu sıxılmış faktlar, unikal başlıq), **long_term** (sahibin qaldırdığı vacib biliklər).

Qaydalar:
- Orijinal mesajlar **dəyişməz**: `messages` UPDATE (məzmun/rol/agent) və DELETE trigger-lə bloklanır; hər mesajın `content_sha256` hash-i var. Yeganə istisna: sahibin `delete_my_data('HAMISINI SIL')` əmri.
- Xülasələr ayrıca saxlanılır; `memory_sources` hər yaddaş qeydinin/checkpoint-in hansı mesajdan və ya mesaj aralığından yarandığını göstərir.
- Agent konteksti (`build_agent_context`): büdcə (defolt 12 000 simvol, token qənaəti rejimində 4 000) daxilində — son checkpoint bootstrap (25%), agentin öz xülasəsi (15%), compact yaddaş (top 15 / 6), son mesajlar (≤35%), FTS ilə əlaqəli köhnə mesajlar (top 5 / 2, başqa söhbətlərdən), dərs məlumatı, keşlənmiş mənbə analizləri. Bütün tarixçə heç vaxt göndərilmir.
- Axtarış: PostgreSQL full-text search (`simple` konfiqurasiya, ödənişli embedding yoxdur). `search_memory()` mesaj, konspekt, sözlük və yaddaşda axtarır.
- Versiyalama: `memory_entries.version`, `memory_checkpoints.version` (sahib başına artan).
- Export/restore: `docs/BACKUP_RESTORE.md`. İstifadəçi bütün məlumatını silə bilər.
- Mükəmməl yaddaş vəd edilmir: büdcədən kənar köhnə detallar kontekstə düşməyə bilər. Xarici ChatGPT/Claude söhbətləri avtomatik arxivə düşmür.
- Test (SQL): “ZEBRA4711” faktı yeni sessiyada FTS ilə tapılır; son mesajlar toplu yüklənmir; büdcə 12 000-i keçmir.
