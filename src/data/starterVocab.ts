// Starter technical vocabulary (EN → AZ). Pronunciation is a simple Azerbaijani-letter approximation.
// Format: term | translation_az | pronunciation | definition (EN, simple) | example_en | example_az | difficulty
const RAW = `
function|funksiya|fánkşın|A named block of code that does one job.|The function returns the sum.|Funksiya cəmi qaytarır.|1
variable|dəyişən|véəriəbl|A name that stores a value.|The variable x holds 5.|x dəyişəni 5 saxlayır.|1
argument|arqument|árgyumənt|A value you pass into a function.|Pass the name as an argument.|Adı arqument kimi ötür.|1
parameter|parametr|pərémitər|A name in the function definition that receives a value.|The function has one parameter.|Funksiyanın bir parametri var.|2
return value|qaytarılan dəyər|ritörn vélyu|The result a function gives back.|Check the return value.|Qaytarılan dəyəri yoxla.|1
string|sətir (mətn)|strinq|Text data in quotes.|"hello" is a string.|"hello" bir sətirdir.|1
integer|tam ədəd|íntecər|A whole number.|5 is an integer.|5 tam ədəddir.|1
float|kəsr ədəd|flout|A number with a decimal point.|3.14 is a float.|3.14 kəsr ədəddir.|1
boolean|məntiqi dəyər|búliən|True or False.|The result is a boolean.|Nəticə məntiqi dəyərdir.|1
conditional|şərt operatoru|kəndíşınl|Code that runs only if something is true.|Use a conditional to check age.|Yaşı yoxlamaq üçün şərt yaz.|1
loop|dövr|luup|Code that repeats.|The loop runs ten times.|Dövr on dəfə işləyir.|1
list|siyahı|list|An ordered collection of items.|Add the item to the list.|Elementi siyahıya əlavə et.|1
dictionary|lüğət (dict)|díkşənəri|A collection of key–value pairs.|Look up the key in the dictionary.|Açarı lüğətdə axtar.|2
exception|istisna (xəta)|iksépşın|An error that happens while the program runs.|Catch the exception with try.|İstisnanı try ilə tut.|2
syntax error|sintaksis xətası|síntəks érror|Code written in a way Python cannot read.|A missing colon causes a syntax error.|Əskik iki nöqtə sintaksis xətası yaradır.|2
debugging|xəta axtarışı|dibáqinq|Finding and fixing bugs.|Debugging takes patience.|Xəta axtarışı səbir tələb edir.|2
library|kitabxana|láybrəri|Reusable code you can import.|Import the random library.|random kitabxanasını import et.|1
module|modul|mócul|A Python file you can import.|Each file is a module.|Hər fayl bir moduldur.|2
unit test|vahid test|yúnit test|A small test for one piece of code.|Write a unit test for the function.|Funksiya üçün vahid test yaz.|2
regular expression|müntəzəm ifadə (regex)|réqyulər ikspréşın|A pattern for matching text.|Validate the email with a regular expression.|Email-i regex ilə yoxla.|3
class|sinif|klas|A blueprint for creating objects.|Define a Student class.|Student sinfi təyin et.|2
object|obyekt|óbcekt|An instance of a class.|Each student is an object.|Hər tələbə bir obyektdir.|2
method|metod|méthəd|A function that belongs to an object.|Call the upper method.|upper metodunu çağır.|2
attribute|atribut|étribyut|A value stored on an object.|name is an attribute of the student.|name tələbənin atributudur.|2
API|tətbiq proqram interfeysi|ey-pi-ay|A way for programs to talk to each other.|The app calls a weather API.|Tətbiq hava API-sinə sorğu göndərir.|2
request|sorğu|rikvést|A message sent to a server.|Send a GET request.|GET sorğusu göndər.|2
response|cavab|rispóns|What the server sends back.|The response is JSON.|Cavab JSON formatındadır.|2
JSON|JSON (məlumat formatı)|ceysın|A text format for structured data.|Parse the JSON response.|JSON cavabını parse et.|2
repository|depo (repo)|ripózitori|A project folder tracked by Git.|Push the code to the repository.|Kodu depoya push et.|2
commit|commit (qeyd)|kəmít|A saved snapshot of changes in Git.|Write a clear commit message.|Aydın commit mesajı yaz.|2
branch|budaq|brenç|A separate line of work in Git.|Create a new branch for the feature.|Yeni funksiya üçün budaq yarat.|2
pull request|birləşdirmə sorğusu (PR)|pul rikvést|A request to merge changes.|Open a pull request for review.|Yoxlama üçün PR aç.|2
artificial intelligence|süni intellekt|artifíşəl intélicəns|Computer systems that do tasks needing human-like thinking.|Artificial intelligence can summarize text.|Süni intellekt mətni xülasə edə bilir.|1
machine learning|maşın öyrənməsi|məşín lörninq|Learning patterns from data instead of fixed rules.|Machine learning needs data.|Maşın öyrənməsi məlumat tələb edir.|2
model|model|módl|A trained system that makes predictions.|The model predicts the price.|Model qiyməti proqnozlaşdırır.|1
dataset|məlumat toplusu|déytəset|A collection of data examples.|Split the dataset into train and test.|Məlumat toplusunu train və test-ə böl.|2
training|öyrətmə|tréyninq|The process of teaching a model with data.|Training took two hours.|Öyrətmə iki saat çəkdi.|2
inference|nəticə çıxarma (inference)|ínfərəns|Using a trained model to get answers.|Inference is faster than training.|Inference öyrətmədən sürətlidir.|3
prompt|prompt (sorğu mətni)|prompt|The instruction you give to an AI model.|Write a clear prompt.|Aydın prompt yaz.|1
token|token|tóukən|A small piece of text a language model reads.|The prompt has 500 tokens.|Promptda 500 token var.|2
context window|kontekst pəncərəsi|kóntekst víndou|How much text a model can consider at once.|The context window is limited.|Kontekst pəncərəsi məhduddur.|3
hallucination|halüsinasiya (uydurma cavab)|həlusinéyşın|A confident but false answer from an AI.|Check sources to catch hallucinations.|Uydurmaları tutmaq üçün mənbəni yoxla.|2
large language model|böyük dil modeli (LLM)|larc léngvic módl|A model trained on lots of text to generate language.|Claude is a large language model.|Claude böyük dil modelidir.|2
embedding|vektor təsviri (embedding)|imbédinq|A list of numbers that represents meaning.|Similar sentences have close embeddings.|Oxşar cümlələrin embedding-ləri yaxındır.|3
fine-tuning|əlavə öyrətmə (fine-tuning)|fayn-tyuninq|Training a pre-trained model further on new data.|Fine-tuning adapts the model.|Fine-tuning modeli uyğunlaşdırır.|3
agent|agent|éycənt|An AI system that plans and uses tools to reach a goal.|The agent calls a search tool.|Agent axtarış alətini çağırır.|2
tool calling|alət çağırışı|tuul kóolinq|When a model asks to run a function or tool.|Tool calling lets the model fetch data.|Alət çağırışı modelə məlumat almağa imkan verir.|3
retrieval|axtarıb tapma (retrieval)|ritrívəl|Finding relevant information to give the model.|Retrieval adds context from documents.|Retrieval sənədlərdən kontekst əlavə edir.|3
evaluation|qiymətləndirmə|ivəlyuéyşın|Measuring how well a model or system works.|Run an evaluation on 50 questions.|50 sual üzrə qiymətləndirmə apar.|2
accuracy|dəqiqlik|ékyurəsi|Share of correct predictions.|Accuracy is 90 percent.|Dəqiqlik 90 faizdir.|2
overfitting|həddən artıq uyğunlaşma|óuvərfitinq|When a model memorizes training data and fails on new data.|Overfitting hurts test results.|Həddən artıq uyğunlaşma test nəticəsini pisləşdirir.|3
neural network|neyron şəbəkə|nyúrəl nétvörk|A model made of layers of connected units.|The neural network has three layers.|Neyron şəbəkənin üç qatı var.|3
transformer|transformer|trensfórmər|The neural network design used by modern LLMs.|Transformers use attention.|Transformer-lər attention istifadə edir.|3
database|verilənlər bazası|déytəbeys|An organized store of data.|Save the result in the database.|Nəticəni bazada saxla.|1
query|sorğu (query)|kvíri|A request for data from a database.|Write a SQL query.|SQL sorğusu yaz.|2
table|cədvəl|teybl|Rows and columns of data in a database.|The table has five columns.|Cədvəlin beş sütunu var.|1
automation|avtomatlaşdırma|otəméyşın|Making a task run without manual work.|Automation saves time.|Avtomatlaşdırma vaxta qənaət edir.|1
workflow|iş axını|vörkflou|A sequence of steps to finish a task.|The workflow sends a report daily.|İş axını hər gün hesabat göndərir.|2
deployment|yerləşdirmə (deploy)|diplóymənt|Putting software online for use.|The deployment finished successfully.|Deploy uğurla bitdi.|2
`;
export interface StarterTerm { term: string; translation_az: string; pronunciation: string; definition: string; example_en: string; example_az: string; difficulty: number }
export const STARTER_VOCAB: StarterTerm[] = RAW.trim().split("\n").map((l) => {
  const [term, translation_az, pronunciation, definition, example_en, example_az, d] = l.split("|");
  return { term, translation_az, pronunciation, definition, example_en, example_az, difficulty: Number(d) || 2 };
});
