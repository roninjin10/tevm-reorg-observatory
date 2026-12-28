import solc from 'solc'
import {readFileSync, writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const source = readFileSync('contracts/Gallery.sol','utf8')
const settings = {evmVersion:'shanghai', optimizer:{enabled:true,runs:200},
  outputSelection:{'*':{'*':['abi','evm.bytecode.object']}}}
const result = JSON.parse(solc.compile(JSON.stringify({language:'Solidity',sources:{'Gallery.sol':{content:source}},settings})))
if (result.errors?.some(error=>error.severity==='error')) throw Error(JSON.stringify(result.errors))
const {abi,evm} = result.contracts['Gallery.sol'].Gallery
const json = JSON.stringify({compiler:solc.version(),abi,bytecode:'0x'+evm.bytecode.object}, null, 2)+'\n'
const path = 'contracts/Gallery.json'
if (process.argv.includes('--check')) assert.equal(readFileSync(path,'utf8'),json, 'Run npm run compile')
else writeFileSync(path,json)
