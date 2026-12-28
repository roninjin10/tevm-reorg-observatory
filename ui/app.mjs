import './guide.mjs'

import sample from '../engine/sample.json' with {type:'json'}
import {create,configure,restore,serialize,storageKey,begin,running,tick,resume,missing,cancel,verify,modes,recipe,importRecipe} from '../engine/session.mjs'
import {search,finality} from '../engine/projection.mjs'
import {art,inputs,name,buyer,other,nobody} from '../engine/catalog.mjs'
import {icon} from './icons.mjs'

const $=selector=>document.querySelector(selector)
const dialog=$('dialog')
const escape=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const money=value=>BigInt(value).toLocaleString('en-US')+' pts'
const short=hash=>escape(hash.slice(0,8)+'…'+hash.slice(-5))
const labels={Sold:'Artwork sold',Repriced:'Price updated',Listed:'Artwork listed',Checked:'Listing checked'}
const whichPage=()=>['events','buyers'].includes(location.hash.slice(1))?location.hash.slice(1):'observatory'
const action=(act,label,cls='',extra='')=>`<button type="button" data-act="${act}" class="${cls}" ${extra}>${label}</button>`
const tool=(act,title,path)=>action(act,icon(path),'tool',`title="${title}" aria-label="${title}"`)
const options=(list,value)=>Object.entries(list).map(([id,text])=>`<option value="${id}" ${String(value)===id?'selected':''}>${text}</option>`).join('')
const select=(id,label,list,value)=>`<label class="select"><select name="${id}" aria-label="${label}">${options(list,value)}</select>${icon('down',15)}</label>`
const field=(label,content)=>`<div class="field"><span>${label}</span>${content}</div>`
const pair=(key,value)=>`<div class="pair"><span>${key}</span><strong>${value}</strong></div>`
const body=(title,content)=>`<div class="modal-head"><h2 id="dialog-title">${title}</h2>${tool('close','Close','close')}</div><div class="modal-body">${content}</div>`
const announce=text=>$('#announcement').textContent=text

let s, timer, worker, interrupted=false, message='', saved=null, locked=false
let query='',status='all',eventFilter='all',buyerFilter='all'
for(const btn of document.querySelectorAll('.tools button'))btn.innerHTML=icon(btn.dataset.act,20)
function warn(text){
  const button=locked?action('reload','Reload','inline'):action('reset','Reset sample','inline')
  $('#warning').innerHTML=`${escape(text)} ${button}`
}
function conflict(){
  locked=true
  stop()
  dialog.close()
  warn('Another tab updated this run. Reload to use its saved checkpoint.')
}
try{
  saved=localStorage.getItem(storageKey)
  s=saved?restore(saved,sample):create(sample)
  interrupted=running(s)
}catch(error){
  s=create(sample)
  warn('Could not load the saved run. '+error.message+'. Showing the sample.')
}
function persist(){
  if(locked)return
  try{
    if(localStorage.getItem(storageKey)!==saved)return conflict()
    const current=serialize(s)
    if(current===saved)return
    localStorage.setItem(storageKey,current)
    saved=current
  }catch{warn('Storage unavailable. This run is in memory only. Enable site storage before reopening.')}
}
window.addEventListener('storage',event=>{
  if((event.key===storageKey||event.key===null)&&event.newValue!==saved)conflict()
})

