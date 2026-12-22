import { expect,it } from 'vitest'
import { toCoachIntake } from './vital-profile-ai.js'
const profile={goal:'muscle',level:'advanced',equipment:'dumbbells',minutes:'45',days:[1,3,5],age:'32',height:'165',weight:'68',diet:'vegetarian',workActivity:'active',workSchedule:'rotating',sleep:'moderate',recovery:'low',avoid:['push']}
it('uses full editable profile in validated coach intake rather than only recognizing text',()=>{
 const p=toCoachIntake(profile,'Build arms, only on these days')
 expect(p).toMatchObject({goal:'muscle',experience:'advanced',equipment:['body weight','dumbbell'],preferredDays:[1,3,5],sessionMin:45,daysPerWeek:3,vitalPlan:true,vitalReduced:true})
 for(const term of ['Age 32','Height 165','Weight 68','vegetarian','active','rotating','moderate','low','Build arms'])expect(p.notes).toContain(term)
 expect(p.limitations).toContain('pressing')
 expect(toCoachIntake({...profile,minutes:''},'')).toBeNull()
})
it('does not put invalid personal data or arbitrary exclusions in the intake',()=>{
 const p=toCoachIntake({...profile,age:'12',height:'300',weight:'bad',avoid:['bad','pull']},'x'.repeat(1000))
 expect(p.notes.length).toBeLessThanOrEqual(600)
 expect(p.notes).not.toContain('Age 12');expect(p.notes).not.toContain('Height 300')
 expect(p.limitations).toBe('Exclude pulling and upper back')
})
