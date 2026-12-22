import { vi, expect, it } from 'vitest'
const files=vi.hoisted(()=>new Map())
vi.mock('./mobile.js',()=>({
  nativePlatform:async()=>'ios',
  readJsonFile:async(name)=>JSON.parse(files.get('DATA:'+name)||'null'),
  writeJsonFile:()=>{throw new Error('not allowed')}
}))
vi.mock('@capacitor/filesystem',()=>({
  Directory:{Data:'DATA',LibraryNoCloud:'NO_CLOUD'},Encoding:{UTF8:'utf8'},
  Filesystem:{
    readFile:async({directory,path})=>{const v=files.get(directory+':'+path);if(!v)throw Error('missing');return {data:v}},
    writeFile:async({directory,path,data})=>{files.set(directory+':'+path,data)},
    stat:async()=>({}),
    deleteFile:async({directory,path})=>{files.delete(directory+':'+path)}
  }
}))
import {readLocalHealthFile,writeLocalHealthFile} from './health-local-file.js'
it('migrates iOS old cache after read-back, uses no-cloud directory for all future writes',async()=>{
  const name='opengym-health.json'
  files.set('DATA:'+name,JSON.stringify({vitals:{days:{}}}))
  expect(await readLocalHealthFile(name)).toEqual({vitals:{days:{}}})
  expect(files.has('DATA:'+name)).toBe(false)
  expect(await writeLocalHealthFile(name,{nutrition:{days:{}}})).toBe(true)
  expect(files.has('NO_CLOUD:'+name)).toBe(true)
  expect(await readLocalHealthFile(name)).toEqual({nutrition:{days:{}}})
})
