import {mapForResult} from './cabin.mjs'
import {isCabin} from './cabin-model.mjs'
import {
  completionDays, airports,
  carriers,
  official,
  summarize,
  compileSearch,
  statements, outcomeSummary, outcomeLabel, controlLabel,
} from "./model.mjs";
const $ = (id) => document.getElementById(id);
const node = (tag, text, cls) => {
  const n = document.createElement(tag);
  if (text !== undefined) n.textContent = text;
  if (cls) n.className = cls;
  return n;
};
const choice = (value, text) => new Option(text, value);
const link = (title, href) => {
  const a = node("a", title);
  a.href = href;
  return a;
};
const date = (d) =>
  d
    ? new Intl.DateTimeFormat("en-CA", {
        timeZone: "UTC",
        year: "numeric",
        month: "short",
        day: "numeric",
      }).format(new Date(d + "T00:00:00Z"))
    : "Unknown";
let snapshot,
  current,
  key = initialKey(),
  issue = "",
  statement = "";
function initialKey() {
  try {return decodeURIComponent(location.hash.slice(1));} catch {return "";}
}
const params=new URLSearchParams(location.search);
const details=new Map();
const number=n=>n.toLocaleString("en-CA");
let offset=0,revision=0;
let jump=Boolean(key && key!=="import");
function controls(initial=false) {
  const years=[...new Set(current.departures.map(f=>f.date.slice(0,4)))].sort().reverse();
  $("year").replaceChildren(choice("","All years"),...years.map(y=>choice(y,y)));
  $("year").value=initial && years.includes(params.get("year")) ? params.get("year") : "";
  $("scope").value=initial && params.get("scope")==="multiple" ? "multiple":"all";
  $("sort").value=initial && ["last","count"].includes(params.get("sort")) ? params.get("sort"):"date";
  const codes = [...new Set(current.departures.flatMap(f => [f.from, f.to]))].sort();
  for (const id of ["origin", "destination"]) {
    $(id).replaceChildren(choice("", "Any " + id), ...codes.map(code =>
      choice(code, airports[code] ? code + " · " + airports[code] : code)));
    if (initial && codes.includes(params.get(id))) $(id).value = params.get(id);
  }
  $("dates").textContent=current===snapshot ?
    "Latest reported flight · "+date(current.latestFlight)+". Latest included decision completion · "+date(current.latestCompletion)+
    ". The CTA table covers decisions from "+date(current.start)+" through "+date(current.end)+". Older flights can have much newer decisions. The export does not give individual posting dates." :
    "Showing your local export. Dates and results below apply only to this file.";
  const yearsShown=years.slice(0,2).map(y=>y+" · "+number(current.departures.filter(f=>f.date.startsWith(y)).length)+" departures");
  $("recent-years").textContent=yearsShown.join("   /   ");
  $("examples").hidden=current!==snapshot;
  $("limits").hidden=current!==snapshot;
  $("limits").textContent=current===snapshot ?
    number(current.skipped)+" source rows were excluded by the public status, identifier, route and date checks. A missing flight may have no published decision yet. These counts cannot establish an airline’s complaint rate or predict an individual outcome." : "";
  offset=0;
}
const decisions=f=>f.count ?? f.all.decisions;
function list(pageChange=false) {
  if(!current) return;
  const term=$("search").value.trim(),year=$("year").value,sort=$("sort").value;
  const origin = $("origin").value, destination = $("destination").value;
  $("reverse").disabled = origin === destination;
  const matches=compileSearch(term, origin, destination);
  const flights=current.departures.filter(f=>(!year||f.date.startsWith(year)) &&
    ($("scope").value==="all"||decisions(f)>1) && matches(f));
  flights.sort((a,b)=>(sort==="last"?(b.last||"").localeCompare(a.last||""):sort==="count"?decisions(b)-decisions(a):0)
    || b.date.localeCompare(a.date) || decisions(b)-decisions(a) || a.key.localeCompare(b.key));
  if(!pageChange) offset=Math.max(0,Math.floor(flights.findIndex(f=>f.key===key)/100)*100);
  const visible=flights.slice(offset,offset+100);
  if(!visible.some(f=>f.key===key)) key=visible[0]?.key||"";
  $("departure").replaceChildren(...visible.map(f=>choice(f.key,
    f.date+" · "+f.flight+" · "+f.from+"–"+f.to+" · "+decisions(f)+" decision"+(decisions(f)===1?"":"s")+
    (sort==="last"?" · completed "+(f.last||"unknown"):""))));
  $("show").disabled = $("departure").disabled = !visible.length;
  $("show").textContent = visible.length ? "See decisions ↓" : "No matches";
  if (!visible.length) $("departure").append(choice("", "No matching departures"));
  $("departure").value=key;
  if(current===snapshot && key && !isCabin() && location.hash!=="#import" && location.hash!=="#rates") {
    const url=new URL(location.href);
    for(const id of ["year","scope","sort","origin","destination"]) {
      const value=$(id).value;
      if(value && value!=="all" && value!=="date") url.searchParams.set(id,value);
      else url.searchParams.delete(id);
    }
    url.hash=encodeURIComponent(key);
    history.replaceState(null,"",url);
  }
  $("prev").hidden=offset===0;
  $("next").hidden=offset+100>=flights.length;
  $("coverage").textContent=(visible.length?"Showing "+number(offset+1)+"–"+number(offset+visible.length)+" of ":"")+
    number(flights.length)+" matching departures. "+(current===snapshot?"Retrieved "+date(snapshot.retrieved)+
    (snapshot.checked_at?" · Source checked "+date(snapshot.checked_at.slice(0,10)):""):"Local export")+
    " · "+number(current.departures.length)+" departures, "+number(current.decisions)+" distinct decisions and "+
    number(current.orders)+" order rows overall.";
  render();
}
for(const id of ["scope","sort","year","origin","destination"]) $(id).onchange=()=>{key=issue=statement="";list();};
$("reverse").onclick = () => {
  const from = $("origin"), to = $("destination");
  [from.value, to.value] = [to.value, from.value];
  key = issue = statement = "";
  list();
};
$("show").onclick = () => {
  if (!key) return;
  $("result").focus({preventScroll:true});
  $("result").scrollIntoView({block:"start"});
};
$("search").onkeydown = event => {
  if (event.key === "Enter" && !event.isComposing) {
    event.preventDefault();
    $("show").click();
  }
};
for(const id of ["newest","several","recent","clear"]) $(id).onclick=()=>{
  if(!current)return;
  $("origin").value=$("destination").value=$("year").value=$("search").value="";
  $("scope").value=id==="several"?"multiple":"all";
  $("sort").value=id==="recent"?"last":"date";
  jump=id!=="clear";key=issue=statement="";list();
  if (id === "clear") $("search").focus();
};
$("prev").onclick=()=>{offset-=100;key=issue=statement="";list(true);};
$("next").onclick=()=>{offset+=100;key=issue=statement="";list(true);};
window.addEventListener("hashchange",()=>{
  if(current!==snapshot||!current||!snapshot.departures.some(f=>f.key===initialKey()))return;
  jump=true;key=initialKey();issue=statement=$("search").value="";controls();list();
});
if(location.hash==="#import") $("import").open=true;
document.querySelector('a[href="#import"]').onclick=()=>{$("import").open=true;};
function filterControl(name, id, values, selected, cb) {
  const label = node("label", name),
    select = node("select");
  select.id = id;
  select.append(...values.map(([v, t]) => choice(v, t)));
  select.value = selected;
  select.onchange = () => cb(select.value);
  label.append(select);
  return label;
}
function decisionCards(f) {
  const section=node("section",undefined,"decisions");
  section.tabIndex=-1;
  const matches=f.cases.filter(c=>c.items.some(r=>(!issue||issue===r.issue)&&(!statement||statement===r.statement)));
  section.append(node("h3","What each decision says"),
    node("p",issue||statement
      ? "These decisions match the filters. Each card keeps all outcomes for this departure so a partial dismissal stays visible."
      : "Each number links to the agency’s public table. Several rows can belong to one decision.","meta"));
  const elapsed=completionDays(f.date,matches);
  if(elapsed.length){
    const last=elapsed.at(-1).days, mid=Math.floor(elapsed.length/2);
    const median=(elapsed[mid].days+elapsed[Math.floor((elapsed.length-1)/2)].days)/2;
    const plot=node("div",undefined,"elapsed");
    plot.append(node("h4","From flight to completed decision"),
      node("p","Median "+number(median)+" days · "+elapsed.length+" of "+matches.length+" matching decisions have a usable completion date."),
      node("p","Day 0 is the flight date. Filing dates are unknown, so this includes time before a complaint was filed. Select a dot to choose a date, then open the agency record.","meta"));
    const line=node("div",undefined,"elapsed-axis");
    const groups=new Map();
    for(const item of elapsed){
      if(!groups.has(item.days)) groups.set(item.days,[]);
      groups.get(item.days).push(item);
    }
    // Keep coincident dates together. The list gives keyboard and touch users
    // a separate target for each decision, even on very crowded timelines.
    const picker=node("select"),label=node("label","Completed decision ");
    const record=link("Open agency record",official("",""));
    const select=()=>{
      const url=new URL(official("",""));
      url.searchParams.set("decisionNumber",picker.value);
      record.href=url.href;
    };
    for(const [days,items] of groups){
      const title="Day "+number(days)+" · "+date(items[0].date)+" · "+items.length+" decision(s)";
      const dot=node("button");
      dot.type="button";dot.title=title;dot.setAttribute("aria-label",title);
      dot.style.left=100*days/Math.max(last,1)+"%";
      dot.onclick=()=>{picker.value=items[0].id;select();picker.focus();};
      line.append(dot);
      for(const item of items) picker.add(choice(item.id,"Day "+number(days)+" · "+date(item.date)+" · "+item.id));
    }
    picker.onchange=select;select();label.append(picker);
    plot.append(line,node("small","Flight day → "+number(last)+" days"),node("p"),label," ",record);
    section.append(plot);
  }
  const cards=node("div");
  const more=node("button","Show more decisions");
  let shown=0;
  function add(){
    for(const c of matches.slice(shown,shown+25)){
      const card=node("article");
      const url=new URL(official("",""));
      url.searchParams.set("decisionNumber",c.id);
      const heading=node("h4");
      heading.append(link(c.id+" ↗",url.href));
      card.append(heading);
      for(const r of c.items){
        const line=node("div",undefined,"decision-item");
        line.append(node("strong",outcomeLabel(r.statement)),
          node("p",r.issue+" · Completed "+date(r.date)));
        if(r.control) line.append(node("p","Agency classification · "+controlLabel(r.control)));
        if(r.rows>1) line.append(node("p",r.rows+" source rows share these details. The table does not explain the repetition.","repeat"));
        card.append(line);
      }
      cards.append(card);
      shown++;
    }
    more.hidden=shown>=matches.length;
  }
  more.onclick=add;
  add();
  section.append(cards,more);
  return section;
}
async function render() {
  const turn=++revision;
  const out=$("result");
  let f=current.departures.find(item=>item.key===key);
  out.replaceChildren();
  if (!f) {
    jump=false;
    out.append(
      node("h2", "No matching departures"),
      node(
        "p",
        "Try swapping the airports, removing a filter or shortening your search. Use the official lookup below to search beyond this collection.",
      ),
    );
    return;
  }
  if(current===snapshot){
    const month=f.date.slice(0,7);
    if(!details.has(month)){
      out.append(node("p","Loading the selected departure…"));
      details.set(month,fetch("./departures/"+month+".json?v=outcomes-"+snapshot.sha256.slice(0,12)).then(r=>{
        if(!r.ok) throw Error("Missing month");
        return r.json();
      }).catch(e=>{details.delete(month);throw e;}));
    }
    try {
      const data=await details.get(month);
      if(turn!==revision)return;
      f={...f,...data[key]};
      if(!f.issues || !f.cases)throw Error("Missing departure");
      out.replaceChildren();
    } catch {
      if(turn===revision)out.replaceChildren(node("p","The detail file could not load."),link("Open the CTA results",official(f.flight,f.date)));
      return;
    }
  }
  if (!f.issues.some((t) => t.issue === issue)) issue = "";
  const slice = f.issues.find((t) => t.issue === issue) || f.all;
  if (!slice.statements.some((t) => t.statement === statement)) statement = "";
  const selected = slice.statements.find((t) => t.statement === statement);
  const sums = selected || slice;
  const board = node("div", undefined, "board");
  board.append(
    node(
      "p",
      (carriers[f.carrier] || f.carrier) +
        "  /  " +
        f.flight +
        "  /  " +
        date(f.date),
      "label",
    ),
  );
  const route = node("h2", undefined, "route");
  route.append(
    node("span", f.from),
    node("span", "—", "dash"),
    node("span", f.to),
  );
  board.append(
    route,
    node(
      "p",
      (airports[f.from] || f.from) + " to " + (airports[f.to] || f.to),
      "cities",
    ),
  );
  const summary=outcomeSummary(f.cases);
  const answer=node("section",undefined,"answer");
  answer.append(node("p","Outcome across all decisions for this departure","eyebrow"),
    node("h3",summary.headline),...summary.notes.map(text=>node("p",text)),
    node("p","The table does not explain the full reasons for each outcome, give award amounts or confirm payment. Decision counts do not tell us how many passengers were involved.","meta"));
  const filters = node("div", undefined, "searchline controls");
  filters.append(
    filterControl(
      "Issue",
      "issue",
      [["", "All issues"], ...f.issues.map((t) => [t.issue, t.issue])],
      issue,
      (v) => {
        issue = v;
        statement = "";
        render().then(()=>$("issue")?.focus());
      },
    ),
    filterControl(
      "Outcome",
      "statement",
      [
        ["", "All outcomes"],
        ...slice.statements.map((t) => [
          t.statement,
          statements[t.statement] || t.statement,
        ]),
      ],
      statement,
      (v) => {
        statement = v;
        render().then(()=>$("statement")?.focus());
      },
    ),
  );
  const counts = node("div", undefined, "counts");
  for (const [v, t] of [
    [sums.decisions, sums.decisions===1 ? "Matching decision" : "Matching decisions"],
    [sums.orders, sums.orders===1 ? "Source row" : "Source rows"],
  ]) {
    const cell = node("div");
    cell.append(node("strong", String(v)), node("span", t));
    counts.append(cell);
  }
  const table = node("table"),
    head = table.createTHead().insertRow();
  for (const t of ["Outcome", "Decisions", "Source rows"])
    head.append(node("th", t));
  const body = table.createTBody();
  for (const r of selected ? [selected] : slice.statements) {
    const tr = body.insertRow();
    tr.insertCell().textContent = statements[r.statement] || r.statement;
    tr.insertCell().textContent = r.decisions;
    tr.insertCell().textContent = r.orders;
  }
  const refs = node("div", undefined, "refs");
  refs.append(
    link("Official filtered results", official(f.flight, f.date)),
    link("CTA JSON for this flight", official(f.flight, f.date, true)),
  );
  const showCases=node("button","Read the decisions ↓");
  showCases.onclick=()=>{
    const target=out.querySelector(".decisions");
    target.focus({preventScroll:true});
    target.scrollIntoView();
  };
  answer.append(showCases);
  const another=link("Choose another flight","#lookup-title");
  another.onclick=e=>{e.preventDefault();$("lookup-title").focus();$("lookup-title").scrollIntoView();};
  refs.append(another);
  if(current===snapshot && f.page) refs.prepend(link("Read the archived departure report","./departures/"+f.page+"/"));
  if(current===snapshot) refs.prepend(link("Link to this departure","./#"+encodeURIComponent(key)));
  out.append(
    board,
    answer,
    refs,
    node("h3","Filter the published entries"),
    filters,
    counts,
    table,
    node(
      "p",
      "Decision completion dates across all issues on this departure · " +
        date(f.first) +
        " – " +
        date(f.last) +
        ". A decision can appear on more than one line.",
      "meta",
    ),
    decisionCards(f),
  );
  const map=mapForResult(f,issue,statement)
  if(map)answer.after(map)
  if(jump){
    jump=false;
    out.focus({preventScroll:true});
    out.scrollIntoView();
  }
}
$("search").oninput = () => {
  key=issue=statement=""; list();
};
$("departure").onchange = () => {
  key = $("departure").value;
  issue = "";
  statement = "";
  if (current === snapshot) history.replaceState(null, "", location.pathname+location.search+"#" + encodeURIComponent(key));
  render();
};
$("official-form").onsubmit = () => {
  $("flight-number").value = $("flight-number")
    .value.toUpperCase()
    .replace(/\s+/g, "");
};
let loadSequence = 0;
$("file").onchange = async () => {
  const version = ++loadSequence,
    file = $("file").files[0];
  if (!file) return;
  try {
    const imported = summarize(JSON.parse(await file.text()));
    if (version !== loadSequence) return;
    if (!imported.departures.length)
      throw Error(
        "No comparable flight groups in this export. Rows need a decision number and the full flight/date/airport pair.",
      );
    current = imported;
    key = "";
    issue = "";
    statement = "";
    $("search").value = "";
    $("reset").hidden = false;
    $("file-status").textContent =
      file.name +
      " · " +
      imported.orders +
      " eligible rows · " +
      imported.skipped +
      " rows omitted for missing fields or non-public status.";
    controls();list();
  } catch (e) {
    if (version === loadSequence)
      $("file-status").textContent =
        "Import failed. " +
        (e instanceof SyntaxError ? "Choose a valid JSON file." : e.message);
  }
};
$("reset").onclick = () => {
  loadSequence++;
  if(!snapshot){location.reload();return;}
  current = snapshot;
  key = "";
  issue = "";
  statement = "";
  $("search").value = "";
  $("file").value = "";
  $("reset").hidden = true;
  $("file-status").textContent = "Published collection restored.";
  controls();list();
};
// The quiz and comparison need only their small dedicated datasets.
let fetching=false;
async function openFlights() {
  if (current || fetching || location.hash==="#rates" || isCabin()) return;
  fetching=true;
  $("coverage").textContent="Loading departure summaries…";
  try {
    const response=await fetch("./departures.json?v=reports",{cache:"no-cache"});
    if (!response.ok) throw Error();
    snapshot=await response.json();
    if (!current) {
      current=snapshot;
      key=location.hash==="#rates"||location.hash==="#flights"||isCabin()?"":initialKey();
      jump=Boolean(key && key!=="import");
      controls(true);list();
    }
  } catch {
    if (!current) $("coverage").textContent=
      "The collection could not load. Select Find a flight to try again or import an official export below.";
  } finally {
    fetching=false;
  }
}
window.addEventListener("flightsopen",openFlights);
openFlights();
