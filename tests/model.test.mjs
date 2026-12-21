import {gunzipSync} from "node:zlib";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { summarize, compileSearch, official, outcomeSummary } from "../web/model.mjs";
import { collect, reportingWindow } from "../scripts/refresh.mjs";
const archive = JSON.parse(
  gunzipSync(readFileSync(new URL("../web/archive.json.gz", import.meta.url))),
);
const curated = JSON.parse(readFileSync(new URL("../scripts/example-departures.json", import.meta.url),"utf8"));
const flight = curated.departures.find(f=>f.key==="F8-F81100-2024-01-27-YUL-FLL");
const row = {
  flightInfoLong: flight.key,
  airlineCode: flight.carrier,
  flightNumber: flight.flight,
  flightDateString: flight.date,
  decisionNumber: "A",
  issueTier1En: "Flight Disruption",
  orderStatementEn: "Dismissed",
  completeDateString: "2024-09-10",
};
test("A decision with more than one issue and order counts once per group", () => {
  const rows = [
    row,
    { ...row, issueTier1En: "Baggage", orderStatementEn: "Order to refund" },
    { ...row, decisionNumber: "B" },
  ];
  const g = summarize({ aaData: rows });
  assert.equal(g.decisions, 2);
  assert.equal(g.orders, 3);
  assert.equal(g.departures[0].issues.length, 2);
  assert.equal(g.departures[0].all.statements[0].decisions, 2);
});
test("A different airport pair remains a distinct departure", () => {
  const g = summarize({
    aaData: [row, { ...row, flightInfoLong: flight.key.slice(0, -3) + "MIA" }],
  });
  assert.equal(g.departures.length, 2);
  assert.equal(g.decisions, 1);
});
test("Rejects paginated or malformed downloads and reports omitted rows", () => {
  assert.throws(
    () => summarize({ aaData: [row], iTotalDisplayRecords: 2 }),
    /partial/,
  );
  assert.throws(() => summarize([]), /aaData/);
  const g = summarize({ aaData: [null, { ...row, isPublic: "N" }, row] });
  assert.equal(g.skipped, 2);
});
test("Snapshot checks and source URL", () => {
  assert.ok(archive.decisions>0);
  assert.equal(archive.orders,archive.departures.reduce((sum,f)=>sum+f.all.orders,0));
  assert.ok(archive.departures.every(f=>f.date<=f.first && f.first<=f.last && f.first>=archive.start && f.last<=archive.end));
  assert.equal(flight.cases.length, 26);
  assert.ok(compileSearch("montreal fll")(flight));
  assert.equal(
    new URL(official("F81100", "2024-01-27", true)).searchParams.get(
      "ReturnAllData",
    ),
    "true",
  );
});

test("Read the reporting window apart from an unrelated maintenance notice",()=>{
  const html="<strong>Saturday, December 5, 2026, between 8:00 am to 4:00 pm ET</strong>"+
    "<p><strong>September&nbsp;30, 2023</strong> to <strong>September 30, 2026</strong></p>";
  assert.deepEqual(reportingWindow(html),{start:"2023-09-30",end:"2026-09-30"});
  assert.throws(()=>reportingWindow(html+html),/one reporting date range/);
  assert.throws(()=>reportingWindow("<p>February 30, 2023 to September 30, 2026</p>"),/Invalid/);
});

test("Reject partial exports and rows from the wrong reporting window",()=>{
  const window={start:"2023-09-30",end:"2026-09-30",retrieved:"2026-12-04"};
  const exportWith=(record,total)=>Buffer.from(JSON.stringify({
    iTotalRecords:total,iTotalDisplayRecords:1,iRecordsInThisList:1,aaData:[{...record,isPublic:"Y"}],
  }));
  assert.equal(collect(exportWith(row,1),window).orders,1);
  assert.throws(()=>collect(exportWith(row,2),window),/complete, unfiltered/);
  assert.throws(()=>collect(exportWith({...row,completeDateString:"2026-10-01"},1),window),/coverage loss/);
});

test("AC186 shows three dismissals, one repeated decision and the safety classification",()=>{
  const f=curated.departures.find(f=>f.key==="AC-AC186-2025-05-01-YVR-YYZ");
  assert.equal(f.cases.length,3);
  const repeated=f.cases.find(c=>c.id==="501576-CO-2026");
  assert.equal(repeated.items.length,1);
  assert.equal(repeated.items[0].rows,2);
  assert.equal(repeated.items[0].date,"2026-08-27");
  const summary=outcomeSummary(f.cases);
  assert.equal(summary.onlyDismissed,3);
  assert.equal(summary.ordered,0);
  assert.match(summary.notes.join(" "),/required for safety/);
});
test("mixed decisions count once and remain distinct from dismissal-only outcomes",()=>{
  const f=curated.departures.find(f=>f.key==="WS-WS1877-2024-01-27-OGG-YVR");
  const summary=outcomeSummary(f.cases);
  assert.equal(summary.ordered,7);
  assert.equal(summary.mixed,3);
  assert.equal(summary.onlyDismissed,0);
});
test("unknown imported statements never become dismissals or awards",()=>{
  const f=summarize({aaData:[{...row,orderStatementEn:"Other"}]}).departures[0];
  const summary=outcomeSummary(f.cases);
  assert.equal(summary.other,1);
  assert.equal(summary.onlyDismissed+summary.ordered,0);
  assert.doesNotMatch(summary.headline,/dismiss|payment|remedy/i);
});

import {completionDays} from "../web/model.mjs";
test("elapsed days deduplicate repeated orders and omit conflicting or earlier dates",()=>{
 const row=(id,...dates)=>({id,items:dates.map(date=>({date}))});
 assert.deepEqual(completionDays("2024-02-28",[row("a","2024-03-01","2024-03-01"),row("b","2024-01-01"),row("c","2024-03-01","2024-04-01"),row("d",null)]),[{id:"a",date:"2024-03-01",days:2}]);
});

test("a full number excludes longer flights while preserving city and date constraints", () => {
  const row={flight:"AC186",carrier:"LH",from:"YVR",to:"YYZ",date:"2025-05-01"};
  for(const q of ["AC186","AC 186","yvr ac-186","AC0186 Toronto 2025-05-01"]){
    const matches=compileSearch(q);
    assert.ok(matches(row));
    assert.ok(matches({...row,flight:"AC 186"}));
    for(const flight of ["AC1865","AC186A","WS186","AC18"]) assert.ok(!matches({...row,flight}));
  }
  assert.ok(!compileSearch("AC186 2024-02-01")(row));
  assert.ok(compileSearch("F8 1100")({...row,flight:"F81100"}));
  assert.ok(compileSearch("St John's")({...row,to:"YYT"}));
  assert.ok(compileSearch("LH 2025-05-01")(row));
});

test("the airport pair is directional and can be combined with a search", () => {
  const outbound = {flight:"AC186", carrier:"AC", from:"YVR", to:"YYZ", date:"2025-05-01"};
  const inbound = {...outbound, from:"YYZ", to:"YVR"};
  assert.ok(compileSearch("", "YVR")(outbound));
  assert.ok(compileSearch("", "", "YVR")(inbound));
  const matches = compileSearch("AC 186 2025-05-01", "YVR", "YYZ");
  assert.ok(matches(outbound));
  assert.ok(!matches(inbound));
  assert.ok(!matches({...outbound, flight:"AC1865"}));
  assert.ok(!matches({...outbound, date:"2025-04-30"}));
});
