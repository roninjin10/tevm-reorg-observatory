import {build} from 'esbuild'
import {rmSync,cpSync,copyFileSync} from 'node:fs'
rmSync('dist',{recursive:true,force:true})
cpSync('public','dist',{recursive:true})
copyFileSync('node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2','dist/inter.woff2')
copyFileSync('node_modules/@fontsource-variable/inter/LICENSE','dist/inter-LICENSE.txt')
const common={bundle:true,platform:'browser',format:'esm',target:'es2022',minify:true,logLevel:'info',legalComments:'linked'}
await build({...common,entryPoints:['ui/app.mjs'],outfile:'dist/app.js'})
await build({...common,entryPoints:['engine/worker.mjs'],inject:['scripts/shim.mjs'],define:{global:'globalThis'},outfile:'dist/worker.js'})
