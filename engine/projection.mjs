import {art,nobody} from './catalog.mjs'
import {path} from './ancestry.mjs'
export function empty(){
  return {tip:null,chain:[],listings:{},search:{},orders:{},journal:[]}
}
function project(index,id,item){
  const previous=index.listings[id]
  if(previous?.buyer) delete index.orders[previous.buyer+'/'+id]
  if(!item){delete index.search[id];delete index.listings[id];return}
  index.listings[id]=item
  const {title,artist}=art[id]
  index.search[id]={text:(title+' '+artist).toLowerCase(),available:!item.buyer,price:item.price}
  if(item.buyer) index.orders[item.buyer+'/'+id]={id,buyer:item.buyer,price:item.price,block:item.updated}
}
export function apply(index,block,retention){
  if(index.tip!==block.parent) throw Error('Wait for parent before applying a block')
  const e=block.event, id=e?.art, before=id?index.listings[id]??null:null
  if(e){
    switch(e.kind){
      case 'Listed':
        if(before||!art[id]) throw Error('Unexpected listing')
        project(index,id,{price:e.price,buyer:null,updated:block.id})
        break
      case 'Repriced':
        if(before?.buyer||before?.price!==e.previous) throw Error('Price mismatch')
        project(index,id,{...before,price:e.price,updated:block.id})
        break
      case 'Sold':
        if(before?.buyer||before?.price!==e.price) throw Error('Invalid sale')
        project(index,id,{...before,buyer:e.buyer,updated:block.id})
        break
      case 'Checked':
        if(before?.price!==e.price || (before.buyer??nobody)!==e.buyer) throw Error('Contract check disagrees with index')
        break
      default: throw Error('Unknown gallery event')
    }
  }
  index.chain.push(block.id)
  index.tip=block.id
  index.journal.push({block:block.id,id:id??null,before})
  if(index.journal.length>retention) index.journal.shift()
}
export function undo(index,block){
  const entry=index.journal.at(-1)
  if(!entry||entry.block!==block.id||block.id!==index.tip) throw Error('History unavailable. Rescan required.')
  if(entry.id) project(index,entry.id,entry.before)
  index.chain.pop()
  index.journal.pop()
  index.tip=block.parent
}
export function scan(graph,tip,retention){
  const index=empty()
  for(const id of path(graph,tip)) apply(index,graph.blocks[id],retention)
  return index
}
export function search(index,q='',status='all'){
  return Object.keys(index.search).filter(id=>{
    const row=index.search[id]
    return row.text.includes(q.trim().toLowerCase()) && (status==='all'||row.available===(status==='available'))
  })
}
export function finality(index,id,confirmations){
  const position=index.chain.indexOf(id)
  if(position===-1) return 'Outside index'
  return index.chain.length-position-1>=confirmations?'Confirmed':'Pending'
}