function discarded(id){
  return !s.index.chain.includes(id)&&((s.side==='B'&&id[0]==='A')||s.history.some(v=>v.id===id&&['Removed','Orphaned'].includes(v.kind)))
}
function blockState(id){
  if(s.index.chain.includes(id))return 'Canonical'
  if(s.job?.replay.includes(id))return 'Awaiting replay'
  return discarded(id)?'Orphaned':'Alternate'
}
function timeline(){
  const depth=s.raw.config.depth, j=s.job
  const end=8+depth, current=s.index.tip
  const previous=$('#sky .scroll')
  const mark=Number(previous?.dataset.depth)===depth?previous.scrollLeft:undefined
  const dashed=new Set()
  const compact=matchMedia('(max-width:650px)').matches
  const first=compact?7:5
  const start=compact?8:7, split=compact?26:42, finish=compact?89:85
  const step=(finish-split)/(depth+.25)
  const x=h=>h<=8?start+(split-start)*(h-first)/(8-first):split+step*(h-8+.25)
  let lines='',stars=''
  const line=(d,cls)=>lines+=`<path class="${cls}" d="${d}" vector-effect="non-scaling-stroke"/>`
  const node=(id,h,y,cls)=>{
    const b=s.graph.blocks[id], isHead=current===id
    const state=blockState(id)
    const explanation=`${state} ${id[0]==='S'?'shared ':'branch '+id[0]+' '}block ${h}, ${b.event?labels[b.event.kind]:'Deployment'}`
    const gone=state==='Orphaned'
    const latest=s.history[0]
    const effect=j&&latest?.id===id?(latest.kind==='Removed'?'unwind':latest.kind==='Applied'?'arrive':''):''
    stars+=`<button class="star ${effect} ${cls} ${isHead?'head':''} ${gone?'gone':''}" data-act="block:${id}" aria-label="${explanation}" title="${explanation}" style="left:${x(h)}%;top:${y}%">
    <span class="light"></span><span class="height">#${h}</span></button>`
  }
  for(let h=first;h<=8;h++)node('S'+h,h,50,'shared')
  line(`M0 50H${split}`,'solid')
  for(const side of ['A','B']){
    const y=side==='A'?22:78
    const bend=x(9)-split
    const curve=`M${split} 50 C${split+bend*.46} 50 ${split+bend*.56} ${y} ${x(9)} ${y}`
    for(let h=9;h<=end;h++){
      const id=side+h,state=blockState(id)
      const cls=state==='Canonical'?'solid':'alternate'
      const segment=h===9?curve:`M${x(h-1)} ${y} H${x(h)}`
      line(segment,cls)
      node(id,h,y,cls)
      if(cls==='alternate')dashed.add(state)
      if(h===end)stars+=`<span class="line-name ${cls}" style="top:${y}%;left:${finish+3}%">${state}</span>`
    }
  }
  const depthText=depth+' blocks'
  const control=j?action('cancel',icon('close',16)+' Cancel','btn'):`
  ${action('reset',icon('reset'),'btn square','title="Reset sample" aria-label="Reset sample"')}
  ${action('settings',depthText+icon('down',15),'btn depth','aria-label="Change reorg depth and settings"')}
  ${action('switch',icon('fork',18)+(s.side==='A'?'Simulate reorg':'Restore original'),'btn primary')}`
  $('#sky').innerHTML=`<div class="sky-head"><h2>Chain timeline</h2>${action('help',icon('info',16),'info','aria-label="Timeline guide"')}<div class="controls">${control}</div></div>
  <div class="scroll" data-depth="${depth}"><div class="constellation" style="min-width:${depth===12?(compact?890:1260):depth===6?(compact?450:660):0}px">
    <svg class="tracks" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${lines}</svg>${stars}
  </div></div>
  <div class="legend"><span><i class="segment"></i>Canonical</span><span><i class="segment alt"></i>${[...dashed].join(' / ')}</span>
  <span class="hint">${icon('pointer',15)}Select a block to inspect</span></div>`
  if(depth!==3) $('#sky .scroll').scrollLeft=mark??9999
}
function checkpoint(){
  const j=s.job
  let html=message
  if(j){
    const num=s.raw.config.depth
    const label={
      delivering:`Delivering branch ${j.target} · ${j.received.length} of ${num} received`,
      undo:`Removing old blocks · ${j.undo.length} left`,
      replay:`Replaying branch ${j.target} · ${j.replay.length} left`,
      gap:`Block #${missing(s)[0]?.slice(1)} is missing. The old index is intact.`,
      offline:'Feed disconnected. Buffered events are saved.',
      paused:'Paused after undo at #8. Reopen this page or resume replay.',
      rescan:`${num} blocks changed. Only ${s.prefs.retention} undo records remain. Rescan ${8+num} blocks from deployment.`
    }[j.phase]
    const next=interrupted?'Resume switch':({gap:'Fetch missing',offline:'Reconnect',paused:'Resume replay',rescan:'Rescan branch'})[j.phase]
    html=`${icon('pulse')}<span>${interrupted?'Saved checkpoint · ':''}${label}</span>${next?action('resume',next,'btn primary'):''}`
  }else if(message)html=`${icon('Checked')}<span>${escape(message)}</span>${action('verify','View proof','inline')}${tool('dismiss','Dismiss','close')}`
  $('#checkpoint').innerHTML=html
}
function listing(id){
  const item=s.index.listings[id],a=art[id],sold=item.buyer
  return `<button class="card" data-act="art:${id}"><div class="frame"><img src="./${id}.jpg" alt=""><span class="tag ${sold?'sold':''}"><i></i>${sold?'Sold':'Available'}</span></div>
  <div class="caption"><div><h3>${a.title}</h3><span>${a.artist}</span></div><strong>${money(item.price)}</strong></div></button>`
}
function noData(text,reset='clear'){
  return `<div class="empty">${icon('search',25)}<h3>${text}</h3>${action(reset,'Clear filters','inline')}</div>`
}
function grid(){
  const ids=search(s.index,query,status)
  $('#cards').innerHTML=ids.map(listing).join('')||noData('No paintings match')
  announce(ids.length+' paintings')
}
function activity(){
  let entries=s.index.chain.slice().reverse().filter(id=>s.graph.blocks[id].event).map(id=>({id}))
  if(s.history.length)entries=[...s.history.filter(row=>!['Received','Switch requested'].includes(row.kind)),...entries]
  return `<aside><div class="aside-head">${icon('pulse',21)}<h2>Live activity</h2>${tool('settings','Feed controls','filters')}</div><div class="rows">
  ${entries.slice(0,6).map(({id,kind})=>{
    const block=s.graph.blocks[id],e=block?.event
    const type=kind==='Removed'?'reset':kind==='Index verified'?'shield':kind&&kind!=='Applied'?'fork':e?.kind??'block'
    return action(id?'block:'+id:'history',`<span class="event-icon ${type}">${icon(type,17)}</span><span class="event-text"><b>${escape(kind??labels[e.kind])}</b><small>${e?art[e.art].title:'Local feed'}</small></span>${id?`<code>#${block.height}</code>`:''}`,'event')
  }).join('')}</div><a class="see" href="#events">View event log ${icon('right',16)}</a></aside>`
}
function clearFilters(){
  query='';status='all';buyerFilter='all';eventFilter='all'
  $('#workspace').replaceChildren()
}
function marketplace(){
  if($('.market'))$('aside').outerHTML=activity()
  else $('#workspace').innerHTML=`<div class="split"><section class="market"><div class="section-head"><h2>Marketplace</h2>
    <label class="search">${icon('search',18)}<input id="query" type="search" autocomplete="off" maxlength="80" aria-label="Search artworks" placeholder="Search artworks…" value="${escape(query)}"></label>
    ${select('status','Filter by status',{all:'All statuses',available:'Available',sold:'Sold'},status)}
  </div><div id="cards"></div></section>${activity()}</div>`
  grid()
}
function orders(){
  const list=Object.values(s.index.orders).filter(e=>buyerFilter==='all'||e.buyer===buyerFilter).reverse()
  if(!$('[name=buyer]'))$('#workspace').innerHTML=`<section><div class="section-head"><h2>Buyer history</h2>${select('buyer','Filter by buyer',{all:'All buyers',[buyer]:name(buyer),[other]:name(other)},buyerFilter)}</div>
  <div class="table"></div><p class="note"></p></section>`
  $('#workspace .note').textContent=`Orders follow the indexed history. Confirmation labels require ${s.prefs.confirmations} later blocks.`
  $('.table').innerHTML=list.map(row=>`<button class="order" data-act="block:${row.block}"><img alt="" src="./${row.id}.jpg"><span><b>${art[row.id].title}</b><small>${name(row.buyer)} · #${row.block.slice(1)}</small></span>
    <strong>${money(row.price)}</strong><span class="policy">${finality(s.index,row.block,s.prefs.confirmations)}</span>${icon('right')}</button>`).join('')||noData('No orders for this buyer')
}
function events(){
  const ids=Object.keys(s.graph.blocks).filter(id=>eventFilter==='all'||(eventFilter==='index'?s.index.chain.includes(id):id[0]===eventFilter)).sort((a,b)=>s.graph.blocks[b].height-s.graph.blocks[a].height)
  if(!$('[name=events]'))$('#workspace').innerHTML=`<section><div class="section-head"><h2>Event log</h2>${action('history','Feed history','btn')}${action('proof','Tevm results','btn')}${select('events','Filter events',{all:'All blocks',index:'Indexed',A:'Branch A',B:'Branch B',S:'Shared'},eventFilter)}</div>
    <div class="table"></div></section>`
  $('.table').innerHTML=ids.map(id=>{
      const {event:e,hash,height}=s.graph.blocks[id]
      return `<button class="log-row" data-act="block:${id}"><code class="${s.index.chain.includes(id)?'mint':'violet'}">${id[0]==='S'?'S':id[0]} #${height}</code>
      <span><b>${e?.kind??'Deployed'}</b><small>${e?art[e.art].title:'Gallery'}</small></span>
      <code class="hash">${short(hash)}</code><span class="policy">${finality(s.index,id,s.prefs.confirmations)}</span>${icon('right')}</button>`
    }).join('')
}
function render(){
  const ref=document.activeElement?.dataset.act
  timeline();checkpoint()
  const page=whichPage()
  document.querySelectorAll('nav a').forEach(el=>{if(el.hash==='#'+page)el.setAttribute('aria-current','page');else el.removeAttribute('aria-current')})
  if(page==='events')events()
  else if(page==='buyers')orders()
  else marketplace()
  if(ref&&!dialog.open){
    const replacement=ref==='switch'?'cancel':ref==='cancel'||ref==='resume'?(s.job?'cancel':'switch'):null
    const focusTarget=document.querySelector(`[data-act="${ref}"]`)??(replacement&&document.querySelector(`[data-act="${replacement}"]`))
    focusTarget?.focus({preventScroll:true})
  }
}

