import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {extname} from 'node:path'
import {pathToFileURL} from 'node:url'
export function serve(port=0){
  const types={'.js':'text/javascript','.html':'text/html','.svg':'image/svg+xml','.css':'text/css','.woff2':'font/woff2','.jpg':'image/jpeg'}
  return createServer(async(req,res)=>{
    const filename=req.url.split('?')[0].slice(1)||'index.html'
    if(!/^[\w.-]+$/.test(filename)){res.writeHead(404).end();return}
    try{
      const data=await readFile('dist/'+filename)
      res.writeHead(200,{'Content-Type':types[extname(filename)]||'text/plain','Cache-Control':'no-store'});res.end(data)
    } catch {res.writeHead(404).end()}
  }).listen(port,'127.0.0.1')
}
if(import.meta.url===pathToFileURL(process.argv[1]).href){
 const server=serve(Number(process.env.PORT??4173))
 server.on('listening',()=>console.log('http://127.0.0.1:'+server.address().port))
}
