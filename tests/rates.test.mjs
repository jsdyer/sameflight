import {positions, revisions, span} from '../web/rate-model.mjs';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
test('Keep revisions and gaps separate from zeros',()=>{
  const [now,then]=JSON.parse(readFileSync('web/airline-rates.json'));
  assert.equal(span(now),'Jul 2025 to Jun 2026');
  assert.deepEqual(revisions(now,then).find(r=>r.name==='Air Canada'),{name:'Air Canada',q:'2025-09',previous:4.3,current:4.4});
  assert.deepEqual(positions([{rates:[0,'—','N/A',4]}]).plots,[[100,null,null,0]]);
});
