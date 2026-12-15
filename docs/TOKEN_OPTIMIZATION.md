# Token optimallaşdırma

- Minimum kontekst: `build_agent_context` büdcəsi (12 000 simvol; “Token qənaəti” rejimində 4 000) və bölmə payları.
- Mövzu yaddaşı: compact yaddaş + checkpoint bootstrap; bütün tarixçə göndərilmir.
- Eyni URL təkrar araşdırılmır: `source_documents.normalized_url` (YouTube → `youtube:<id>`), analiz keşlənir və kontekstə “cached_sources” kimi verilir; chat bunu istifadəçiyə də göstərir.
- Routing: adi tapşırıq tək agentə; BOTH yalnız istəyəndə və rollar fərqli.
- Lazımsız subagent / paralel agent yoxdur.
- Compact xülasələri model çağırmadan hazırlanır.
- Composer-də təxmini token sayı (≈4 simvol = 1 token) göstərilir. **Real kvota göstərilmir** — provayderlər bunu API ilə vermir; saxta göstərici yoxdur.
- Limitlər: Claude API fire saatda 30, DB səviyyəsində agent başına saatda 25 dispatch, saatda 60 tapşırıq. Limit dolanda tapşırıq QUEUED/BLOCKED qalır, ödənişli rejimə keçid yoxdur.
