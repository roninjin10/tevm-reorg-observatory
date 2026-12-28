import {serve} from './server.mjs'
import {chromium} from 'playwright-core'
import {once} from 'node:events'
const server=serve()
await once(server,'listening')
const browser=await chromium.launch({args:['--no-sandbox']})
try{
const p=await browser.newPage({viewport:{width:Number(process.argv[2]||1360),height:960}})
p.on('pageerror',e=>console.log(e.stack?.slice(0,500)))
await p.goto('http://127.0.0.1:'+server.address().port)
await p.evaluate(()=>document.fonts.ready)
await p.screenshot({path:'view.png'})
console.log(await p.title())
}finally{await browser.close();server.close()}
