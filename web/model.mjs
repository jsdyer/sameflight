export const portal = "https://portail-portal.otc-cta.gc.ca";
export const carriers = {
  AC: "Air Canada", TS: "Air Transat", WG: "Sunwing", WO: "Swoop",
  UA: "United Airlines", DL: "Delta Air Lines", BA: "British Airways",
  AF: "Air France", LH: "Lufthansa", KL: "KLM", EK: "Emirates",
  F8: "Flair Airlines",
  WS: "WestJet",
  AA: "American Airlines",
  AT: "Royal Air Maroc",
  PD: "Porter Airlines",
};
export const airports = {
  YYB: "North Bay", YHZ: "Halifax", YYT: "St. John’s", YEG: "Edmonton", YWG: "Winnipeg",
  YOW: "Ottawa", YQB: "Québec City", YYJ: "Victoria", YLW: "Kelowna",
  YXE: "Saskatoon", YQR: "Regina", YQM: "Moncton",
  YYG: "Charlottetown", YXX: "Abbotsford", YZF: "Yellowknife",
  YXY: "Whitehorse", YFB: "Iqaluit", YXU: "London Ontario", YHM: "Hamilton",
  LHR: "London Heathrow", LGW: "London Gatwick", CDG: "Paris", AMS: "Amsterdam",
  FRA: "Frankfurt", LAX: "Los Angeles", SFO: "San Francisco", JFK: "New York",
  LGA: "New York LaGuardia", EWR: "Newark", LAS: "Las Vegas", SEA: "Seattle",
  MCO: "Orlando", ORD: "Chicago", HNL: "Honolulu", PVR: "Puerto Vallarta",
  PUJ: "Punta Cana", YUL: "Montréal",
  FLL: "Fort Lauderdale",
  YVR: "Vancouver",
  OGG: "Kahului",
  MIA: "Miami International",
  TMB: "Miami Executive",
  CMN: "Casablanca",
  SJD: "San José del Cabo",
  YYC: "Calgary",
  BOS: "Boston",
  YTZ: "Toronto City",
  CUN: "Cancún",
  YYZ: "Toronto Pearson",
};
export const statements = {
  "Order to compensate for inconvenience": "Compensation for inconvenience",
  "Order to compensate for expenses": "Compensation for expenses",
  "Order to refund": "Refund",
  Dismissed: "Dismissed",
};
export function official(flight, date, download = false) {
  const path = download ? "/api/CRO8514Rulings" : "/en/listing-8514-decisions";
  const url = new URL(path, portal);
  if (flight) url.searchParams.set("flightNumber", flight);
  if (date) url.searchParams.set("flightDate", date);
  if (download) url.searchParams.set("ReturnAllData", "true");
  return url.href;
}
export function validDate(value) {
  return typeof value==="string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0,10)===value;
}
function dimensions(row) {
  const {
    flightInfoLong: key,
    airlineCode: carrier,
    flightNumber: flight,
    flightDateString: date,
  } = row;
  if (
    ![key, carrier, flight, date, row.decisionNumber].every(
      (v) => typeof v === "string" && v.trim(),
    )
  )
    return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const prefix = [carrier, flight, date].join("-") + "-";
  if (!key.startsWith(prefix)) return null;
  const route = key.slice(prefix.length);
  if (!/^[A-Z]{3}-[A-Z]{3}$/.test(route)) return null;
  if (!validDate(date)) return null;
  const [from, to] = route.split("-");
  const cleanFlight=flight.trim();
  return { key:[carrier,cleanFlight,date,from,to].join("-"), carrier, flight:cleanFlight, date, from, to };
}
function count(rows) {
  const decisions = new Set(rows.map((r) => r.decisionNumber));
  return { decisions: decisions.size, orders: rows.length };
}
function breakdown(rows) {
  const byStatement = group(
    rows,
    (r) => r.orderStatementEn || "Unspecified statement",
  );
  return {
    ...count(rows),
    statements: [...byStatement]
      .map(([statement, items]) => ({
        statement,
        ...count(items),
        example: items[0].decisionNumber,
      }))
      .sort(
        (a, b) => b.orders - a.orders || a.statement.localeCompare(b.statement),
      ),
  };
}
function group(rows, keyOf) {
  const result = new Map();
  for (const row of rows) {
    const key = keyOf(row);
    if (!result.has(key)) result.set(key, []);
    result.get(key).push(row);
  }
  return result;
}
export function summarize(data) {
  if (!data || !Array.isArray(data.aaData))
    throw Error(
      "Choose the JSON export from the CTA decisions table. Its aaData list is missing.",
    );
  if (
    data.iTotalDisplayRecords != null &&
    Number(data.iTotalDisplayRecords) !== data.aaData.length
  )
    throw Error(
      "This file contains a partial results page. Use the JSON download below the official table.",
    );
  const groups = new Map(),
    ids = new Set();
  let skipped = 0;
  for (const row of data.aaData) {
    const fields = row && dimensions(row);
    if (!fields || row.isPublic === "N") {
      skipped++;
      continue;
    }
    if (!groups.has(fields.key))
      groups.set(fields.key, { ...fields, rows: [] });
    groups.get(fields.key).rows.push(row);
    ids.add(row.decisionNumber);
  }
  const departures = [...groups.values()].map(({ rows, ...fields }) => {
    const completeDates = rows
      .map((r) => r.completeDateString)
      .filter((d) => validDate(d))
      .sort();
    return {
      ...fields,
      first: completeDates[0] || null,
      last: completeDates.at(-1) || null,
      cases: casesFor(rows),
      all: breakdown(rows),
      issues: [
        ...group(rows, (r) => r.issueTier1En || "Unspecified issue"),
      ].map(([issue, items]) => ({ issue, ...breakdown(items) })),
    };
  });
  return {
    departures,
    decisions: ids.size,
    orders: data.aaData.length - skipped,
    skipped,
  };
}
const norm = (s) => s.normalize("NFD").replace(/[\u0300-\u036f.’']/g, "").toLowerCase();
// The displayed flight number can differ from the carrier's designator.
// Compare the entire number and optional suffix, without merging departures.
const numberPattern = /(?:^|\s)([a-z][a-z0-9]|[0-9][a-z])[-\s]?(\d{1,4})([a-z]?)(?=\s|$)/;
function flightKey(match) {
  return match[1] + String(Number(match[2])) + match[3];
}
export function compileSearch(input, origin = "", destination = "") {
  const query = norm(input.trim());
  const flight = numberPattern.exec(query);
  const wanted = flight && flightKey(flight);
  const words = query.replace(numberPattern, " ").split(/\s+/).filter(Boolean);
  return (f) => {
    if (origin && origin !== f.from || destination && destination !== f.to) return false;
    if (wanted) {
      const actual = numberPattern.exec(norm(f.flight));
      if (!actual || flightKey(actual) !== wanted) return false;
    }
    if (!words.length) return true;
    const text = norm([f.flight, f.carrier, carriers[f.carrier], f.date, f.from,
      f.to, airports[f.from], airports[f.to]].join(" "));
    return words.every((word) => text.includes(word));
  };
}

// Keep public outcomes together by decision. Identical displayed rows retain
// their frequency because the CTA may distinguish them in an unpublished field.
function casesFor(rows) {
  return [...group(rows, r => r.decisionNumber)].map(([id, entries]) => {
    const facts = entries.map(r => ({
      date: validDate(r.completeDateString) ? r.completeDateString : null,
      issue: r.issueTier1En || "Unspecified issue",
      statement: r.orderStatementEn || "Unspecified statement",
      control: r.carrierControlEn || "",
    }));
    const items = [...group(facts, fact => JSON.stringify(fact)).values()]
      .map(matches => ({...matches[0], rows:matches.length}));
    return {id, items};
  }).sort((a,b) => a.id.localeCompare(b.id));
}

const remedies = new Map([
  ["Order to compensate for inconvenience", "compensation for inconvenience"],
  ["Order to compensate for expenses", "reimbursement of expenses"],
  ["Order to refund", "a refund"],
]);
export const outcomeLabel = statement => remedies.has(statement)
  ? "The agency ordered " + remedies.get(statement)
  : statement === "Dismissed" ? "Dismissed" : statement;
export function controlLabel(value) {
  if (value === "Within Carrier's Control but required for safety")
    return "within the airline’s control but required for safety";
  if (value === "Within carrier's control") return "within the airline’s control";
  if (value === "Outside of carrier's control") return "outside the airline’s control";
  return value;
}

export function outcomeSummary(cases) {
  let onlyDismissed=0, ordered=0, mixed=0, other=0;
  const controls=new Set(), repeated=[], categories=new Map();
  for (const {id,items} of cases) {
    const results=new Set(items.map(item=>item.statement));
    const hasOrder=[...results].some(s=>remedies.has(s));
    if (hasOrder) {
      ordered++;
      if (results.has("Dismissed")) mixed++;
    } else if (results.size===1 && results.has("Dismissed")) onlyDismissed++;
    else other++;
    for (const result of results) if (remedies.has(result))
      categories.set(result,(categories.get(result)||0)+1);
    for (const item of items) {
      controls.add(item.control);
      if (item.rows>1) repeated.push({id,rows:item.rows});
    }
  }
  const n=cases.length;
  const headline=onlyDismissed===n
    ? (n===1 ? "The only outcome shown is dismissal." : "All "+n+" decisions show only dismissals.")
    : ordered ? (n===1 ? "The agency ordered a remedy." : "The agency ordered a remedy in "+ordered+" of "+n+" decisions.")
    : "See the published outcomes below.";
  const notes=[];
  if (onlyDismissed===n)
    notes.push("No compensation, expense reimbursement or refund was ordered in the published entries for this departure.");
  if (ordered) {
    for (const [result,count] of categories)
      notes.push("The agency ordered "+remedies.get(result)+" in "+count+" decision"+(count===1?"":"s")+".");
    if (mixed) notes.push(mixed+" of the decisions with a remedy also "+(mixed===1?"includes":"include")+" a dismissal.");
    if (onlyDismissed) notes.push(onlyDismissed+" decision"+(onlyDismissed===1?" shows":"s show")+" only a dismissal.");
  }
  if (other) notes.push("Some statements fall outside the usual outcome categories. Read each decision below.");
  if (controls.size===1 && !controls.has(""))
    notes.push("The agency classified the disruption as "+controlLabel([...controls][0])+".");
  if (repeated.length===1)
    notes.push("Decision "+repeated[0].id+" has "+repeated[0].rows+" rows with the same published issue, outcome, classification and completion date. They count as one decision.");
  else if (repeated.length)
    notes.push("Some decisions have repeated rows with the same published details. Each decision number counts once.");
  const rows=cases.reduce((sum,c)=>sum+c.items.reduce((subtotal,r)=>subtotal+r.rows,0),0);
  if (rows>n) notes.push("The table lists "+rows+" rows for "+n+" distinct decision number"+(n===1?"":"s")+".");
  return {headline,notes,onlyDismissed,ordered,mixed,other};
}

// A decision may repeat in the public table. Use one unambiguous date per ID.
export function completionDays(departure, cases) {
  const dates=new Map();
  for(const c of cases) {
    if(!dates.has(c.id)) dates.set(c.id,new Set());
    for(const item of c.items) if(item.date) dates.get(c.id).add(item.date);
  }
  return [...dates].flatMap(([id,values])=>{
    const [date]=values;
    const days=(Date.parse(date)-Date.parse(departure))/86400000;
    return values.size===1 && Number.isInteger(days) && days>=0 ? [{id,date,days}] : [];
  }).sort((a,b)=>a.days-b.days);
}
