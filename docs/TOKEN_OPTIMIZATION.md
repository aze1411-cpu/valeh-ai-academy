# Token optimallaşdırma

- Minimum kontekst: `build_agent_context` büdcəsi (12 000 simvol; “Token qənaəti” rejimində 4 000) və bölmə payları.
- Mövzu yaddaşı: compact yaddaş + checkpoint bootstrap; bütün tarixçə göndərilmir.
- Eyni URL təkrar araşdırılmır: `source_documents.normalized_url` (YouTube → `youtube:<id>`), analiz keşlənir və kontekstə “cached_sources” kimi verilir; chat bunu istifadəçiyə də göstərir.
- Adi istək bir agentə gedir. Tanınmış tək dərs linki və BOTH ardıcıl işləyir.
- Lazımsız subagent / paralel agent yoxdur.
- Deterministik checkpoint ödənişsizdir. Semantik xülasə yalnız ayrıca seçimlə abunə limiti istifadə edir.
- Composer-də təxmini token sayı (≈4 simvol = 1 token) göstərilir. **Real kvota göstərilmir** — provayderlər bunu API ilə vermir; saxta göstərici yoxdur.
- Lokal limit saatda 60 yeni iş, 25 göndəriş / agent və maksimum 100 aktiv işdir. Provayderin faktiki limiti UNKNOWN.
