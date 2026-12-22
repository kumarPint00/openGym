import {test} from 'node:test';
import assert from 'node:assert/strict';
import {programmeCopy,applyOps,applyRestores,cleanOps,fingerprintOf} from '../trainers/ops.js';
const own={unit:'kg', routines:[{id:'r1',name:'Strength',ex:[{id:'bench',w:20,reps:8,prog:{kind:'double'},media:'private'}]}], programmes:{p:{name:'Four weeks',days:{1:['r1']},weeks:[{rpe:8,t:{'r1:bench':{pct:75,rpe:8}}},{deload:true}]}}, workouts:[{secret:1}]};
test('server block copy preserves schedule, progression, relative targets, deload; no private workout/media; reverse undo',()=>{
 const op=programmeCopy(own,'p'); assert.throws(()=>cleanOps([op]),/unknown op/);
 const S={unit:'kg',week:{2:['existing']},routines:[{id:'existing'}]};
 const rec=applyOps(S,[op],{t:1000,by:{id:'coach',name:'Coach'}})[0];
 const p=Object.values(S.programmes)[0],r=S.routines[1];assert.notEqual(r.id,'r1');assert.deepEqual(p.days,{1:[r.id]});assert.deepEqual(p.weeks[0].t,{[r.id+':bench']:{pct:75,rpe:8}});assert.equal(p.weeks[1].deload,true);assert.equal(r.ex[0].prog.kind,'double');assert.equal(r.ex[0].media,undefined);assert.equal(S.workouts,undefined);assert.equal(S.programme,undefined);assert.deepEqual(S.week,{2:['existing']});assert.equal(S.edited['programmes.'+p.id],1000);
 const fp=fingerprintOf(S,rec.touched);applyRestores(S,rec.inverse,{t:2000});assert.deepEqual(S.programmes,{});assert.equal(S.routines.length,1);assert.notDeepEqual(fingerprintOf(S,rec.touched),fp);
});
test('invalid schedule and incompatible unit rejected without mutation',()=>{
 assert.throws(()=>programmeCopy(own,'missing'));
 const S={unit:'lb',routines:[]};assert.throws(()=>applyOps(S,[programmeCopy(own,'p')],{t:1}),/Align weight units/);assert.deepEqual(S,{unit:'lb',routines:[]});
});
