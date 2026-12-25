import {airports,carriers,official,controlLabel,outcomeLabel} from './model.mjs'
import {seatKinds, seats, totals, makeDeck, isCabin, cabinURL} from './cabin-model.mjs'

const $=id=>document.getElementById(id)
function el(tag,txt,cls){
  const n=document.createElement(tag)
  if(txt!=null)n.textContent=txt
  if(cls)n.className=cls
  return n
}
function button(text,handler,cls){
  const b=el('button',text,cls)
  b.type='button'
  b.onclick=handler
  return b
}
function link(text,url){
  const a=el('a',text)
  a.href=url
  return a
}
const date=s=>s?new Intl.DateTimeFormat('en-CA',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}).format(new Date(s+'T00:00:00Z')):'Date unavailable'

function aircraft(list,inspect){
  const plane=el('div',null,'aircraft')
  const rows=el('div',null,'seatGrid')
  plane.append(rows)
  if(list.length<=14)rows.classList.add('sparse')
  const buttons=list.map((item,i)=>{
    const info=seatKinds[item.kind]
    const b=button(info.symbol,()=>inspect(i),'seat '+item.kind)
    if(list.length<=14){
      const size=Math.ceil(list.length/2)
      b.style.gridColumn=String(1+Math.floor((7-size)/2)+i%size)
      b.style.gridRow=i<size?'2':'4'
    }
    b.setAttribute('aria-label','Decision '+(i+1)+' · '+info.label+' · '+item.id)
    b.style.setProperty('--delay',i*27+'ms')
    b.onkeydown=event=>{
      const step=list.length<=14?Math.ceil(list.length/2):7
      const offset={ArrowLeft:-1,ArrowRight:1,ArrowDown:step,ArrowUp:-step}[event.key]
      if(!offset)return
      event.preventDefault()
      const next=buttons[i+offset]
      if(next){next.click();next.focus()}
    }
    return b
  })
  rows.append(...buttons)
  return {plane,buttons}
}
function decisionInfo(item){
  const info=el('div',null,'seatDetails')
  const url=new URL(official('',''))
  url.searchParams.set('decisionNumber',item.id)
  info.append(link(item.id+' ↗',url),el('b',seatKinds[item.kind].label,'kind '+item.kind))
  for(const entry of item.items){
    const row=el('div',null,'seatEntry')
    row.append(el('strong',outcomeLabel(entry.statement)),el('div',entry.issue+' · '+date(entry.date)))
    if(entry.control)row.append(el('div','Agency classification · '+controlLabel(entry.control)))
    if(entry.rows>1)row.append(el('b',entry.rows+' rows with these same details'))
    info.append(row)
  }
  return info
}
function drawBoard(list,initial=0){
  const wrap=el('div',null,'decisionBoard')
  const art=el('div',null,'airPanel')
  const inspector=el('div',null,'seatInspector')
  const caption=el('p','Each seat is one decision. Seats don’t show passenger counts or actual seat assignments.','seatNote')
  const key=el('div',null,'seatKey')
  const nav=el('div',null,'seatNav')
  const read=el('div')
  read.setAttribute('aria-live','polite')
  const status=el('strong')
  let active=initial,offset=-1,cabin
  function pick(i){
    active=i
    const start=28*Math.floor(i/28)
    if(start!==offset){
      offset=start
      cabin=aircraft(list.slice(start,start+28),j=>pick(start+j))
      art.replaceChildren(cabin.plane,key,caption)
    }
    cabin.buttons.forEach((b,j)=>{
      b.setAttribute('aria-pressed',String(j+offset===i))
      b.tabIndex=j+offset===i?0:-1
      if(list.length>28)b.setAttribute('aria-label','Decision '+(offset+j+1)+' · '+list[offset+j].id+' · '+seatKinds[list[offset+j].kind].label)
    })
    status.textContent='Decision '+(i+1)+' of '+list.length
    read.replaceChildren(decisionInfo(list[i]))
  }
  const step=(label,delta)=>{
    const b=button(delta===1?'→':'←',()=>pick((active+delta+list.length)%list.length))
    b.setAttribute('aria-label',label)
    b.disabled=list.length<2
    return b
  }
  nav.append(step('Previous decision',-1),status,step('Next decision',1))
  inspector.append(nav,read)
  for(const [kind,count] of Object.entries(totals(list))){
    if(!count)continue
    const sample=()=>pick(list.findIndex(r=>r.kind===kind))
    const k=button('',sample)
    k.append(el('span',seatKinds[kind].symbol,kind),el('b',count+' '+seatKinds[kind].label.toLowerCase()))
    k.title='Open an example'
    key.append(k)
  }
  pick(initial)
  wrap.append(art,inspector)
  return wrap
}

export function mapForResult(f,issue,statement){
  const selected=f.cases.filter(c=>c.items.some(item=>(!issue||issue===item.issue)&&(!statement||statement===item.statement)))
  if(!selected.length)return
  const details=el('details',null,'searchPlane')
  details.append(el('summary','Explore '+selected.length+' matching decision'+(selected.length===1?'':'s')+' by plane'))
  details.ontoggle=()=>{
    if(!details.open||details.children.length>1)return
    details.append(el('p','Select a seat or outcome. Decisions are ordered by completion date. Each matching decision keeps all its entries.','seatNote'),drawBoard(seats(selected)))
  }
  return details
}

