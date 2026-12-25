import {isCabin} from './cabin-model.mjs'
import {quarter, span, revisions, positions} from './rate-model.mjs';
const $=id=>document.getElementById(id);
const el=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
const pair=[$('airA'),$('airB')], edition=$('rateEdition');
const viewButtons=[$('flightsTab'),$('ratesTab')];
const address=new URL(location.href);
const fmt=x=>Number.isFinite(x)?x.toFixed(1):x;
let snapshots,selected=3;
const inRates=()=>location.hash==='#rates';
function activate(rates){
  $('rates').hidden=!rates;
  const play=isCabin()
  $('cabin').hidden=!play
  $('cabinTab').setAttribute('aria-pressed',String(play))
  $('decisionsPanel').hidden=rates||play;
  if (!rates && !play) window.dispatchEvent(new Event('flightsopen'));
  viewButtons.forEach((b,i)=>b.setAttribute('aria-pressed',!play&&Boolean(i)===rates));
}
$('cabinTab').onclick=()=>{
  history.pushState(null,'',location.pathname+'#cabin=')
  activate(false)
  window.dispatchEvent(new Event('cabinopen'))
}
window.addEventListener('hashchange',()=>activate(inRates()))
viewButtons.forEach((b,i)=>b.onclick=()=>{
  const url=new URL(location.href);
  url.hash=i?'rates':(($('reset').hidden&&$('departure').value)||'flights');
  if(!i) for(const key of ['airA','airB','edition','quarter'])url.searchParams.delete(key);
  history.pushState(null,'',url);
  activate(Boolean(i));
  if(i && snapshots) draw();
});
window.addEventListener('popstate',()=>{
  activate(inRates());
  if(inRates() && snapshots) loadSelection(new URL(location.href));
});
activate(inRates());

function loadSelection(url){
  const idx=snapshots.findIndex(e=>e.through===url.searchParams.get('edition'));
  edition.value=Math.max(0,idx);
  const item=snapshots[+edition.value];
  const i=item.quarters.indexOf(url.searchParams.get('quarter'));
  selected=i<0?3:i;
  populate(pair.map((p,j)=>url.searchParams.get(p.id)||['Flair Airlines','Porter Airlines'][j]));
}
function populate(wanted){
  const data=snapshots[+edition.value];
  const names=Object.keys(data.airlines);
  pair.forEach((picker,i)=>{
    picker.replaceChildren();
    for(const table of ['Canadian','foreign']){
      const group=el('optgroup');
      group.label=table==='Canadian'?'Canadian airlines':'Foreign airlines';
      for(const name of names.filter(n=>data.airlines[n].table===table))group.append(new Option(name,name));
      picker.append(group);
    }
    picker.value=names.includes(wanted[i])?wanted[i]:names.find(n=>!wanted.includes(n)&&n!==pair[0].value);
  });
  $('rateNotice').textContent=pair.some((p,i)=>p.value!==wanted[i])?'An airline is absent in this edition. The selectors show the replacement.':'';
  const prev=snapshots[+edition.value+1];
  const changes=revisions(data,prev);
  $('changedRates').hidden=!prev;
  if(prev){
    $('revisionCount').textContent=changes.length+' changed entries since the '+span(prev)+' edition';
    $('previousRates').href=prev.url;
    $('revisionList').replaceChildren();
    for(const c of changes){
      const button=el('button',c.name+' · '+quarter(c.q)+' · '+fmt(c.previous)+' → '+fmt(c.current));
      button.onclick=()=>{
        pair[pair[1].value===c.name?1:0].value=c.name;
        selected=data.quarters.indexOf(c.q);
        $('rateNotice').textContent='';
        draw();
        $('ratePanel').focus();
      };
      $('revisionList').append(button);
    }
  }
  draw();
}
function draw(){
  const data=snapshots[+edition.value];
  const names=pair.map(p=>p.value);
  const carriers=names.map(n=>data.airlines[n]);
  const {plots,top}=positions(carriers);
  const plot=$('ratePlot');
  plot.replaceChildren();
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 100 100');
  svg.setAttribute('preserveAspectRatio','none');
  svg.setAttribute('aria-hidden','true');
  plot.append(svg);
  const x=i=>12.5+i*25;
  for(const percent of [0,50,100]){
    const tick=el('span',top*(1-percent/100));
    tick.style.top=percent+'%';tick.className='rateTick';plot.append(tick);
  }
  const columns=data.quarters.map((key,i)=>{
    const column=el('button');
    column.className='rateColumn';
    column.style.left=i*25+'%';
    column.setAttribute('aria-pressed',i===selected);
    column.setAttribute('aria-label',quarter(key)+' · '+carriers.map((c,k)=>names[k]+' '+fmt(c.rates[i])).join(', '));
    column.append(el('span',quarter(key)));
    column.onclick=()=>{selected=i;draw();plot.querySelector('[aria-pressed=true]').focus({preventScroll:true});};
    plot.append(column);
    return column;
  });
  plots.forEach((series,k)=>series.forEach((v,i)=>{
    if(v==null)return;
    if(i>0 && series[i-1]!=null){
      const line=document.createElementNS(svg.namespaceURI,'line');
      for(const [name,val] of Object.entries({x1:x(i-1),x2:x(i),y1:series[i-1],y2:v}))line.setAttribute(name,val);
      line.setAttribute('class','airline'+k);
      svg.append(line);
    }
    const dot=el('i');
    dot.className='airline'+k;dot.style.top=v+'%';columns[i].append(dot);
  }));
  const q=data.quarters[selected];
  $('rateRead').replaceChildren(el('strong',quarter(q)+' · complaints per 100 flights'));
  carriers.forEach((c,k)=>{
    const a=el('a',(k?'■ ':'● ')+names[k]+' · '+fmt(c.rates[selected])+' ↗');
    a.href=data.url+'#'+encodeURIComponent(c.id);
    a.className='airline'+k;
    $('rateRead').append(a);
    const row=el('tr');
    row.append(el('th',names[k]),...c.rates.map(v=>el('td',fmt(v))));
    if(k===0)$('flightRates').replaceChildren();
    $('flightRates').append(row);
  });
  $('flightDates').replaceChildren(el('th','Carrier'),...data.quarters.map(q=>el('th',quarter(q))));
  $('rateFile').href=data.url;
  $('rateFile').textContent='CTA · '+span(data)+' ↗';
  $('rateChecked').textContent='Checked '+data.retrieved+' · '+Object.keys(data.airlines).length+' airlines';
  if(inRates()){
    const url=new URL(location.href);
    for(const p of pair)url.searchParams.set(p.id,p.value);
    url.searchParams.set('edition',data.through);
    url.searchParams.set('quarter',q);
    history.replaceState(null,'',url);
  }
}
try{
  const response=await fetch('./airline-rates.json');
  if(!response.ok)throw new Error();
  snapshots=await response.json();
  edition.replaceChildren(...snapshots.map((e,i)=>new Option(span(e),i)));
  edition.onchange=()=>{selected=3;populate(pair.map(p=>p.value));};
  for(const p of pair)p.onchange=()=>{$('rateNotice').textContent='';draw();};
  loadSelection(address);
  $('rateTools').hidden=false;
  $('rateLoading').hidden=true;
}catch{
  $('rateLoading').textContent='Rates unavailable. Open the CTA tables below.';
}
