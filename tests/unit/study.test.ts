import {it,expect} from "vitest";
import {studyCategory,practiceLink,credentialPages} from "../../src/lib/study";
import {LABS,ready} from "../../src/data/practice";
import {CERT_CATALOG} from "../../src/data/certificates";
it("separates subject minutes",()=>{
 expect(["fcc-english-b1","cs50sql","hf-mcp"].map(studyCategory)).toEqual(["english","python","ai"]);
});
it("links assessed sets, without fabricating extra sets",()=>{
 expect(practiceLink("cs50sql",7)).toContain("psets/6");
 expect(practiceLink("cs50p",10)).toBeUndefined();
 expect(practiceLink("cs50web",9)).toBeUndefined();
});
it("tracks Kaggle credentials individually",()=>{
 expect(new Set(CERT_CATALOG.map(x=>x.name)).size).toBe(15);
 expect(credentialPages("kaggle-learn","",null)).toHaveLength(3);
});
it("requires evidence before presentation",()=>{
 expect(LABS).toHaveLength(6);
 for(const l of LABS){expect(l.weeks).toHaveLength(4);expect(l.checks).toHaveLength(3)}
 expect(ready({milestones:[{done:true}],repo_url:null,demo_url:null})).toBe(false);
});