function receipt(raw){
  return `<details><summary>Raw Tevm receipt</summary><pre>${escape(JSON.stringify(raw,null,2))}</pre></details>`
}
function blockView(id){
  const b=s.graph.blocks[id],e=b.event,a=e&&art[e.art]
  const active=s.index.chain.includes(id)
  const state=blockState(id)
  const now=e&&s.index.listings[e.art]
  const sale=e?.kind==='Sold'
  let impact='The curator deployed the Gallery contract. Both clients start with this code.'
  if(sale){
    if(id[0]==='S')impact=`${name(e.buyer)} bought ${a.title} for ${money(e.price)} before the fork. This order stays on both branches.`
    else impact=active?`Removing this block will return ${a.title} to available search results and remove ${name(e.buyer)}’s ${money(e.price)} order. Branch B lists it for ${money(s.raw.config.replacement)}.`:
      `${name(e.buyer)}’s ${money(e.price)} order is absent. ${a.title} is available in search at ${money(now.price)}. Switching to A restores the sale.`
  }else if(e?.kind==='Repriced') impact=`This event changed ${a.title} from ${money(e.previous)} to ${money(e.price)}. Undo restores the previous price in the listing and search index.`
  else if(e?.kind==='Checked') impact=`The Gallery reported ${money(e.price)} and ${e.buyer===nobody?'no buyer':name(e.buyer)}. This event checks the index without changing the storefront.`
  else if(e?.kind==='Listed')impact=`${a.title} entered the marketplace for ${money(e.price)}. This listing predates the fork.`
  return body(`Block #${b.height}`,`<div class="eyebrow ${active?'mint':'violet'}">${state} · ${b.side==='S'?'Shared history':'Branch '+b.side}</div>
  ${e?`<div class="preview"><img src="./${e.art}.jpg" alt=""><div><h3>${a.title}</h3><small>${labels[e.kind]} · ${money(e.price)}</small></div></div>`:''}
  <p>${impact}</p>
  ${pair('Index status',finality(s.index,id,s.prefs.confirmations))}
  ${pair('Logical parent',b.parent??'Genesis')}
  ${pair('Call',escape(b.call.fn+'('+b.call.args.join(', ')+')'))}
  ${pair('Caller',escape(name(b.call.from)))}
  ${pair('Receipt',escape(b.receipt.status+' · '+b.receipt.gasUsed+' gas'))}
  ${pair('Native block',short(b.hash))}
  ${b.side==='S'?'<p class="note">Shared blocks display client A’s receipt. Both clients ran equivalent calls.</p>':''}
  <details><summary>Decoded event and native ancestry</summary><pre>${escape(JSON.stringify({event:e,hash:b.hash,parentHash:b.parentHash,call:b.call},null,2))}</pre></details>${receipt(b.receipt)}
  ${b.side==='S'?`<details><summary>Client B receipt</summary><pre>${escape(JSON.stringify(s.raw.B.blocks[b.height-1].receipt,null,2))}</pre></details>`:''}`)
}
function artView(id){
  const row=s.index.listings[id],item=art[id]
  return body(item.title,`<img class="large-art" src="./${id}.jpg" alt="${item.title} by ${item.artist}">
  ${pair('Artist',item.artist)}${pair('Status',row.buyer?'Sold':'Available')}${pair('Price',money(row.price))}${pair('Buyer',row.buyer?name(row.buyer):'None')}
  <h3>Indexed events</h3>${s.index.chain.slice().reverse().filter(k=>s.graph.blocks[k].event?.art===id).map(k=>{
    const b=s.graph.blocks[k]
    return action('block:'+k,`#${b.height} · ${labels[b.event.kind]} ${icon('right',16)}`,'linkrow')
  }).join('')}`)
}
function settingsView(){
  const c=s.raw.config,p=s.prefs
  if(s.job)return body('Simulation settings','<p>Finish or cancel the current switch before changing the simulation.</p>')
  return body('Simulation settings',`<form id="settings">
    <h3>Tevm scenario</h3>
    ${field('Painting',select('target','Painting',{1:art[1].title,2:art[2].title,3:art[3].title},c.target))}
    ${field('Reorg depth',select('depth','Reorg depth',{3:'3 blocks',6:'6 blocks',12:'12 blocks'},c.depth))}
    ${field('Sale price · pts',`<input name="price" aria-label="Sale price" required inputmode="numeric" maxlength="24" value="${c.price}">`)}
    ${field('Alternate price · pts',`<input name="replacement" aria-label="Alternate price" required inputmode="numeric" maxlength="24" value="${c.replacement}">`)}
    <p class="note">Changing these inputs rebuilds both histories in Tevm and starts on A. Points are whole synthetic units.</p>
    <h3>Feed and index</h3>
    ${field('Delivery',select('fault','Delivery',modes,p.fault))}
    ${field('Undo retention',select('retention','Undo retention',{2:'2 blocks',6:'6 blocks',12:'12 blocks'},p.retention))}
    ${field('Confirm after',select('confirmations','Confirm after',{0:'Immediately',2:'2 descendants',6:'6 descendants'},p.confirmations))}
    <label class="toggle"><input type="checkbox" name="pause" ${p.pause?'checked':''}>Pause after undo, before replay</label>
    <p class="note">Confirmation labels are informational. The simulated feed can replace confirmed blocks.</p>
    <details><summary>Import or export a recipe</summary>
    <p class="note">Exports the saved inputs and feed policy. Importing runs fresh clients. JSON only, up to 4 KB.</p>
    ${action('export','Export recipe','btn')} <label class="btn upload">Import recipe<input type="file" accept=".json,application/json" id="upload"></label></details>
    <p id="form-error" role="alert"></p><div class="actions">${action('close','Cancel','btn')}<button class="btn primary" type="submit">Apply settings</button></div>
  </form>`)
}
function listingChanges(){
  const changed=Object.keys(art).filter(id=>{
    const [price,buyer]=s.raw.A.state[id], [nextPrice,nextBuyer]=s.raw.B.state[id]
    return price!==nextPrice || buyer!==nextBuyer
  })
  return '<div id="branch-changes"><h3>Changed listings · '+changed.length+' of '+Object.keys(art).length+'</h3>'+
    (changed.map(id=>{
      const [a,first]=s.raw.A.state[id], [b,last]=s.raw.B.state[id]
      const delta=BigInt(b)-BigInt(a)
      return '<strong>'+escape(art[id].title)+'</strong>'+
        pair('A · original',money(a)+' · '+escape(name(first)))+
        pair('B · replacement',money(b)+' · '+escape(name(last)))+
        pair('Price change', (delta>0n?'+':'')+money(delta))
    }).join('') || '<p>Both tips have the same prices and buyers.</p>')+
    '<p class="note">Comparing final contract reads across both histories. Intermediate sales may differ even when the tips agree.</p></div>'
}
function comparison(){
  return body('Tevm results',`<p>Two independent memory clients deployed Gallery, listed six works and sold Alpine Haze before the fork. The final read and both probes below target ${art[s.raw.config.target].title}.</p>
  ${listingChanges()}
  ${['A','B'].map(side=>{
    const branch=s.raw[side], [price,who]=branch.state[s.raw.config.target]
    return `<h3>Branch ${side} · #${branch.blocks.length}</h3>${pair('Listing',money(price)+' · '+escape(name(who)))}
      ${pair('eth_call · buy at listed price',escape(branch.dryRun))}
      ${pair('Mined buy · '+money(branch.failure.call.args[1]),escape(branch.failure.receipt.status))}
      ${pair('After both probes',money(branch.after[0])+' · '+escape(name(branch.after[1])))}
      <p class="note">${escape(branch.failure.reason)}</p>${receipt(branch.failure.receipt)}`
  }).join('')}
  <p>The read-only eth_call commits nothing. The last buy on each client is an intentional failure mined one block past the displayed tip, excluded from the switch.</p>
  <details><summary>Addresses and final listing reads</summary><pre>${escape(JSON.stringify({gallery:s.raw.A.address,Alex:buyer,Sam:other,A:s.raw.A.state,B:s.raw.B.state},null,2))}</pre></details>`)
}
function verification(){
  if(s.job)return body('Verification paused','<p>Finish or cancel the switch to compare with a complete branch.</p>')
  if(!verify(s)) return body('Index mismatch','<p>The saved projection differs from a clean replay. Reset to the bundled sample to recover.</p>'+action('reset','Reset sample','btn'))
  return body('Index verified',`<p>Compared the complete index with a fresh replay of branch ${s.side} from deployment, then checked every listing against the Tevm storage reads captured at its tip.</p>
  ${pair('Canonical blocks',s.index.chain.length)}${pair('Listings',Object.keys(s.index.listings).length)}${pair('Search entries',Object.keys(s.index.search).length)}${pair('Buyer orders',Object.keys(s.index.orders).length)}${pair('Undo records',s.index.journal.length)}
  <p class="note">The rescan uses local receipts and the same projection rules. This is a consistency check, not a consensus proof.</p>${action('proof','See Tevm results '+icon('right',16),'inline')}`)
}
function help(){
  return body('How it works',`<p>Explore a marketplace as its last blocks are replaced. The sample opens on branch A, where Alex has bought Solar Drift.</p>
  <h3>1 · Inspect the sale</h3><p>Select the last mint star or a painting to see its event, transaction and receipt. Filter the marketplace to Available, or follow Alex in Buyer history.</p>
  <h3>2 · Simulate a reorg</h3><p>The feed chooses the other branch, reverses old blocks back to #8 and applies the replacement in order. Select a dimmed star to inspect the correction. Sam’s earlier purchase stays intact.</p>
  <h3>3 · Challenge the index</h3><p>Open settings to change prices, break delivery or pause after undo. Reopen this page to continue from the saved checkpoint. Verify index compares a full rescan with your result.</p>
  <details><summary>What is modeled?</summary><p>Two isolated Tevm clients execute real contract transactions. Their first eight matching calls and logs share logical block IDs. The fork, delivery order, confirmations and chosen tip are modeled locally. There is no live network or fork-choice protocol.</p>
  <p>The default run replays bundled Tevm receipts. Edits to the scenario run Tevm in a dedicated worker. Account names, art, prices and purchases are synthetic.</p></details>
  ${action('settings','Simulation settings '+icon('right',16),'inline')}`)
}
function show(key){
  const [kind,id]=key.split(':')
  const views={
    block:()=>blockView(id),art:()=>artView(id),settings:settingsView,help,proof:comparison,verify:verification,
    reset:()=>body('Reset to the sample?',`<p>Restore the original three-block sale, clear the feed history and discard this browser’s saved simulation.</p><div class="actions">${action('close','Cancel','btn')}${action('confirm','Reset sample','btn primary')}</div>`),
    history:()=>body('Feed history',s.history.map(row=>`<div class="pair"><span>${escape(row.kind)}</span>${row.id?action('block:'+row.id,row.id,'inline'):''}</div>`).join('')||'<p>No deliveries yet. Simulate a reorg to see the feed history.</p>'),
  }
  dialog.innerHTML=views[kind]()
  if(!dialog.open) dialog.showModal()
  dialog.scrollTop=0
  dialog.querySelector('button')?.focus({preventScroll:true})
}

function advance(){
  if(locked)return
  try{
    tick(s)
    if(!s.job)message=`${s.raw.config.depth} blocks replaced. ${art[s.raw.config.target].title} ${s.side==='B'?'is available again. Alex’s order was removed.':'is sold again. Alex’s order was restored.'}`
    refresh()
  }catch(error){
    cancel(s);persist();render()
    warn(error.message+' The previous branch was restored.')
  }
}
function refresh(){
  clearTimeout(timer)
  persist();render()
  if(!interrupted&&!locked&&running(s)&&!dialog.open){
    const delay=s.job.phase==='delivering'?120:Math.min(530,2200/s.raw.config.depth)
    timer=setTimeout(advance,delay)
  }
}
function stop(){
  if(worker){worker.terminate();worker=null}
  clearTimeout(timer)
}
function run({config,prefs}){
  if(!worker){
    if(locked)throw Error('Reload before running a new simulation.')
    worker=new Worker('./worker.js',{type:'module'})
    dialog.innerHTML=body('Running Tevm',`<p>Mining two ${config.depth+8}-block histories and checking reverted purchases…</p><progress aria-label="Running Tevm"></progress><div class="actions">${action('close','Cancel','btn')}</div>`)
    dialog.querySelector('button').focus()
    const fail=error=>{
      stop()
      dialog.innerHTML=body('Simulation failed',`<p>${escape(error)} The previous run is unchanged.</p>${action('settings','Review inputs','btn')}`)
    }
    worker.onerror=e=>fail(e.message||'Could not start the Tevm worker.')
    worker.onmessage=({data})=>{
      if(data.error)return fail(data.error)
      try{
        const candidate=create(data.raw,prefs)
        if(!verify(candidate))throw Error('Storage and events disagree.')
        s=candidate;clearFilters()
        message=`Two Tevm histories mined. Branch A is indexed at #${s.index.tip.slice(1)}.`
        stop();dialog.close();refresh()
      }catch(error){fail(error.message)}
    }
    timer=setTimeout(()=>fail('The 60-second execution limit was reached.'),60000)
    worker.postMessage(config)
  }
}
function reset(){
  try{
    if(localStorage.getItem(storageKey)!==saved)return conflict()
    localStorage.removeItem(storageKey)
    saved=null
  }catch{
    dialog.close()
    warn('Could not reset the saved run. Enable site storage and try again.')
    return
  }
  stop();s=create(sample);interrupted=false;message=''
  clearFilters()
  $('#warning').textContent=''
  dialog.close();location.hash='observatory';render();announce('Sample restored.')
}
dialog.addEventListener('close',()=>{
  if(worker)stop()
  if(!interrupted&&running(s))refresh()
})
dialog.addEventListener('click',event=>{
  const b=dialog.getBoundingClientRect()
  if(event.target===dialog&&(event.clientX<b.left||event.clientX>b.right||event.clientY<b.top||event.clientY>b.bottom)) dialog.close()
})
document.addEventListener('click',event=>{
  const btn=event.target.closest('[data-act]')
  if(!btn)return
  const key=btn.dataset.act
  if(locked&&['switch','cancel','resume','settings','reset','confirm'].includes(key))return
  switch(key){
    case 'reload':location.reload();break
    case 'switch':message='';begin(s);refresh();break
    case 'cancel':cancel(s);interrupted=false;message='Switch cancelled. The previous branch is restored.';refresh();break
    case 'resume':if(!interrupted)resume(s)
      if(!s.job)message='Rescan complete. Branch '+s.side+' is indexed and verified.'
      interrupted=false;refresh();break
    case 'dismiss':message='';checkpoint();break
    case 'clear':clearFilters();render();break
    case 'close':dialog.close();break
    case 'confirm':reset();break
    case 'export':{
      const link=document.createElement('a')
      link.href=URL.createObjectURL(new Blob([recipe(s)],{type:'application/json'}))
      link.download='observatory-recipe.json'
      link.click()
      setTimeout(()=>URL.revokeObjectURL(link.href),1000)
      break
    }
    default:clearTimeout(timer);show(key)
  }
})
document.addEventListener('input',event=>{
  if(event.target.id==='query'){query=event.target.value;grid()}
})
let recipeRead = 0
document.addEventListener('change',async event=>{
  const el=event.target
  if(el.name==='status'){status=el.value;grid()}
  if(el.name==='buyer'){buyerFilter=el.value;orders()}
  if(el.name==='events'){eventFilter=el.value;events()}
  if(el.id==='upload'&&el.files.length){
    const ticket=++recipeRead
    const current=()=>ticket===recipeRead&&dialog.open&&el.isConnected
    const f=el.files[0]
    el.value=''
    $('#form-error').textContent=''
    try{
      if(f.size>4096)throw Error('Recipes are limited to 4 KB.')
      const data=importRecipe(await f.text())
      if(current())run(data)
    }catch(error){
      if(current()&&$('#form-error'))$('#form-error').textContent='Import failed. '+error.message
    }
  }
})
document.addEventListener('submit',event=>{
  event.preventDefault()
  const f=Object.fromEntries(new FormData(event.target))
  try{
    const config=inputs({...f,depth:Number(f.depth),target:Number(f.target)})
    const prefs={fault:f.fault,retention:Number(f.retention),confirmations:Number(f.confirmations),pause:!!f.pause}
    if(Object.keys(config).every(key=>config[key]===s.raw.config[key])){
      configure(s,prefs);message=`Settings saved. Delivery mode is ${modes[prefs.fault].toLowerCase()}.`;dialog.close();refresh()
    }else run({config,prefs})
  }catch(error){$('#form-error').textContent=error.message}
})
window.addEventListener('hashchange',render)
matchMedia('(max-width:650px)').addEventListener('change',render)
render()
if(saved&&!$('#warning').textContent)persist()

