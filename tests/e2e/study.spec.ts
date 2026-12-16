import { test, expect } from "@playwright/test";
import {mockSupabase} from "./mock";
test("course filters to official player, practice and progress",async({page})=>{
  const state=await mockSupabase(page,{tables:{lessons:[{id:"l1",owner_id:null,position:1,module_id:null,course_id:"c0000000-0000-4000-8000-000000000001",title:"Lecture Zero",youtube_id:"JP7ITIXGpHk",notes_url:"https://cs50.harvard.edu/python/notes/0/",video_url:"https://www.youtube.com/watch?v=JP7ITIXGpHk"}]}});
  await page.route("https://www.youtube-nocookie.com/**",r=>r.fulfill({body:""}));
  await page.goto("./#/courses");
  const course=page.getByRole("link",{name:/Introduction to Programming/});
  await expect(course).toBeVisible();
  await page.getByLabel("Ay filtri").selectOption("optional");
  await expect(course).toHaveCount(0);
  await page.getByLabel("Ay filtri").selectOption("core");
  await page.getByLabel("Kurs axtarışı").fill("Harvard");
  await course.click();
  await page.getByRole("link",{name:"Lecture Zero"}).click();
  await expect(page.locator("iframe")).toHaveAttribute("src",/embed\/JP7ITIXGpHk/);
  await expect(page.getByRole("link",{name:"Rəsmi praktika"})).toHaveAttribute("href","https://cs50.harvard.edu/python/psets/0/");
  await page.getByRole("button",{name:/Dərsə başla/}).click();
  await expect.poll(()=>state.inserts.find(x=>x.table==="learning_sessions")?.body).toMatchObject({category:"python",lesson_id:"l1"});
});
test("day, portfolio and career checks do not claim achievement",async({page})=>{
  const state=await mockSupabase(page);
  await page.goto("./#/daily");
  await page.getByRole("button",{name:"Plan qur"}).click();
  await expect.poll(()=>state.rpcCalls.some(x=>x.name==="generate_daily_plan")).toBeTruthy();
  await page.goto("./#/projects");
  await page.getByText(/Applied AI Engineer · 0\/3/).click();
  await expect(page.getByText("Hələ sübut linkli təqdimat yoxdur.").first()).toBeVisible();
  await page.getByRole("button",{name:"6 layihəni əlavə et"}).click();
  await expect.poll(()=>state.inserts.find(x=>x.table==="portfolio_projects")?.body).toHaveLength(6);
  await page.goto("./#/certificates");
  await expect(page.getByText("CV və LinkedIn üçün sertifikatlar")).toBeVisible();
  await page.goto("./#/stats");
  await expect(page.getByText(/AI · hədəf 45%/)).toBeVisible();
});
test("incorrect answer creates review and shows explanation",async({page})=>{
  const state=await mockSupabase(page,{tables:{quizzes:[{id:"q1",title:"Sample",topic:"SQL",author:"owner",questions:[{q:"Select a query",answer:0,options:["SELECT","JSON"],explanation:"Query explanation"}]}]}});
  await page.goto("./#/exams");
  await page.getByRole("button",{name:"Başla",exact:true}).click();
  await page.getByRole("button",{name:"JSON",exact:true}).click();
  await expect(page.getByText(/Query explanation/)).toBeVisible();
  await page.getByRole("button",{name:"Nəticəni saxla"}).click();
  await expect.poll(()=>state.inserts.find(x=>x.table==="memory_entries")?.body).toMatchObject({kind:"weak_topic"});
});

test("archive integrity, project rubric and credential evidence guard",async({page})=>{
  const state=await mockSupabase(page,{tables:{
    portfolio_projects:[{id:"p1",slug:"p1-cli-assistant",title:"P1",month:1,skills:["Python"],milestones:[{title:"Input",done:false}],status:"planned"}],
    certificates:[{id:"c1",name:"Study target",institution:"School",status:"planned",kind:"certificate"}]
  }});
  await page.goto("./#/archive");
  await page.getByRole("button",{name:"Bütövlük yoxlaması"}).click();
  await expect(page.getByText(/2 mesaj yoxlandı/)).toBeVisible();
  await page.goto("./#/projects");
  await page.getByText("Qəbul meyarları və müsahibə").click();
  await expect(page.getByText(/Boş giriş/)).toBeVisible();
  await expect(page.locator('option[value="done"]')).toBeDisabled();
  await page.getByRole("button",{name:"Input",exact:true}).click();
  await expect.poll(()=>state.inserts.some(i=>i.table==="portfolio_projects")).toBe(true);
  await page.goto("./#/certificates");
  await page.getByText("Study target").click();
  await page.locator("select").filter({has:page.locator('option[value="earned"]')}).selectOption("earned");
  await page.getByRole("button",{name:"Saxla",exact:true}).click();
  await expect(page.getByText(/Rəsmi sübut əlavə et/)).toBeVisible();
  expect(state.inserts.some(i=>i.table==="certificates")).toBe(false);
});
