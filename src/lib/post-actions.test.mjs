import test from "node:test";
import assert from "node:assert/strict";
import { loadActionModule } from "./action-test-loader.mjs";
import { parseContent, readingTime } from "./content-metrics.js";
import { hasImageWithoutAlt } from "./content-validation.js";

function actions(post, tag = {}) {
  const paths = [];
  const mocks = {
    "@/lib/db":{prisma:{post,tag}},
    "next/cache":{revalidatePath:path=>paths.push(path)},
    "next/navigation":{redirect:path=>{throw {digest:"NEXT_REDIRECT",path};}},
    "@/lib/auth":{requireAuth:async()=>{}},
    "@/lib/content-validation":{hasImageWithoutAlt},
    "@/lib/content-metrics":{parseContent,readingTime},
    "@/lib/slug":{slugify:value=>value.toLowerCase().replaceAll(" ","-")},
    "@/lib/action-helpers":{parseCsv:value=>(value||"").split(",").map(s=>s.trim()).filter(Boolean),isRedirectError:e=>e?.digest==="NEXT_REDIRECT",uniqueSlug:async s=>s},
  };
  return {...loadActionModule("../app/actions/posts.ts", mocks),paths};
}
function form(status="published") {
  const data=new FormData();
  data.set("title","Renamed title");data.set("status",status);data.set("content",JSON.stringify({type:"doc",content:[{type:"text",text:"A short article"}]}));
  return data;
}
test("renaming a published post preserves its URL, publication date and recalculates minutes",async()=>{
  let saved;
  const date=new Date("2026-01-01");
  const a=actions({findUnique:async()=>({id:"p",slug:"original-url",status:"published",publishedAt:date}),update:async args=>{saved=args.data;}});
  assert.equal(await a.updatePost("p",form()),undefined);
  assert.equal(saved.slug,"original-url");assert.equal(saved.publishedAt,date);assert.equal(saved.readingTime,1);
  assert.ok(a.paths.includes("/blog/original-url"));assert.ok(a.paths.includes("/sitemap.xml"));
});
test("unpublishing clears publication date and invalidates the public URL",async()=>{
  let saved;
  const a=actions({findUnique:async()=>({slug:"original",status:"published",publishedAt:new Date()}),update:async args=>{saved=args.data;}});
  await a.updatePost("p",form("draft"));assert.equal(saved.publishedAt,null);assert.ok(a.paths.includes("/blog/original"));
});
test("new scheduled saves are rejected before persistence",async()=>{
  const a=actions({findUnique:async()=>({slug:"original",status:"draft"}),update:async()=>assert.fail("unexpected write")});
  assert.match((await a.updatePost("p",form("scheduled"))).error,/Scheduling/);
  assert.match((await a.createPost(form("scheduled"))).error,/Scheduling/);
});
test("preparation failures return form errors and unexpected tag failures aren't swallowed",async t=>{
  t.mock.method(console,"error",()=>{});
  const a=actions({findUnique:async()=>{throw new Error("database unavailable");}});
  assert.match((await a.updatePost("p",form())).error,/Failed to update/);
  const b=actions({create:async()=>assert.fail("unexpected write")},{upsert:async()=>{throw new Error("unavailable");},findUnique:async()=>assert.fail("non-unique error was swallowed")});
  const data=form();data.set("tags","React");
  assert.match((await b.createPost(data)).error,/Failed to create/);
});
