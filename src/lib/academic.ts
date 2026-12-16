// Academic honesty guard (CS50 policy: AI other than CS50's own must not suggest or complete answers to assigned work).
const CS50P_PSET_NAMES = [
  "indoor voice", "playback speed", "making faces", "einstein", "tip calculator",
  "deep thought", "home federal", "file extensions", "math interpreter", "meal time",
  "camelcase", "coke machine", "just setting up my twttr", "vanity plates", "nutrition facts",
  "fuel gauge", "felipe", "grocery list", "outdated", "emojize", "frank, ian", "adieu", "little professor", "bitcoin price index",
  "testing my twttr", "back to the bank", "re-requesting a vanity plate", "refueling",
  "lines of code", "pizza py", "scourgify", "p-shirt", "numb3rs", "watch on youtube", "working 9 to 5",
  "regular, um", "response validation", "seasons of love", "cookie jar", "shirtificate",
];

export interface HonestyCheck {
  flagged: boolean;
  reason?: string;
}

export function checkAcademicHonesty(text: string, courseSlug?: string | null): HonestyCheck {
  const t = text.toLowerCase();
  const asksSolution = /(hell et|hellini|cavabini yaz|həll et|həllini|solve|solution|cavabını yaz|kodunu yaz|write the code|tamamla|complete (my|the))/i.test(t);
  const mentionsPset = /(?:cs50\.harvard\.edu\/[^\s]+\/(?:project|projects)\/|cs50\w*\s+(?:project|layihə)\s*\d+|problem set|pset\s*\d|psets?\/|final project|final layihə|qiymətləndirilən tapşırıq)/i.test(t) || CS50P_PSET_NAMES.some((n) => t.includes(n));
  const cs50 = (courseSlug ?? "").startsWith("cs50") || /cs50/i.test(t);
  if (mentionsPset && (asksSolution || cs50)) {
    return {
      flagged: true,
      reason: "Bu, CS50 rəsmi tapşırığına (problem set / final project) bənzəyir. CS50 akademik dürüstlük qaydasına görə ChatGPT/Claude həll yaza bilməz. Rəsmi köməkçi: https://cs50.ai/ — burada isə anlayışı izah edə və fərqli müstəqil məşq verə bilərik.",
    };
  }
  return { flagged: false };
}
