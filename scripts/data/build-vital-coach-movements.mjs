import fs from 'node:fs'
import { LIBRARY } from '../../api/coach/core/library.js'
import { movementEvidence } from '../../frontend/src/lib/vital-movement-rules.js'
const source=Object.fromEntries(LIBRARY.map(e=>{
 const r=movementEvidence({...e,cat:e.c||'strength'})
 const tags=r.patterns
 const groups=new Set()
 const any=(regex)=>tags.some(t=>regex.test(t))
 if(any(/Squat|Single-leg|Knee extension/))groups.add('squat')
 if(any(/Hip hinge|Hip extension/))groups.add('hinge')
 if(any(/press|Dip/i))groups.add('push')
 if(any(/pull|row|Scapular|Shoulder extension/i))groups.add('pull')
 if(any(/Trunk|Abdominal|Core/))groups.add('core')
 if(r.mechanics==='isolation')groups.add('bonus')
 return [e.id,{groups:[...groups],known:tags.length>0}]
}))
fs.writeFileSync(new URL('../../api/coach/core/vital-movement-data.js',import.meta.url),'// Generated from the bundled catalogue evidence rules.\nexport const VITAL_MOVEMENTS='+JSON.stringify(source)+';\n')
