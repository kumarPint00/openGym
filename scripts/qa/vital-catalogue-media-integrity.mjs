#!/usr/bin/env node
// Deterministic verification only. Never send licensed assets to an AI service.
// Run from a checkout with existing media:
// node scripts/qa/vital-catalogue-media-integrity.mjs [packaged exercise-media directory] [--decode=128]
// --decode=all checks every file with FFmpeg, one process at a time.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { EXDB } from '../../frontend/src/lib/exercises-data.js'
const root=new URL('../../catalogue/',import.meta.url)
const sourceMedia=new URL('media/',root)
const args=process.argv.slice(2)
const packageDir=args.find(a=>!a.startsWith('--'))
const decode=args.find(a=>a.startsWith('--decode='))?.slice(9)
const requested=decode==='all'?Infinity:decode?Number(decode):0
if(!(requested>=0)||(!Number.isInteger(requested)&&requested!==Infinity))throw new Error('Invalid --decode amount')
const hash=buf=>createHash('sha256').update(buf).digest('hex')
const errors=[],ids=new Set(),fileHashes=new Set(),names=new Set()
let sourceVerified=0,packageVerified=0,variants=0,decoded=0
for(const exercise of EXDB){
 try{
  const e=JSON.parse(readFileSync(new URL('exercises/'+exercise.id+'.json',root)))
  if(e.id!==exercise.id||e.name!==exercise.n||e.category!==exercise.cat||e.equipment!==exercise.eq||!e.instructions?.length)throw new Error('Source correspondence')
  if(exercise.img!==exercise.id+'.webp'||exercise.gif!==exercise.id+'.mp4')throw new Error('Canonical media path')
  for(const [key,sourceKey] of [['fv','femaleVariant'],['mv','maleVariant']]){
   if(exercise[key]!==e[sourceKey])throw new Error('Variant correspondence: '+key)
   if(exercise[key])variants++
  }
  for(const id of [exercise.id,exercise.fv,exercise.mv].filter(Boolean)){
   if(!/^\d+$/.test(id))throw new Error('Malformed media identifier')
   ids.add(id)
  }
  if(names.has(exercise.id))throw new Error('Duplicate canonical id')
  names.add(exercise.id)
  sourceVerified++
 }catch(error){errors.push({exercise:exercise.id,error:error.message})}
}
const files=Array.from(ids).sort((a,b)=>Number(a)-Number(b)).flatMap(id=>['clip/'+id+'.mp4','still/'+id+'.webp'])
for(const rel of files){
 try{
  const expected=readFileSync(new URL(rel,sourceMedia))
  const valid=rel.endsWith('.mp4')?expected.toString('ascii',4,8)==='ftyp':expected.toString('ascii',0,4)==='RIFF'&&expected.toString('ascii',8,12)==='WEBP'
  if(!valid)throw new Error('Bad media header')
  const h=hash(expected)
  fileHashes.add(h)
  if(packageDir){
   const actual=readFileSync(resolve(packageDir,rel))
   if(h!==hash(actual))throw new Error('Package bytes differ from original licensed file')
   packageVerified++
  }
 }catch(error){errors.push({file:rel,error:error.message})}
}
// Use deterministic, evenly-spaced paired clips and stills (one pair/selected ID).
const idList=Array.from(ids).sort((a,b)=>Number(a)-Number(b))
const sampleSize=Math.min(idList.length,requested)
const sample=Array.from({length:sampleSize},(_,i)=>idList[Math.floor(i*idList.length/sampleSize)])
for(const id of sample){
 for(const rel of ['clip/'+id+'.mp4','still/'+id+'.webp']){
  const file=packageDir?resolve(packageDir,rel):new URL(rel,sourceMedia).pathname
  const p=spawnSync('ffmpeg',['-hide_banner','-v','error','-xerror','-threads','1','-i',file,'-map','0:v:0','-frames:v','1','-f','null','-'],{encoding:'utf8',timeout:15000})
  if(p.status!==0)errors.push({file:rel,error:p.error?.message||p.stderr?.trim()||'FFmpeg decode failed'})
  else decoded++
 }
}
const report={canonicalRecords:sourceVerified,variantReferences:variants,uniqueReferencedIds:ids.size,headersChecked:files.length,uniqueHashes:fileHashes.size,packageFilesByteIdentical:packageVerified,decodedFirstFrames:decoded,semanticVisualReview:'Not performed: original licensed media must not be fed to AI. Byte mapping and actual first-frame decoding are validated separately.',errors}
console.log(JSON.stringify(report,null,2))
if(errors.length)process.exitCode=1
