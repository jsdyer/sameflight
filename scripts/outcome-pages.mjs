// Render from the same decision model as the interactive explorer.
import {readFileSync, mkdirSync, writeFileSync} from "node:fs";
import {join} from "node:path";
import {pathToFileURL} from "node:url";

const stage=process.argv[2], folder=join(stage,"departures");
const {airports,carriers,official,outcomeSummary,outcomeLabel,controlLabel} =
  await import(pathToFileURL(join(stage,"model.mjs")));
const read=path=>JSON.parse(readFileSync(path,"utf8"));
const data=read(process.argv[3]);
const currentKeys=new Set(read(join(stage,"departures.json")).departures.map(f=>f.key));
const esc=value=>String(value).replaceAll("&","&amp;").replaceAll("<","&lt;")
  .replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#39;");
const link=(href,text)=>`<a href="${esc(href)}">${esc(text)}</a>`;
const date=d=>new Intl.DateTimeFormat("en-CA",{year:"numeric",month:"long",day:"numeric",timeZone:"UTC"}).format(new Date(d+"T00:00:00Z"));
const links=[];
for(const f of data.departures){
  const {cases}=f;
  const summary=outcomeSummary(cases);
  const route=(airports[f.from]||f.from)+" to "+(airports[f.to]||f.to);
  const title=(carriers[f.carrier]||f.carrier)+" "+f.flight+" · "+route+" · "+date(f.date);
  const canonical="https://coolcode.ca/sameflight/departures/"+f.page+"/";
  const description=summary.headline+" Read the "+f.count+" decisions for "+f.flight+" from "+route+" on "+date(f.date)+" and check the Canadian Transportation Agency records.";
  const cards=cases.map(c=>{
    const url=new URL(official("",""));
    url.searchParams.set("decisionNumber",c.id);
    const items=c.items.map(r=>`<div class="decision-item">
      <strong>${esc(outcomeLabel(r.statement))}</strong>
      <p>${esc(r.issue)} · Completed ${esc(date(r.date))}</p>
      ${r.control?`<p>Agency classification · ${esc(controlLabel(r.control))}</p>`:""}
      ${r.rows>1?`<p class="repeat">${r.rows} rows share these public details. The table does not explain the repetition.</p>`:""}
      </div>`).join("");
    return `<article><h3>${link(url.href,c.id+" ↗")}</h3>${items}</article>`;
  }).join("");
  const html=`<!doctype html><html lang="en-CA"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} complaint outcomes · Same Flight</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${canonical}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${canonical}"><meta property="og:type" content="article">
<link rel="icon" type="image/svg+xml" href="../../mark.svg"><link rel="stylesheet" href="../../style.css">
<script defer src="/assets/tool-metrics.js" referrerpolicy="no-referrer"></script></head>
<body><header><div class="top"><a href="/">CoolCode</a><a href="../../">Same Flight</a><a href="../">All years</a></div>
<h1>${esc(title)}</h1><p>Published complaint outcomes · ${esc(f.from)} to ${esc(f.to)}</p></header>
<main><section class="answer"><h2>${esc(summary.headline)}</h2>
${summary.notes.map(n=>"<p>"+esc(n)+"</p>").join("")}
<p class="meta">These outcomes apply to this departure. The public table does not give full reasons, passenger counts, award amounts or proof of payment.</p></section>
<p class="refs">${link("../../#cabin="+f.page+"&show=1","Explore the decisions by plane")}${currentKeys.has(f.key)?link("../../#"+encodeURIComponent(f.key),"See this departure in the current collection"):""}${link(official(f.flight,f.date),"Official CTA results ↗")}${link(official(f.flight,f.date,true),"Agency JSON ↗")}</p>
<section class="decisions"><h2>Decisions for this departure</h2>
<p>Each number opens the agency table. A decision can include several outcomes. The dates below show when the agency completed the decisions.</p>
${cards}</section>
<h2>Source and coverage</h2><p>This report preserves the Canadian Transportation Agency’s public entries for this departure from the reporting window of ${date(data.start)} through ${date(data.end)}. We retrieved the table on ${date(data.retrieved)}. The current agency listing can change as the reporting window advances.</p>
<p><a href="../">Explore other departures</a> · <a href="https://github.com/jsdyer/sameflight">Source and methods</a></p></main><footer>By Jeffrey Dyer</footer></body></html>`;
  mkdirSync(join(folder,f.page));
  writeFileSync(join(folder,f.page,"index.html"),html);
  links.push(`<li>${link("./"+f.page+"/",title)} · ${esc(summary.headline)}</li>`);
}
process.stdout.write(links.join(""));
