import {gunzipSync} from "node:zlib";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { summarize, match, official } from "../web/model.mjs";
const curated = JSON.parse(
  gunzipSync(readFileSync(new URL("../web/archive.json.gz", import.meta.url))),
);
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
  assert.ok(curated.decisions>48000);
  assert.equal(curated.orders,curated.departures.reduce((sum,f)=>sum+f.all.orders,0));
  assert.ok(curated.departures[0].date>="2026-06-11");
  assert.ok(curated.departures.every(f=>f.date<=f.first && f.first<=f.last && f.last<=curated.end));
  assert.equal(curated.departures.find(f=>f.key==="AC-AC186-2025-05-01-YVR-YYZ").all.decisions,3);
  assert.equal(flight.all.decisions, 26);
  assert.ok(match(flight, "montreal fll"));
  assert.equal(
    new URL(official("F81100", "2024-01-27", true)).searchParams.get(
      "ReturnAllData",
    ),
    "true",
  );
});

import {outcomeSummary} from "../web/model.mjs";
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
