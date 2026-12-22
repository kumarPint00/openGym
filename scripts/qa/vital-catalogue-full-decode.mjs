#!/usr/bin/env node
// End-to-end local full-frame and still decoding; no imagery leaves openGym.
// Dependencies: C compiler, pkg-config and FFmpeg development libraries.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { resolve, join } from 'node:path'
import { EXDB } from '../../frontend/src/lib/exercises-data.js'

const args=process.argv.slice(2)
const root=resolve(args.find(a=>!a.startsWith('--'))||fileURLToPath(new URL('../../catalogue/media/',import.meta.url)))
const tsv=args.find(a=>a.startsWith('--report='))?.slice(9)
const ids=[...new Set(EXDB.flatMap(e=>[e.id,e.fv,e.mv].filter(Boolean)))].sort()
if(ids.some(id=>!/^\d+$/.test(id)))throw Error('Unsafe exercise media identifier')
const files=ids.flatMap(id=>['clip/'+id+'.mp4','still/'+id+'.webp'])
const tmp=mkdtempSync(join(tmpdir(),'vital-full-decode-'))
try{
 const binary=join(tmp,'decoder')
 const cfg=spawnSync('pkg-config',['--cflags','--libs','libavformat','libavcodec','libavutil','libswscale'],{encoding:'utf8'})
 if(cfg.status!==0)throw Error(cfg.error?.message||cfg.stderr||'FFmpeg development libraries unavailable')
 const compile=spawnSync(process.env.CC||'cc',['-O2','-Wall','-Wextra',fileURLToPath(new URL('./vital-catalogue-full-decode.c',import.meta.url)),'-o',binary,...cfg.stdout.trim().split(/\s+/)],{encoding:'utf8'})
 if(compile.status!==0)throw Error(compile.error?.message||compile.stderr||'Decoder compile failed')
 // Relative paths prevent local account identifiers in evidence.
 const run=spawnSync(binary,[],{cwd:root,input:files.join('\n')+'\n',encoding:'utf8',timeout:900000,maxBuffer:4*1024*1024})
 if(run.error)throw run.error
 const rows=run.stdout.trimEnd().split('\n').slice(1).map(line=>line.split('\t'))
 if(rows.length!==files.length||rows.some((r,i)=>r.length!==9||r[0]!==files[i]))throw Error('Incomplete or out-of-order decode evidence')
 if(tsv)writeFileSync(resolve(tsv),run.stdout)
 const counters={}, flagged=[]
 let frames=0,clipFrames=0,stills=0,minClipFrames=Infinity,maxClipFrames=0
 for(const [file,status,count,width,height,minLuma,maxLuma,maxFrameDelta,error] of rows){
  counters[status]=(counters[status]||0)+1
  const n=Number(count);frames+=n
  if(file.endsWith('.mp4')){clipFrames+=n;minClipFrames=Math.min(n,minClipFrames);maxClipFrames=Math.max(n,maxClipFrames)}
  else stills+=n
  if(status!=='ok')flagged.push({file,status,frames:n,width:Number(width),height:Number(height),minLuma:Number(minLuma),maxLuma:Number(maxLuma),maxFrameDelta:Number(maxFrameDelta),error:Number(error)})
 }
 const expectedStatic=JSON.parse(readFileSync(new URL('../../frontend/src/lib/vital-catalogue-static-clips.json',import.meta.url),'utf8')).sort()
 const actualStatic=flagged.filter(r=>r.status==='single-frame').map(r=>r.file.match(/\/([0-9]+)\.mp4$/)?.[1]).sort()
 const stillManifestMatches=JSON.stringify(expectedStatic)===JSON.stringify(actualStatic)
 console.log(JSON.stringify({stillManifestMatches,canonical:EXDB.length,referencedIds:ids.length,assets:rows.length,allDecodedFrames:frames,clipFrames,stillFrames:stills,minClipFrames,maxClipFrames,counters,flagged,semanticReview:'No image content exposed to AI. Full decode and deterministic flat/static checks are not exercise identity or form review.'},null,2))
 if(run.status!==0||!stillManifestMatches||flagged.some(r=>r.status!=='single-frame'))process.exitCode=1
}finally{rmSync(tmp,{recursive:true,force:true})}
