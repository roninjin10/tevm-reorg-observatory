import {produce} from './produce.mjs'
self.onmessage=async({data})=>{
  try{ self.postMessage({raw:await produce(data)}) }
  catch(error){ self.postMessage({error:error.message}) }
}
