const PRACTICE: Record<string,string[]> = {
  "cs50p": [
    "https://cs50.harvard.edu/python/psets/0/",
    "https://cs50.harvard.edu/python/psets/1/",
    "https://cs50.harvard.edu/python/psets/2/",
    "https://cs50.harvard.edu/python/psets/3/",
    "https://cs50.harvard.edu/python/psets/4/",
    "https://cs50.harvard.edu/python/psets/5/",
    "https://cs50.harvard.edu/python/psets/6/",
    "https://cs50.harvard.edu/python/psets/7/",
    "https://cs50.harvard.edu/python/psets/8/"
  ],
  "cs50x": [
    "https://cs50.harvard.edu/x/psets/0/",
    "https://cs50.harvard.edu/x/psets/1/",
    "https://cs50.harvard.edu/x/psets/2/",
    "https://cs50.harvard.edu/x/psets/3/",
    "https://cs50.harvard.edu/x/psets/4/",
    "https://cs50.harvard.edu/x/psets/5/",
    "https://cs50.harvard.edu/x/psets/6/",
    "https://cs50.harvard.edu/x/psets/7/",
    "https://cs50.harvard.edu/x/psets/8/",
    "https://cs50.harvard.edu/x/psets/9/"
  ],
  "cs50ai": [
    "https://cs50.harvard.edu/ai/projects/0/",
    "https://cs50.harvard.edu/ai/projects/1/",
    "https://cs50.harvard.edu/ai/projects/2/",
    "https://cs50.harvard.edu/ai/projects/3/",
    "https://cs50.harvard.edu/ai/projects/4/",
    "https://cs50.harvard.edu/ai/projects/5/",
    "https://cs50.harvard.edu/ai/projects/6/"
  ],
  "cs50sql": [
    "https://cs50.harvard.edu/sql/psets/0/",
    "https://cs50.harvard.edu/sql/psets/1/",
    "https://cs50.harvard.edu/sql/psets/2/",
    "https://cs50.harvard.edu/sql/psets/3/",
    "https://cs50.harvard.edu/sql/psets/4/",
    "https://cs50.harvard.edu/sql/psets/5/",
    "https://cs50.harvard.edu/sql/psets/6/"
  ],
  "cs50web": [
    "https://cs50.harvard.edu/web/projects/0/",
    "https://cs50.harvard.edu/web/projects/0/",
    "https://cs50.harvard.edu/web/projects/0/",
    "https://cs50.harvard.edu/web/projects/1/",
    "https://cs50.harvard.edu/web/projects/2/",
    "https://cs50.harvard.edu/web/projects/3/",
    "https://cs50.harvard.edu/web/projects/3/",
    "https://cs50.harvard.edu/web/projects/4/"
  ]
};

export function studyCategory(slug:string) {
  if(slug.startsWith("fcc-english-")) return "english";
  if(["cs50p","cs50x","cs50web","cs50sql","fcc-relational-db"].includes(slug)) return "python";
  return "ai";
}

export function practiceLink(slug:string,position:number) {
  return PRACTICE[slug]?.[position-1];
}

export function credentialPages(slug:string, url:string, terms:string|null) {
  if(slug==="kaggle-learn") return ["python","pandas","data-visualization"].map(p=>"https://www.kaggle.com/learn/"+p);
  if(slug==="hf-agents" || slug.startsWith("fcc-") || slug.startsWith("anthropic-")) return [url];
  return [terms?.match(/https:\/\/[^\s;]+/)?.[0] ?? url];
}
