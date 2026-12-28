import test from 'node:test'
import assert from 'node:assert/strict'
import sample from '../engine/sample.json' with {type:'json'}
import {produce} from '../engine/produce.mjs'
import {adapt,fork} from '../engine/ancestry.mjs'
import {scan,apply,undo,search} from '../engine/projection.mjs'
import {buyer,nobody,other} from '../engine/catalog.mjs'

test('two Tevm histories change a real sale and leave the other order intact',async()=>{
  const raw=await produce()
  const graph=adapt(raw)
  assert.deepEqual(raw.A.state[1],['2400',buyer])
  assert.deepEqual(raw.B.state[1],['2200',nobody])
  assert.equal(raw.A.dryRun,'reverted')
  assert.equal(raw.B.dryRun,'success')
  for(const side of ['A','B']){
    const b=raw[side]
    const observations=branch=>branch.blocks.map(({height,call,event,receipt})=>({height,call,event,
      gas:receipt.gasUsed,status:receipt.status,logs:receipt.logs.map(l=>[l.address,l.topics,l.data])}))
    assert.deepEqual(observations(b),observations(sample[side]))
    assert.deepEqual(b.state,sample[side].state)
    assert.equal(b.failure.receipt.blockNumber,'12')
    assert.ok(b.blocks.every(({receipt})=>receipt.status==='success'))
    assert.deepEqual(b.state[4],['1400',other])
    assert.equal(b.failure.receipt.status,'reverted')
    assert.deepEqual(b.failure.receipt.logs,[])
    assert.match(b.failure.reason,side==='A'?/unavailable/:/price changed/)
    assert.deepEqual(b.state[1],b.after)
  }
  const index=scan(graph,'A11',6)
  assert.deepEqual(search(index,'solar','available'),[])
  assert.equal(index.orders[buyer+'/1'].price,'2400')
  const plan=fork(graph,index.tip,'B11')
  assert.deepEqual(plan,{ancestor:'S8',undo:['A11','A10','A9'],replay:['B9','B10','B11']})
  for(const id of plan.undo) undo(index,graph.blocks[id])
  for(const id of plan.replay) apply(index,graph.blocks[id],6)
  assert.deepEqual(index.listings[1],{price:'2200',buyer:null,updated:'B10'})
  assert.deepEqual(search(index,'solar','available'),['1'])
  assert.deepEqual(Object.values(index.orders),[{id:'4',price:'1400',buyer:other,block:'S8'}])
  assert.deepEqual(index,scan(graph,'B11',6))
})
