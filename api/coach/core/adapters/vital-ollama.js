// Native Ollama transport for VITAL plan creation only. No new account, remote host,
// secret, service setting or model installation. Existing compatible adapters unchanged.
import { isPrivateHost } from '../providers.js'
export function localOllamaUrl(base,model,key){
 try {
  const u=new URL(base)
  return !key&&u.protocol==='http:'&&u.port==='11434'&&isPrivateHost(u.hostname)&&!u.username&&!u.password&&['/','/v1','/v1/'].includes(u.pathname)&&!u.search&&!u.hash&&typeof model==='string'&&!/(?:[:.-]cloud)(?:$|[:.-])/i.test(model)
   ? u.origin+'/api/chat':null
 }catch{return null}
}
export async function invokeVitalOllama(url,{model,prompt,system,schema,timeoutMs=300000,maxTokens=4096,fetch:fetchImpl=globalThis.fetch,signal}){
 const abort=new AbortController()
 const cancel=()=>abort.abort()
 if(signal?.aborted)return {code:1,timedOut:true,stderr:'cancelled'}
 signal?.addEventListener?.('abort',cancel,{once:true})
 let timer,expired=false
 const timeout=new Promise(resolve=>{timer=setTimeout(()=>{expired=true;abort.abort();resolve({code:1,timedOut:true,stderr:'local inference timed out'})},timeoutMs)})
 const call=(async()=>{
  try{
   const r=await fetchImpl(url,{method:'POST',headers:{'Content-Type':'application/json'},signal:abort.signal,redirect:'error',
    body:JSON.stringify({model,messages:[{role:'system',content:system||''},{role:'user',content:prompt}],stream:false,format:schema||'json',
     options:{num_ctx:8192,num_predict:Math.max(512,Math.min(4096,Number(maxTokens)||4096)),temperature:0},keep_alive:'1m'})})
   if(!r.ok)return {code:1,text:'',stderr:'Local Ollama returned HTTP '+r.status}
   const j=await r.json()
   if(j.done_reason==='length')return {code:1,text:'',stderr:'Local Ollama output limit reached'}
   return typeof j.message?.content==='string'?{code:0,text:j.message.content,stderr:''}:{code:1,text:'',stderr:'Unexpected local Ollama response'}
  }catch(e){return {code:1,text:'',stderr:expired?'local inference timed out':'Local Ollama connection failed',timedOut:expired}}
 })()
 try{return await Promise.race([call,timeout])}finally{clearTimeout(timer);signal?.removeEventListener?.('abort',cancel)}
}
