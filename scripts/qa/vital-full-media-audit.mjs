#!/usr/bin/env node
// Check all canonical catalogue references against a built app; this checks file identity/type, not animation anatomy.
import fs from 'node:fs'; import path from 'node:path'; import {EXDB} from '../../frontend/src/lib/exercises-data.js';
const dir=path.resolve(process.argv[2]||'frontend/android/app/src/main/assets/public/exercise-media');const errors=[];const ids=new Set();let headers=0;
function head(file){const fd=fs.openSync(file,'r');const b=Buffer.alloc(12);try{fs.readSync(fd,b,0,12,0);return b}finally{fs.closeSync(fd)}}
for(const e of EXDB){try{const source=JSON.parse(fs.readFileSync(new URL('../../catalogue/exercises/'+e.id+'.json',import.meta.url)));if(source.name!==e.n||source.equipment!==e.eq||!source.instructions?.length)throw Error('source correspondence');if(e.gif!==e.id+'.mp4'||e.img!==e.id+'.webp')throw Error('canonical reference');for(const id of [e.id,e.fv,e.mv].filter(Boolean)){if(ids.has(id))continue;const clip=head(path.join(dir,'clip',id+'.mp4')),still=head(path.join(dir,'still',id+'.webp'));if(clip.toString('ascii',4,8)!=='ftyp'||still.toString('ascii',0,4)!=='RIFF'||still.toString('ascii',8,12)!=='WEBP')throw Error('media header');ids.add(id);headers+=2}}catch(err){errors.push([e.id,err.message])}}
console.log(JSON.stringify({canonical:EXDB.length,uniqueReferencedAssets:ids.size,headers,errors}));if(errors.length)process.exit(1);
