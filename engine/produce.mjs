import {createMemoryClient} from '@tevm/memory-client'
import {decodeEventLog,encodeFunctionData} from 'viem'
import artifact from '../contracts/Gallery.json' with {type:'json'}
import {art,curator,buyer,other,nobody,inputs,defaults} from './catalog.mjs'
const {abi,bytecode}=artifact
const plain=value=>JSON.parse(JSON.stringify(value,(_,v)=>typeof v==='bigint'?v.toString():v))

async function produceBranch(side,config) {
  const {price,target,replacement,depth}=config
  const client=createMemoryClient({miningConfig:{type:'manual'},loggingLevel:'error'})
  for(const address of [curator,buyer,other]) await client.tevmSetAccount({address,balance:10n**22n})
  const deployment=await client.tevmDeploy({abi,bytecode,from:curator,addToBlockchain:true})
  const address=deployment.createdAddress
  const blocks=[]
  async function record(tx,from,fn,args) {
    const receipt=await client.getTransactionReceipt({hash:tx.txHash})
    const block=await client.getBlock({blockHash:receipt.blockHash})
    if (block.number!==BigInt(blocks.length+1) || (blocks.length && blocks.at(-1).hash!==block.parentHash) ||
        block.transactions[0]!==tx.txHash || block.transactions.length!==1) throw Error('Unexpected native block ancestry')
    const log=receipt.logs[0]
    const decoded=log?decodeEventLog({abi,data:log.data,topics:log.topics}):null
    const event=decoded?{kind:decoded.eventName,...plain(decoded.args)}:null
    const entry=plain({height:Number(block.number),hash:block.hash,parentHash:block.parentHash,call:{from,fn,args},receipt,event})
    blocks.push(entry)
    return entry
  }
  await record(deployment,curator,'constructor',[])
  async function write(fn,id,value,from=curator,fail=false) {
    const args=[BigInt(id)]
    if(value!==undefined) args.push(BigInt(value))
    const tx=await client.tevmContract({to:address,from,abi,functionName:fn,args,gas:1000000n,throwOnFail:false,addToBlockchain:true})
    if(!tx.txHash) throw Error(tx.errors?.[0]?.message || 'Transaction missing')
    const entry=await record(tx,from,fn,args)
    if(fail) {
      if(entry.receipt.status!=='reverted'||entry.receipt.logs.length!==0||!tx.errors?.length) throw Error('Expected a mined revert')
      entry.reason=tx.errors[0].message.split('\n\n')[0]
    } else if(entry.receipt.status!=='success'||entry.receipt.logs.length!==1||!entry.event) throw Error('Gallery transaction failed')
  }
  const read=async id=>plain(await client.readContract({address,abi,functionName:'listings',args:[BigInt(id)]}))
  for(const [id,item] of Object.entries(art)) await write('list',id,item.price)
  await write('buy',4,art[4].price,other)
  const prefix=blocks.length
  for(let i=0;i<depth-3;i++) await write('check',side==='A'?5:6)
  if(side==='A'){
    await write('reprice',target,price)
    await write('check',target)
    await write('buy',target,price,buyer)
  } else {
    await write('check',4)
    await write('reprice',target,replacement)
    await write('check',target)
  }
  const state=Object.fromEntries(await Promise.all(Object.keys(art).map(async id=>[id,await read(id)])))
  // This can execute buy on B but cannot commit it.
  let dryRun='success'
  try {
    await client.request({method:'eth_call',params:[{from:buyer,to:address,data:encodeFunctionData({
      abi,functionName:'buy',args:[BigInt(target),BigInt(state[target][0])]})},'latest']})
  } catch(error){if(!/revert/i.test(error.message)) throw error; dryRun='reverted'}
  const before=await read(target)
  if(dryRun!==(side==='A'?'reverted':'success') || before[1] !== (side==='A'?buyer:nobody) ||
    JSON.stringify(before)!==JSON.stringify(state[target])) throw Error('Read simulation mismatch')
  await write('buy',target,side==='A'?price:String(BigInt(replacement)+1n),buyer,true)
  const failure=blocks.pop()
  const after=await read(target)
  if(JSON.stringify(after)!==JSON.stringify(before)) throw Error('Failed sale changed the listing')
  return {address,blocks,prefix,state,dryRun,failure,after}
}
export async function produce(params=defaults) {
  const config=inputs(params)
  const [A,B]=await Promise.all([produceBranch('A',config),produceBranch('B',config)])
  return {config,A,B}
}
