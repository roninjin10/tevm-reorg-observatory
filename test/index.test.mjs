import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import sample from '../engine/sample.json' with {type:'json'}
import {create,restore,serialize,configure,policies,begin,tick,resume,running,verify,cancel,missing,recipe,importRecipe} from '../engine/session.mjs'
import {adapt,path} from '../engine/ancestry.mjs'
import {apply,scan,finality,undo} from '../engine/projection.mjs'
import {buyer,other} from '../engine/catalog.mjs'

const run=(s)=>{let i=0;while(running(s)){tick(s);assert.ok(++i<=40)}}
for(const fault of ['normal','duplicate','drop','reorder','offline']){
 test('reopen every checkpoint, pause across undo and replay · '+fault,()=>{
  let s=create(sample,{...policies,fault,pause:true})
  const pristine=structuredClone(s.index)
  begin(s)
  for(let n=0;s.job&&n<40;n++){
    s=restore(serialize(s),sample)
    if(running(s))tick(s)
    else{
      const phase=s.job.phase
      if(phase==='paused'){
        assert.equal(s.index.tip,'S8')
        assert.deepEqual(s.index.listings['1'],{price:'2600',buyer:null,updated:'S2'})
        assert.deepEqual(s.index.orders,{[other+'/4']:pristine.orders[other+'/4']})
      }else{
        assert.deepEqual(s.index,pristine)
        if(fault==='drop')assert.deepEqual(missing(s),['B10'])
        else assert.equal(phase,'offline')
      }
      resume(s)
    }
  }
  assert.equal(s.side,'B')
  assert.ok(verify(s))
  if(fault==='duplicate')assert.equal(s.history.filter(e=>e.kind==='Duplicate ignored').length,1)
  if(fault==='reorder')assert.equal(s.history.filter(e=>e.kind==='Buffered before parent').length,2)
  assert.deepEqual(s.index,scan(s.graph,'B11',6))
  configure(s,policies)
  begin(s);run(s)
  assert.deepEqual(s.index,pristine)
 })
}
test('retention blocks partial undo and offers bounded rescan',()=>{
  const s=create(sample,{...policies,retention:2})
  begin(s);run(s)
  assert.equal(s.job.phase,'rescan')
  assert.equal(s.index.tip,'A11')
  resume(s)
  assert.equal(s.index.journal.length,2)
  assert.equal(s.index.tip,'B11')
  assert.ok(verify(s))
})
test('cancel is isolated, policy is explicit, tampering fails comparisons',()=>{
  const a=create(sample),b=create(sample)
  assert.equal(finality(a.index,'A9',2),'Confirmed')
  assert.equal(finality(a.index,'A10',2),'Pending')
  assert.equal(finality(a.index,'B9',0),'Outside index')
  begin(a)
  for(let i=0;i<5;i++)tick(a)
  assert.ok(!a.index.orders[buyer+'/1'])
  assert.equal(b.index.orders[buyer+'/1'].price,'2400')
  cancel(a)
  assert.deepEqual(a.index,b.index)
  a.index.search[1].available=true
  assert.ok(!verify(a));assert.ok(verify(b))
  assert.throws(()=>restore(serialize(a),sample),/Damaged/)
  assert.throws(()=>apply(b.index,b.graph.blocks.A11,6),/parent/)
  assert.throws(()=>undo(b.index,b.graph.blocks.B11),/unavailable/)
})
test('reject broken ancestry, oversized inputs, bad prices and unknown schemas',()=>{
  const data=structuredClone(sample)
  data.B.blocks[4].parentHash='0x'
  assert.throws(()=>adapt(data),/ancestry/)
  const altered=structuredClone(sample)
  altered.B.blocks[2].event.price='3322'
  assert.throws(()=>adapt(altered),/diverged/)
  const s=create(sample)
  assert.throws(()=>path(s.graph,'bad'),/path/)
  assert.throws(()=>restore('{"version":99}',sample),/Unsupported/)
  assert.throws(()=>restore(' '.repeat(500001),sample),/exceeds/)
  assert.throws(()=>importRecipe(' '.repeat(4097)),/4 KB/)
  const json=recipe(s)
  assert.deepEqual(importRecipe(json),{config:s.raw.config,prefs:policies})
  for(const price of ['0','1.2','-5','1e6','1'.repeat(25)])assert.throws(()=>importRecipe(json.replace('2400',price)),/whole/)
})
test('v1 fixture migrates and reopens as v2',()=>{
  const s=restore(readFileSync('fixtures/upgrade-v1.json','utf8'),sample)
  assert.equal(s.index.tip,'B11')
  assert.equal(s.prefs.confirmations,6)
  assert.equal(JSON.parse(serialize(s)).version,2)
  assert.deepEqual(restore(serialize(s),sample).index,s.index)
})
test('reject damage to the inactive client, jobs or journal while reopening',()=>{
  const s=create(sample)
  begin(s)
  const saved=serialize(s)
  const corrupted=JSON.parse(saved)
  corrupted.raw.B.state[1][0]='100'
  assert.throws(()=>restore(JSON.stringify(corrupted),sample),/disagree/)
  const job=JSON.parse(saved)
  job.job.queue.push('A12')
  assert.throws(()=>restore(JSON.stringify(job),sample),/checkpoint/)
  const journal=JSON.parse(saved)
  journal.index.journal[0].block='S1'
  assert.throws(()=>restore(JSON.stringify(journal),sample),/checkpoint/)
})
