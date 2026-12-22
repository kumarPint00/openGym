// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEF, useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import WorkoutExercisePicker, { recentWorkoutExerciseIds } from './WorkoutExercisePicker.jsx'
import { exercisePicker } from '../sheets.jsx'

const idA='0025',idB='0027'
let host, root
const row = (id,done=true)=>({id,sets:[{w:40,r:8,done}]})
const fixture = [
 {id:'w-new',start:3000,entries:[row(idB),row('0293',false)]},
 {id:'w-old',start:1000,entries:[row(idA),row(idB)]},
]
const render=(props={})=>{
  const onPickMany=vi.fn(()=>true),close=vi.fn(),onSingle=vi.fn(),onDetail=vi.fn(),onCustom=vi.fn()
  act(()=>root.render(<WorkoutExercisePicker onPickMany={onPickMany} close={close} onSingle={onSingle} onDetail={onDetail} onCustom={onCustom} {...props}/>))
  return {onPickMany,close,onSingle,onDetail,onCustom}
}
const button=(label)=>[...host.querySelectorAll('button')].find(x=>x.textContent.trim()===label)
const card=id=>host.querySelector(`[data-exercise-id="${id}"] .vital-pick-card-main`)
const click=el=>{expect(el).toBeTruthy();act(()=>el.click())}
const search=val=>{
 const input=host.querySelector('input')
 act(()=>{Object.getOwnPropertyDescriptor(input.constructor.prototype,'value').set.call(input,val);input.dispatchEvent(new Event('input',{bubbles:true}))})
}
beforeEach(()=>{
 globalThis.IS_REACT_ACT_ENVIRONMENT=true
 useUI.setState({sheets:[],toastMsg:''})
 useStore.setState({S:{...structuredClone(DEF),workouts:structuredClone(fixture)},user:null})
 host=document.createElement('div');document.body.append(host);root=createRoot(host)
})
afterEach(()=>{act(()=>root.unmount());host.remove()})
describe('workout visual exercise picker',()=>{
 it('orders completed exercises by actual date and leaves unchecked items out',()=>{
   expect(recentWorkoutExerciseIds(fixture)).toEqual([idB,idA])
   expect(recentWorkoutExerciseIds([{d:'2026-12-22',entries:[row(idA)]}])).toEqual([idA])
 })
 it('stages two choices across search, then calls exactly one batch in selection order',()=>{
   const cb=render()
   expect(host.querySelector('.vital-picker')).toBeTruthy()
   const initial=JSON.stringify(useStore.getState().S)
   click(card(idB)); search('barbell bench press'); click(card(idA))
   expect(cb.onPickMany).not.toHaveBeenCalled()
   expect(JSON.stringify(useStore.getState().S)).toBe(initial)
   expect(host.querySelectorAll('.vital-pick-selection button')).toHaveLength(2)
   expect(button('Single exercise').disabled).toBe(true)
   click(button('Add 2 exercises'))
   expect(cb.onPickMany).toHaveBeenCalledTimes(1)
   expect(cb.onPickMany.mock.calls[0][0].map(x=>x.id)).toEqual([idB,idA])
   expect(cb.close).toHaveBeenCalledTimes(1)
 })
 it('supports cancellation/review, muscle thumbnails, favorites and recent filters without adding a workout exercise',()=>{
   const cb=render()
   expect(host.querySelectorAll('.vital-pick-muscle').length).toBeGreaterThan(6)
   click(card(idB))
   click(button('Clear selection'))
   expect(button('Add exercises').disabled).toBe(true)
   const star=host.querySelector(`[data-exercise-id="${idB}"] .vital-pick-fav`)
   click(star)
   click(button('Favourites'))
   expect(card(idB)).toBeTruthy()
   expect(card(idA)).toBeFalsy()
   click(button('Recently performed'))
   expect(card(idB)).toBeTruthy()
   expect(card(idA)).toBeTruthy()
   click(button('Chest'))
   expect(card(idA)).toBeTruthy()
   expect(cb.onPickMany).not.toHaveBeenCalled()
 })
 it('keeps review open if the exact session callback declines',()=>{
   const onPickMany=vi.fn(()=>false)
   const {close}=render({onPickMany})
   click(card(idA));click(button('Add 1 exercise'))
   expect(onPickMany).toHaveBeenCalledTimes(1)
   expect(close).not.toHaveBeenCalled()
   expect(host.querySelectorAll('.vital-pick-selection button')).toHaveLength(1)
 })
 it('routes active-workout add to visual and preserves explicit single/config picker',()=>{
   exercisePicker(vi.fn(),{onPickMany:vi.fn()})
   const sheet=useUI.getState().sheets.at(-1)
   act(()=>root.render(sheet.render(()=>{})))
   expect(host.querySelector('.vital-picker')).toBeTruthy()
   click(button('Single exercise'))
   expect(host.querySelector('.vital-picker')).toBeFalsy()
   expect(host.querySelector('.item')).toBeTruthy()
 })
})
