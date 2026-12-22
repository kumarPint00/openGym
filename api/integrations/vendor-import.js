import crypto from 'node:crypto';
const day = /^\d{4}-\d{2}-\d{2}$/;
const validDay = d => typeof d==='string' && day.test(d) && Number.isFinite(Date.parse(d+'T00:00:00Z')) && new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
export function sportOfVendor(value) {
 const s=String(value||'').toLowerCase();
 for(const [r,name] of [[/run|jog/,'run'],[/cycl|bik|ride/,'ride'],[/swim/,'swim'],[/hike|walk/,'hike'],[/row|kayak|canoe/,'row'],[/ski|snowboard/,'ski'],[/football|soccer/,'football'],[/tennis|badminton|racket/,'racket'],[/climb/,'climb'],[/boxing|martial/,'fight'],[/yoga|pilates/,'yoga'],[/dance/,'dance']]) if(r.test(s)) return name;
 return 'other';
}
// New inbound activities are not lifting workouts or outbound events. Never resurrect a tombstone,
// overwrite an existing entry, or duplicate an overlapping locally logged session.
export function mergeVendorActivities(state, rows, provider, now, stamp=now) {
 if(state.modules?.integrations===false) throw Object.assign(new Error('Integrations are disabled in your profile.'),{status:409});
 const map=state.activities && typeof state.activities==='object' && !Array.isArray(state.activities)?state.activities:{};
 let added=0, skipped=0;
 for(const a of rows.slice(0,100)){
  const at=Number(a.start), seconds=Number(a.seconds), min=Math.round(seconds/60), sport=sportOfVendor(a.sport);
  if(!a.id || !Number.isFinite(at) || at<=0 || at>now+60_000 || !Number.isFinite(seconds) || seconds<60 || seconds>86400 || !validDay(a.date)) {skipped++;continue;}
  const id='vendor-'+provider+'-'+crypto.createHash('sha256').update(String(a.id)).digest('hex').slice(0,24);
  const local=(state.workouts||[]).some(w=>w.start>0 && (Math.abs(at-w.start)<60_000 || (at<Number(w.end||w.start) && at+seconds*1000>w.start)));
  const other=Object.values(map).some(w=>w?.sport===sport && w.at>0 && Math.abs(w.at-at)<5*60_000);
  if(Object.hasOwn(map,id)||Object.hasOwn(state.deleted?.activities||{},id)||local||other){skipped++;continue;}
  const km=Number(a.km);
  map[id]={d:a.date,sport,min,at,title:String(a.name||a.sport||provider).replace(/[\u0000-\u001f]/g,' ').slice(0,80),src:'import',...(Number.isFinite(km)&&km>0&&km<=2000?{km}:{}),_ts:stamp};
  added++;
 }
 if(added) state.activities=map;
 return {added,skipped};
}
