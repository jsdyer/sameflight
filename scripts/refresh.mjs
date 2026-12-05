// The full agency export stays off the site. Retain factual group summaries only.
import {readFile,writeFile,rename} from "node:fs/promises";
import {gunzipSync,gzipSync} from "node:zlib";
import {createHash} from "node:crypto";
import {pathToFileURL} from "node:url";
import {official,summarize,validDate} from "../web/model.mjs";

const source=official("","",true);
const archive=new URL("../web/archive.json.gz",import.meta.url);
const checked=new URL("../web/check.json",import.meta.url);
const months=[
  "January","February","March","April","May","June","July","August","September","October","November","December",
];
const dayPattern="("+months.join("|")+") (\\d{1,2}),? (\\d{4})";
const windowPattern=new RegExp("\\b"+dayPattern+" (?:to|through|–|—) "+dayPattern+"\\b","g");

export function reportingWindow(html) {
  const text=html.replace(/<[^>]*>/g," ").replace(/&nbsp;|&#160;/gi," ").replace(/\s+/g," ");
  const ranges=[...text.matchAll(windowPattern)];
  if(ranges.length!==1) throw Error("Expected one reporting date range on the CTA listing");
  const iso=(month,day,year)=>year+"-"+String(months.indexOf(month)+1).padStart(2,"0")+"-"+day.padStart(2,"0");
  const [,firstMonth,firstDay,firstYear,lastMonth,lastDay,lastYear]=ranges[0];
  const start=iso(firstMonth,firstDay,firstYear),end=iso(lastMonth,lastDay,lastYear);
  if(![start,end].every(validDate)||start>=end) throw Error("Invalid CTA reporting window");
  return {start,end};
}

export function collect(bytes,{start,end,retrieved}) {
  if(![start,end,retrieved].every(validDate)||start>=end||end>retrieved)
    throw Error("Supply the reporting start and end shown by the CTA, optionally a saved JSON export and its retrieval date.");
  const data=JSON.parse(bytes.toString("utf8").replace(/^\uFEFF/,""));
  if(!Array.isArray(data.aaData)||!data.aaData.length||
     ["iTotalRecords","iTotalDisplayRecords","iRecordsInThisList"].some(k=>Number(data[k])!==data.aaData.length))
    throw Error("Expected a complete, unfiltered CTA export");
  const eligible=data.aaData.filter(r=>r.isPublic==="Y" && validDate(r.completeDateString)
    && r.completeDateString>=start && r.completeDateString<=end && r.flightDateString>='1903-12-17' && r.flightDateString<=r.completeDateString);
  const result=summarize({aaData:eligible});
  result.skipped=data.aaData.length-result.orders;
  if(!result.departures.length || result.skipped>data.aaData.length*.1)
    throw Error("Review unexpected coverage loss");
  result.departures.sort((a,b)=>b.date.localeCompare(a.date)||b.all.decisions-a.all.decisions||a.key.localeCompare(b.key));
  return {retrieved,start,end,source,sha256:createHash("sha256").update(bytes).digest("hex"),...result};
}

async function request(url,label,timeout) {
  const response=await fetch(url,{signal:AbortSignal.timeout(timeout)});
  if(!response.ok) throw Error(label+" returned HTTP "+response.status);
  return response;
}

async function getWindow() {
  const response=await request(official("",""),"CTA listing",30000);
  return reportingWindow(await response.text());
}

async function replace(destination,name,data) {
  const temporary=new URL(name+".tmp",destination);
  await writeFile(temporary,data);
  await rename(temporary,destination);
}

async function main(args) {
  const automatic=args.length===0;
  const [start,end,file,retrieved=new Date().toISOString().slice(0,10)]=args;
  if(!automatic && (args.length>4 || ![start,end,retrieved].every(validDate)||start>=end||end>retrieved))
    throw Error("Run without arguments to check the CTA listing, or supply start end [file [retrieved]].");
  const window=automatic?await getWindow():{start,end};
  const bytes=file?await readFile(file):Buffer.from(await (await request(source,"CTA export",600000)).arrayBuffer());
  const payload=collect(bytes,{...window,retrieved});
  const previous=JSON.parse(gunzipSync(await readFile(archive)));
  if(automatic) {
    const confirmed=await getWindow();
    if(confirmed.start!==window.start || confirmed.end!==window.end)
      throw Error("CTA reporting window changed during collection");
    if(window.start<previous.start || window.end<previous.end || payload.orders<previous.orders/2)
      throw Error("Review a regressed reporting window or substantial reduction in CTA coverage");
  }
  if(payload.sha256!==previous.sha256 || payload.start!==previous.start || payload.end!==previous.end)
    await replace(archive,"archive.json.gz",gzipSync(JSON.stringify(payload),{level:9}));
  if(automatic)
    await replace(checked,"check.json",JSON.stringify({
      checked_at:new Date().toISOString(),
      source_sha256:payload.sha256,
      start:payload.start,
      end:payload.end,
    })+"\n");
  const {departures,decisions,orders,skipped}=payload;
  console.log({groups:departures.length,decisions,orders,skipped,latest:departures[0].key});
}

if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url)
  await main(process.argv.slice(2));