let deck,index=0,edition
const responses=new Map()
function navigate(i,show=false){
  index=i
  history.replaceState(null,'',location.pathname+cabinURL(deck[i].f.page,show))
  render(show)
}
function focusCabin(){
  $('cabinTitle').focus({preventScroll:true})
  $('cabin').scrollIntoView({block:'start'})
}
function go(i){
  navigate(i,responses.has(i))
  focusCabin()
}
function ask(round){
  const {list,prompt}=round
  const quiz=el('div',null,'predict')
  const card=el('div',null,'prediction')
  const choices=el('div',null,'dialGuess')
  const guess=el('input')
  guess.type='range';guess.min=0;guess.max=list.length;guess.value=Math.floor(list.length/2)
  guess.id='seatGuess'
  guess.setAttribute('aria-label',prompt)
  const count=el('output')
  count.htmlFor.add(guess.id)
  const art=el('div',null,'airPanel')
  const {plane,buttons}=aircraft(list,()=>{})
  plane.setAttribute('aria-hidden','true')
  for (const b of buttons){
    b.removeAttribute('aria-label')
    b.className='seat';b.textContent='';b.tabIndex=-1;b.disabled=true
  }
  const update=()=>{
    count.textContent=guess.value+' of '+list.length
    for(const [i,b] of buttons.entries())b.classList.toggle('guessLit',i<+guess.value)
  }
  guess.oninput=update
  update()
  function shift(by){
    const b=button(by>0?'+':'−',()=>{guess.value=+guess.value+by;update()})
    b.setAttribute('aria-label',by>0?'Add one':'Subtract one')
    return b
  }
  choices.append(shift(-1),count,shift(1))
  const reveal=button('Reveal the decisions →',()=>{
    responses.set(index,Number(guess.value))
    navigate(index,true)
    focusCabin()
  },'checkGuess')
  reveal.id='revealFlight'
  card.append(el('h3',prompt),choices,guess,reveal)
  art.append(plane,el('p','One seat stands for one decision. Move the slider to make your guess.','seatNote'))
  quiz.append(card,art)
  return quiz
}
function render(show){
  const round=deck[index]
  const {f,list,why,value,kind}=round
  $('roundFlight').textContent=(carriers[f.carrier]||f.carrier)+' · '+date(f.date)
  $('routeFlight').textContent=(airports[f.from]||f.from)+' → '+(airports[f.to]||f.to)
  $('pickFlight').value=index
  const title=$('cabinTitle')
  const body=$('flightGame')
  const footer=$('cabinFoot')
  const guessed=responses.get(index)
  body.replaceChildren()
  footer.replaceChildren()
  if(!show){
    title.textContent='One flight. '+list.length+' decisions.'
    body.append(ask(round))
    footer.append(button('Show me without guessing',()=>{navigate(index,true);focusCabin()}))
  }else{
    const answer=kind==='both'?'included a remedy and a dismissal':kind==='order'?'ordered compensation':'showed only a dismissal'
    title.textContent=value+' of '+list.length+' '+answer+'.'
    const read=el('div',null,'seatSummary')
    if(guessed!==undefined){
      const msg=guessed===value?'Exactly right!':'Your guess was '+guessed+'.'
      read.append(el('b',msg))
    }
    read.append(el('span',why+' Tap a seat to read the entry.'))
    const start=Math.max(list.findIndex(seat=>seat.kind===kind),0)
    body.append(read,drawBoard(list,start))
    const next=button(index===deck.length-1?'Start again ↻':'Next flight →',()=>{
      if(index===deck.length-1)responses.clear()
      go((index+1)%deck.length)
    },'checkGuess')
    next.id='nextFlight'
    const again=button('Guess again',()=>{responses.delete(index);go(index)})
    const share=button('Copy this result',async()=>{
      const href=location.origin+location.pathname+cabinURL(f.page,true)
      try{await navigator.clipboard.writeText(href);share.textContent='Copied without your guess'}
      catch{share.replaceWith(link('Link to this result',href))}
    })
    share.id='shareCabin'
    footer.append(next,again,share)
  }
  $('flightSource').replaceChildren(
    link('Read the archived report','./departures/'+f.page+'/'),
    link('Agency results ↗',official(f.flight,f.date)),
    el('span','Records saved '+date(edition)))
}
function sync(){
  if(!deck||!isCabin())return
  const params=new URLSearchParams(location.hash.slice(1))
  index=Math.max(0,deck.findIndex(r=>r.f.page===params.get('cabin')))
  render(params.get('show')==='1')
}
async function init(){
  const response=await fetch('./cabin.json')
  if(!response.ok)throw Error()
  const db=await response.json()
  edition=db.retrieved
  deck=makeDeck(db)
  deck.forEach(({f},i)=>$('pickFlight').add(new Option((i+1)+' / '+deck.length+' · '+f.flight,i)))
  $('pickFlight').onchange=e=>navigate(Number(e.target.value),responses.has(Number(e.target.value)))
  $('playNow').onclick=e=>{
    e.preventDefault()
    $('cabinTab').click()
    responses.clear()
    navigate(0)
    focusCabin()
  }
  window.addEventListener('hashchange',sync)
  window.addEventListener('popstate',sync)
  window.addEventListener('cabinopen',()=>navigate(index,responses.has(index)))
  sync()
  if(location.hash.startsWith('#cabin=')&&scrollY===0){
    requestAnimationFrame(()=>{if(isCabin()&&scrollY===0)$('flightViews').scrollIntoView()})
  }
}
if($('cabin'))init().catch(()=>{
  $('cabinTitle').textContent='Couldn’t open the flight examples.'
  $('flightGame').replaceChildren(link('Browse the archived reports','./departures/'))
})
