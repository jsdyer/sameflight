export function quarter(key){
  const [y,m]=key.split('-');
  return ({'03':'Jan–Mar','06':'Apr–Jun','09':'Jul–Sep','12':'Oct–Dec'})[m]+' '+y;
}
export function span(edition){
  return quarter(edition.quarters[0]).slice(0,3)+' '+edition.quarters[0].slice(0,4)+' to '+quarter(edition.through).slice(4);
}
export function revisions(newer,older){
  const changes=[];
  if(!older)return changes;
  for(const [name,carrier] of Object.entries(newer.airlines)){
    const old=older.airlines[name];
    if(!old||carrier.table!==old.table)continue;
    newer.quarters.forEach((q,i)=>{
      const j=older.quarters.indexOf(q);
      if(j>=0&&carrier.rates[i]!==old.rates[j])changes.push({name,q,previous:old.rates[j],current:carrier.rates[i]});
    });
  }
  return changes;
}
export function positions(carriers){
  const values=carriers.flatMap(c=>c.rates).filter(Number.isFinite);
  const top=Math.max(2,Math.ceil(Math.max(...values)/2)*2);
  return {top,plots:carriers.map(c=>c.rates.map(v=>Number.isFinite(v)?100*(1-v/top):null))};
}
