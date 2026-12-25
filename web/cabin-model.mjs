import {outcomeSummary} from './model.mjs'

export const seatKinds = {
  order: {label:'Remedy only', symbol:'✓'},
  both: {label:'Remedy + dismissal', symbol:'±'},
  dismissed: {label:'Dismissal only', symbol:'×'},
  other: {label:'Other entry', symbol:'…'}
}
export function seats(cases){
  return cases.map(c=>{
    const result=outcomeSummary([c])
    const kind=result.mixed?'both':result.ordered?'order':result.onlyDismissed?'dismissed':'other'
    const dates=[...new Set(c.items.map(r=>r.date))]
    return {id:c.id,items:c.items,kind,when:dates.length===1?dates[0]:null}
  }).sort((a,b)=>(a.when||'~').localeCompare(b.when||'~') || a.id.localeCompare(b.id))
}
export function totals(list){
  const counts={order:0,both:0,dismissed:0,other:0}
  for(const seat of list)counts[seat.kind]++
  return counts
}
export function makeDeck(db){
  const flights=new Map(db.departures.map(f=>[f.flight,f]))
  return [
    ['F81100','order','How many decisions ordered compensation for inconvenience?',
      'The other four show only a dismissal. The public table doesn’t give the full reasons for the difference.'],
    ['WS1877','both','How many decisions included both a remedy and a dismissal?',
      'One decision can address several items. All seven ordered compensation for inconvenience, and three also dismissed an item.'],
    ['AC186','dismissed','Four rows, three decisions. How many were dismissals only?',
      'One decision appears twice with the same details. Count its decision number once.']
  ].map(([id,kind,prompt,why])=>{
    const f=flights.get(id)
    const list=seats(f.cases)
    return {f,list,prompt,why,kind,value:totals(list)[kind]}
  })
}

export function isCabin(url=new URL(location.href)){
  return url.hash.startsWith('#cabin=')||(!url.hash&&!['origin','destination','sort','scope','year'].some(k=>url.searchParams.has(k)))
}
export function cabinURL(page,answer=false){
  return '#cabin='+encodeURIComponent(page)+(answer?'&show=1':'')
}
