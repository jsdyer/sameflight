// The full agency export stays off the site. Retain factual group summaries only.
import {readFile,writeFile,rename} from "node:fs/promises";
import {gzipSync} from "node:zlib";
import {createHash} from "node:crypto";
import {official,summarize,validDate} from "../web/model.mjs";
const [start,end,file,retrieved=new Date().toISOString().slice(0,10)]=process.argv.slice(2);
if(![start,end,retrieved].every(validDate)||start>end||end>retrieved)
  throw Error("Supply the reporting start and end shown by the CTA, optionally a saved JSON export and its retrieval date.");
const source=official("","",true);
let bytes;
if(file) bytes=await readFile(file);
else {
  const response=await fetch(source,{signal:AbortSignal.timeout(600000)});
  if(!response.ok) throw Error("CTA export failed "+response.status);
  bytes=Buffer.from(await response.arrayBuffer());
}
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
const payload={retrieved,start,end,source,sha256:createHash("sha256").update(bytes).digest("hex"),...result};
const dest=new URL("../web/archive.json.gz",import.meta.url),temp=new URL("archive.tmp.gz",dest);
await writeFile(temp,gzipSync(JSON.stringify(payload),{level:9}));
await rename(temp,dest);
console.log({groups:result.departures.length,decisions:result.decisions,orders:result.orders,skipped:result.skipped,latest:result.departures[0].key});
