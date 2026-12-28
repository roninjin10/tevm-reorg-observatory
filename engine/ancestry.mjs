// Logical IDs keep independent Tevm hashes intact. Only equivalent prefixes coalesce.
export function adapt(raw){
  const {A,B,config}=raw
  const blocks={},tips={}
  if(A.address!==B.address||A.prefix!==8||B.prefix!==A.prefix) throw Error('Unexpected deployments')
  for(const side of ['A','B']){
    const branch=raw[side]
    if(branch.blocks.length!==8+config.depth) throw Error('Missing native block')
    let parent=null
    for(const [i,item] of branch.blocks.entries()){
      const {height,receipt}=item
      if(i+1!==height||receipt.blockHash!==item.hash||receipt.status!=='success'||(i>0&&item.parentHash!==branch.blocks[i-1].hash))
        throw Error('Broken native ancestry or receipt')
      const id=(height<=8?'S':side)+height
      if(blocks[id]){
        const comparable=b=>JSON.stringify([b.call,b.event,b.receipt.logs.map(l=>[l.topics,l.data,l.address])])
        if(comparable(item)!==comparable(blocks[id])) throw Error('Shared history diverged')
      }else blocks[id]={...item,id,parent,side:id[0]}
      parent=id
    }
    tips[side]=parent
  }
  return {blocks,tips}
}
export function path(graph,tip){
  const list=[]
  for(let id=tip;id;id=graph.blocks[id].parent){
    if(!Object.hasOwn(graph.blocks,id)||list.length>=20) throw Error('Invalid or oversized path')
    list.unshift(id)
  }
  return list
}
export function fork(graph,tip,target){
  const old=path(graph,tip),next=path(graph,target)
  let n=0
  while(n<Math.min(old.length,next.length)&&old[n]===next[n]) n++
  return {ancestor:old[n-1]??null,undo:old.slice(n).reverse(),replay:next.slice(n)}
}
