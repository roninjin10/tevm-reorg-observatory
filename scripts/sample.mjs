import {writeFileSync} from 'node:fs'
import {produce} from '../engine/produce.mjs'
import {create,verify} from '../engine/session.mjs'
const data=await produce()
for(const side of ['A','B'])if(!verify(create(data,undefined,side)))throw Error('Bad sample')
writeFileSync('engine/sample.json',JSON.stringify(data))
