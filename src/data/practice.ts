// Independent practice. Never grant a certificate or mastery based on a checklist.
export const LABS = [
  {level:"Beginner",entry:"Terminalı aç, Python faylını işə sal və dəyişənin dəyərini izah et.",
   weeks:["Linux terminalında qovluq yarat, fayl yolunu izah et.","CLI menyusunda yanlış seçimi sına.","Dövr üçün boş siyahı və təkrar giriş nümunəsi qur.","Xətanı tut və bir uğursuz çağırışı izah et."],
   checks:["Əlavə et, siyahını göstər və axtarış et","Boş giriş və naməlum əmr proqramı dayandırmır","Üç sınağı və gözlənilən terminal çıxışını göstər"],
   interview:"Siyahı boş olanda dövr necə işləyir? Funksiyanın girişini və nəticəsini göstər.",
   brief:"Kiçik komanda üçün gündəlik işləri filtr edən oflayn CLI hazırla.",
   links:[["Python CLI","https://docs.python.org/3/library/argparse.html"],["Bash","https://www.gnu.org/software/bash/manual/bash.html"]]},
  {level:"Beginner",entry:"Funksiya, dövr və istisnaları özün tətbiq edə bilirsən.",
   weeks:["GET sorğusunu JSON sxemi ilə yoxla.","Git budağında uğurlu və uğursuz pytest halları yaz.","CSV ixracını UTF-8 ilə sına.","Timeout və boş cavabı test double ilə təkrarla."],
   checks:["Açarsız mənbədən məlumat al və sahələri yoxla","JSON və CSV nəticələrini tutuşdur","Timeout, 404 və pozulmuş JSON üçün testlər keçir"],
   interview:"Server 429 qaytaranda məlumat itkisini və lazımsız sorğuları necə azaldarsan?",
   brief:"Açıq məlumatdan gündəlik CSV hesabatı çıxar. Sınaqda saxlanmış cavab işlət.",
   links:[["Git","https://git-scm.com/book/en/v2"],["Testing · pytest","https://docs.pytest.org/en/stable/getting-started.html"]]},
  {level:"Intermediate",entry:"HTTP, JSON, test və sadə SQL sorğusunu izah edə bilirsən.",
   weeks:["SQLite cədvəlində hissələri və mənbə ID-lərini saxla.","Backend üçün REST API qur və giriş tipini yoxla.","Lokal embeddings və Vector DB ilə ilk üç nəticəni mətn axtarışı ilə müqayisə et.","RAG chatbot üçün sitat və cavabsız sualları sına."],
   checks:["10 açıq sənədi mənbə ID-si ilə indekslə","POST sorğusunda cavabın istinadını və mənbə tapılmadığı halı göstər","10 sual üçün hit@3 hesabla və iki uğursuz nəticəni araşdır"],
   interview:"Mənbə doğrudur, cavab səhvdir. Retrieval və generation mərhələlərini necə ayırarsan?",
   brief:"Açıq FAQ sənədinə əsaslanan dəstək botu üçün mənbəli demo qur.",
   links:[["FastAPI","https://fastapi.tiangolo.com/tutorial/"],["Embeddings","https://www.sbert.net/docs/quickstart.html"],["Qdrant","https://qdrant.tech/documentation/quickstart/"]]},
  {level:"Intermediate",entry:"MCP alətinin sxemini oxuya və REST xətasını testlə təkrarlaya bilirsən.",
   weeks:["Agent üçün alət siyahısı və icazə sərhədi yaz.","İki lokal alətin sxemini yoxla.","Təkrar çağırışları dayandır, insan təsdiqi tələb et.","Evaluation cədvəlində uğursuzluqları təsnif et."],
   checks:["İki alət, addım limiti və dayandırma şərti qur","Yan təsirləri simulyasiya et, icazəsiz əməliyyatı rədd et","10 ssenaridə uğur, yanlış alət və təkrar sayı ver"],
   interview:"Eyni hadisə iki dəfə gəlsə, ikinci icranı necə saxlayarsan?",
   brief:"Süni sorğuları çeşidləyən və göndərmədən cavab qaralaması hazırlayan agent qur.",
   links:[["Agentic RAG","https://huggingface.co/learn/agents-course/en/unit3/agentic-rag/introduction"],["MCP","https://huggingface.co/learn/mcp-course/unit1/introduction"]]},
  {level:"Intermediate",entry:"Python funksiyaları, cədvəllər və orta qiymət anlayışı.",
   weeks:["Sütunları və çatışmayan dəyərləri təsvir et.","Train/test bölgüsündən sonra baseline qur.","Pipeline və cross-validation nəticələrini müqayisə et.","Xəta nümunələrini araşdır və nəticəni təkrar al."],
   checks:["Dataset lisenziyası, hədəf və bölgünü sənədləşdir","Preprocessing yalnız təlim məlumatında öyrədilir","Sabit seed ilə iki modeli eyni metrik üzrə müqayisə et"],
   interview:"Test nəticəsi niyə gözlənilmədən yüksək ola bilər? Leakage nümunəsi ver.",
   brief:"Açıq dataset üçün proqnoz modelinin baseline-dan fərqini hesabatda göstər.",
   links:[["ML yoxlamaları","https://scikit-learn.org/stable/common_pitfalls.html"]]},
  {level:"Advanced",entry:"ML validation, RAG və agent testlərindən real nəticələr göstərə bilirsən.",
   weeks:["Deep Learning modelində overfitting qrafikini şərh et.","Modeli və axtarışı vahid API-yə qoş.","Docker, CI, giriş yoxlaması və məxfi məlumatların qorunmasını sına.","Demo, xərclər, məhdudiyyətlər və bərpa addımlarını sənədləşdir."],
   checks:["Lokal REST servisi ilə model, retrieval və UI-ni birləşdir","Təmiz mühitdə Docker və CI testlərinin çıxışını göstər","Ən azı 20 nümunədə keyfiyyət, gecikmə və uğursuzluq səbəbini ölç"],
   interview:"Yeni versiya gecikməni artırsa, hansı ölçülərə görə geri qaytararsan?",
   brief:"Sınaq məlumatı ilə işləyən AI platformasını təhvil sənədləri ilə təqdim et.",
   links:[["Docker","https://docs.docker.com/get-started/"],["API Security","https://owasp.org/www-project-api-security/"]]}
];

export function ready(p: {milestones: {done:boolean}[], repo_url:string|null, demo_url:string|null}) {
  return p.milestones.length>0 && p.milestones.every(x=>x.done) && !!p.repo_url?.startsWith("https://github.com/") && !!p.demo_url?.startsWith("https://");
}
