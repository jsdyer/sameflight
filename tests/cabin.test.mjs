import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {seats,totals,makeDeck,cabinURL,isCabin} from '../web/cabin-model.mjs'
const source=JSON.parse(readFileSync('scripts/example-departures.json'))
test('preserved examples answer three different questions',()=>{
  const deck=makeDeck(source)
  assert.deepEqual(deck.map(d=>[d.f.flight,d.list.length,d.value]),[['F81100',26,22],['WS1877',7,3],['AC186',3,3]])
  assert.ok(deck[0].list.filter(c=>c.kind==='order').every(c=>c.items.some(r=>r.statement==='Order to compensate for inconvenience')))
  assert.deepEqual(totals(deck[0].list),{order:22,both:0,dismissed:4,other:0})
  assert.deepEqual(totals(deck[1].list),{order:4,both:3,dismissed:0,other:0})
  assert.equal(deck[2].list.reduce((n,c)=>n+c.items[0].rows,0),4)
  assert.equal(deck[0].list[0].when,'2024-05-10')
  assert.equal(deck[0].list.at(-1).when,'2026-09-15')
})
test('an unrecognized item has its own symbol and a repeated decision stays one seat',()=>{
  const many=Array.from({length:50},(_,id)=>({id:String(id),items:[{date:'2026-02-01',statement:'Unclassified',rows:3}]}))
  assert.equal(totals(seats(many)).other,50)
  assert.equal(seats(many).length,50)
})
test('game links never replace a route, a local import, rates, or year selection',()=>{
  const testURL=s=>isCabin(new URL('https://coolcode.ca/sameflight/'+s))
  for(const route of ['?year=2023','?origin=YHZ','#import','#rates','#AC-AC186-2025-05-01-YVR-YYZ','#flights'])assert.equal(testURL(route),false)
  assert.equal(testURL(''),true)
  assert.equal(testURL(cabinURL('f81100-2024-01-27',true)),true)
})
