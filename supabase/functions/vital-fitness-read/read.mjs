const json = (body,status=200) => Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}})
const tools = [{ name:'read_fitness', description:'Read the latest opted-in VITAL workout and available health-hub metrics. Dates are inclusive; no writes.',
  inputSchema:{type:'object',properties:{from:{type:'string',format:'date'},to:{type:'string',format:'date'}},required:['from','to'],additionalProperties:false},
  annotations:{readOnlyHint:true,destructiveHint:false,openWorldHint:false} }]
export async function tokenHash(token) {
  const digest = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))
  return Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('')
}
const day = d=>typeof d==='string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(Date.parse(d)) && new Date(d).toISOString().slice(0,10)===d
export async function serveRead(req, lookup) {
  if (req.method!=='POST') return json({error:'POST only'},405)
  const token = /^Bearer (vfr_[a-f0-9]{64})$/.exec(req.headers.get('authorization')||'')?.[1]
  if (!token) return json({error:'Unauthorized'},401)
  try {
    const snapshot = await lookup(await tokenHash(token))
    if (!snapshot) return json({error:'Unauthorized'},401)
    const raw = await req.text()
    if (raw.length > 16000) return json({error:'Request too large'},413)
    let r; try { r=JSON.parse(raw) } catch {return json({jsonrpc:'2.0',id:null,error:{code:-32700,message:'Parse error'}},400)}
    const id = typeof r?.id==='string'||typeof r?.id==='number'?r.id:null
    const ok = result=>json({jsonrpc:'2.0',id,result})
    const fail = (code,message)=>json({jsonrpc:'2.0',id,error:{code,message}})
    if (r?.jsonrpc!=='2.0') return fail(-32600,'Invalid request')
    if(r.method==='initialize') return ok({protocolVersion:'2025-03-26',capabilities:{tools:{}},serverInfo:{name:'VITAL Fitness Read',version:'1.0.0'}})
    if(r.method==='notifications/initialized') return new Response(null,{status:202})
    if(r.method==='tools/list') return ok({tools})
    if(r.method==='ping') return ok({})
    if(r.method!=='tools/call'||r.params?.name!=='read_fitness') return fail(-32601,'No such read-only method')
    const args=r.params.arguments || {}; const {from,to}=args
    if(Object.keys(args).some(k=>!['from','to'].includes(k))||!day(from)||!day(to)||to<from||Date.parse(to)-Date.parse(from)>30*86400000) return fail(-32602,'Choose an inclusive date range of at most 31 days')
    const p=snapshot.payload
    const select = (v)=>Array.isArray(v)?v.filter(x=>x.date>=from&&x.date<=to):[]
    const result={updated_at:snapshot.updated_at,period_start:p.period_start,weight_unit:p.weight_unit,health_included:p.health_included,
      workouts_truncated:p.workouts_truncated,workouts:select(p.workouts),vitals:select(p.vitals),bodyweight:select(p.bodyweight),
      vitals_source:p.vitals_source,hrv_kind:p.hrv_kind}
    return ok({content:[{type:'text',text:JSON.stringify(result)}]})
  } catch { return json({error:'Temporarily unavailable'},503) }
}
