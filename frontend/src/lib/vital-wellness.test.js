import { describe,expect,it } from 'vitest'
import {blankDay,cloudRow,foodTotals,readJournal,removeDay,saveDay,validateDay,validateFood} from './vital-wellness.js'
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v)}}
const day='2026-12-19'
describe('VITAL journal',()=>{
  it('persists per profile and date without interfering with training',()=>{const s=storage();s.setItem('gym_state','original');saveDay('a',{...blankDay(day),mood:4},s);expect(readJournal('a',s)[day].mood).toBe(4);expect(readJournal('b',s)).toEqual({});expect(s.getItem('gym_state')).toBe('original');expect(removeDay('a',day,s)).toEqual({})})
  it('rejects invalid ratings, sleep, and negative food data',()=>{expect(()=>validateDay({...blankDay(day),energy:6})).toThrow();expect(()=>validateDay({...blankDay(day),sleep_minutes:1441})).toThrow();expect(()=>validateFood({name:'rice',kcal:-1})).toThrow();expect(()=>validateFood({name:' '})).toThrow()})
  it('keeps missing values null and sums entered quantities',()=>{const f=validateFood({name:'dal',kcal:'120',protein:'7'});expect(f.carbs).toBeNull();expect(foodTotals([f,f])).toEqual({kcal:240,protein:14,carbs:0,fat:0})})
  it('only includes opted-in check-in columns in the cloud payload',()=>{const row=cloudRow('owner',{...blankDay(day),water:250,foods:[{name:'dal',kcal:100}],supplements:'private'});expect(row.user_id).toBe('owner');expect(row).not.toHaveProperty('water');expect(row).not.toHaveProperty('foods');expect(row).not.toHaveProperty('supplements')})
  it('preserves corrupt local records rather than wiping them on save',()=>{const s=storage();s.setItem('vital.wellness.v1:a','invalid');expect(()=>saveDay('a',blankDay(day),s)).toThrow();expect(s.getItem('vital.wellness.v1:a')).toBe('invalid')})
})
