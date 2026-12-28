import {adapt,fork} from './ancestry.mjs'
import {scan,apply,undo} from './projection.mjs'
import {inputs,nobody} from './catalog.mjs'
export const policies={retention:6,confirmations:2,fault:'normal',pause:false}
export const modes={normal:'In order',drop:'Drop a block',duplicate:'Duplicate a block',reorder:'Reverse delivery',offline:'Disconnect'}
export function settings(value){
  const {retention,confirmations,fault,pause}=value
  if(![2,6,12].includes(retention)||![0,2,6].includes(confirmations)||!Object.hasOwn(modes,fault)||typeof pause!=='boolean') throw Error('Unsupported feed settings')
  return {retention,confirmations,fault,pause}
}
export function create(raw,options=policies,side='A'){
  inputs(raw.config)
  const graph=adapt(raw),prefs=settings(options)
  if(!['A','B'].includes(side)) throw Error('Unknown client')
  return {raw,graph,prefs,side,index:scan(graph,graph.tips[side],prefs.retention),job:null,history:[]}
}
function note(s,kind,id=null){
  s.history.unshift({kind,id})
  s.history.length=Math.min(s.history.length,100)
}
export function configure(s,options){
  if(s.job) throw Error('Finish the switch first')
  const prefs=settings(options)
  if(prefs.retention!==s.prefs.retention) s.index=scan(s.graph,s.index.tip,prefs.retention)
  s.prefs=prefs
}
export function begin(s){
  if(s.job) throw Error('Switch already running')
  const target=s.side==='A'?'B':'A'
  const plan=fork(s.graph,s.index.tip,s.graph.tips[target])
  const {fault}=s.prefs
  const queue=plan.replay.slice()
  if(fault==='drop') queue.splice(1,1)
  if(fault==='duplicate') queue.splice(1,0,queue[0])
  if(fault==='reorder') queue.reverse()
  s.job={target,phase:'delivering',queue,received:[],...plan}
  note(s,'Switch requested')
}
export function tick(s){
  const j=s.job
  if(!j) return
  if(j.phase==='delivering'){
    const id=j.queue.shift()
    if(j.received.includes(id)) note(s,'Duplicate ignored',id)
    else {
      const parent=s.graph.blocks[id].parent
      if(parent!==j.ancestor&&!j.received.includes(parent)) note(s,'Buffered before parent',id)
      else note(s,'Received',id)
      j.received.push(id)
    }
    if(s.prefs.fault==='offline'&&j.received.length===1){j.phase='offline';note(s,'Disconnected');return}
    if(j.queue.length) return
    if(j.received.length!==j.replay.length){j.phase='gap';note(s,'Missing delivery',missing(s)[0]);return}
    if(j.undo.length>s.index.journal.length){j.phase='rescan';note(s,'Retention exceeded');return}
    j.phase='undo'
  } else if(j.phase==='undo'){
    const id=j.undo.shift()
    undo(s.index,s.graph.blocks[id])
    note(s,'Removed',id)
    if(!j.undo.length) j.phase=s.prefs.pause?'paused':'replay'
  } else if(j.phase==='replay'){
    const id=j.replay.shift()
    apply(s.index,s.graph.blocks[id],s.prefs.retention)
    note(s,'Applied',id)
    if(!j.replay.length) finish(s)
  } else throw Error('Manual recovery required')
}
export function missing(s){return s.job.replay.filter(id=>!s.job.received.includes(id))}
export function resume(s){
  const j=s.job
  if(j.phase==='paused') j.phase='replay'
  else if(['offline','gap'].includes(j.phase)){
    note(s,j.phase==='offline'?'Reconnected':'Requested missing blocks')
    j.queue=missing(s)
    j.phase='delivering'
  } else if(j.phase==='rescan'){
    s.index=scan(s.graph,s.graph.tips[j.target],s.prefs.retention)
    for(const id of j.undo) note(s,'Orphaned',id)
    note(s,'Rescanned from deployment')
    finish(s)
  }
}
function finish(s){
  s.side=s.job.target
  s.job=null
  if(!verify(s)) throw Error('Index mismatch. Reset the sample to recover.')
  note(s,'Index verified',s.index.tip)
}
export function cancel(s){
  s.job=null
  s.index=scan(s.graph,s.graph.tips[s.side],s.prefs.retention)
  note(s,'Switch cancelled')
}
function normalized(value){
  if(Array.isArray(value)) return value.map(normalized)
  if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(k=>[k,normalized(value[k])]))
  return value
}
const equal=(a,b)=>JSON.stringify(normalized(a))===JSON.stringify(normalized(b))
export function verify(s){
  const tip=s.graph.tips[s.side]
  if(s.job||!equal(s.index,scan(s.graph,tip,s.prefs.retention))) return false
  const states=Object.fromEntries(Object.entries(s.index.listings).map(([id,v])=>[id,[v.price,v.buyer??nobody]]))
  return equal(states,s.raw[s.side].state)
}
export const running=s=>['delivering','undo','replay'].includes(s?.job?.phase)
export const storageKey='observatory:session'
export function serialize({graph,...s}){return JSON.stringify({version:2,...s})}
export function restore(text,sample){
  if(text.length>500000) throw Error('Saved run exceeds the storage limit')
  const data=JSON.parse(text)
  if(data.version===1) return create(sample,{...policies,confirmations:data.confirmations},data.side)
  if(data.version!==2) throw Error('Unsupported saved run')
  const result=create(data.raw,data.prefs,data.side)
  if(!verify(result)||!verify(create(data.raw,data.prefs,data.side==='A'?'B':'A'))) throw Error('Cached receipts disagree with Tevm state')
  if(data.job){
    // Validate an interrupted checkpoint by reproducing only bounded local feed transitions.
    begin(result)
    for(let steps=0;!equal(result.job,data.job);steps++){
      if(steps>48||!result.job) throw Error('Invalid switch checkpoint')
      if(running(result))tick(result)
      else resume(result)
    }
  }
  if(!equal(result.index,data.index)) throw Error('Damaged index checkpoint')
  if(!Array.isArray(data.history)||data.history.length>100||data.history.some(e=>typeof e.kind!=='string'||e.kind.length>60||e.id!==null&&(typeof e.id!=='string'||!Object.hasOwn(result.graph.blocks,e.id)))) throw Error('Damaged session log')
  result.history=data.history
  return result
}
export function importRecipe(text){
  if(new TextEncoder().encode(text).length>4096) throw Error('Recipes are limited to 4 KB.')
  const data=JSON.parse(text)
  if(data.version!==1||data.type!=='observatory-recipe')throw Error('Select a version 1 Observatory recipe.')
  return {config:inputs(data.config),prefs:settings(data.prefs)}
}
export function recipe(s){return JSON.stringify({type:'observatory-recipe',version:1,config:s.raw.config,prefs:s.prefs},null,2)}
