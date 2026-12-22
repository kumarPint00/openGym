// Deliberately narrow, reviewed catalogue identities; a shape or brand name is never a match.
export const SCANNABLE_MACHINES = [
  { id:'leg-press', name:'Leg press', labels:['leg press','legpress'], ids:['0739','0740'] },
  { id:'leg-extension', name:'Leg extension', labels:['leg extension','leg ext'], ids:['0585','1873'] },
  { id:'seated-leg-curl', name:'Seated leg curl', labels:['seated leg curl','seated hamstring curl'], ids:['0599','1586'] },
  { id:'lying-leg-curl', name:'Lying leg curl', labels:['lying leg curl','prone leg curl','prone hamstring curl'], ids:['0586'] },
  { id:'leg-curl', name:'Leg curl (check seated or lying)', labels:['leg curl','hamstring curl'], ids:['0599','0586'] },
  { id:'chest-press', name:'Chest press', labels:['chest press'], ids:['0577','0576'] },
  { id:'shoulder-press', name:'Shoulder press', labels:['shoulder press','overhead press','military press'], ids:['0603','1454'] },
  { id:'lat-pulldown', name:'Lat pulldown', labels:['lat pulldown','lat pull down','lat pull-down','lat pull'], ids:['0579','0673'] },
  { id:'seated-row', name:'Seated row', labels:['seated row','low row'], ids:['0588','1235'] },
  { id:'pec-deck', name:'Pec deck', labels:['pec deck','pectoral fly','pec fly','chest fly'], ids:['1030','0596'] },
  { id:'rear-delt', name:'Rear delt fly', labels:['rear delt','reverse fly','rear deltoid'], ids:['0602','0601'] },
  { id:'assist', name:'Assisted pull-up / dip', labels:['assisted pull up','assisted pullup','assisted chin up','assisted dip','chin dip assist','dip chin assist'], ids:['0017','0009','0019'] },
  { id:'abduction', name:'Hip abduction', labels:['hip abduction','hip abductor','outer thigh'], ids:['0597'] },
  { id:'adduction', name:'Hip adduction', labels:['hip adduction','hip adductor','inner thigh'], ids:['0598'] },
  { id:'hack-squat', name:'Hack squat', labels:['hack squat'], ids:['0743'] },
  { id:'smith', name:'Smith machine', labels:['smith machine'], ids:['0748','0750'] },
  { id:'biceps-curl', name:'Machine biceps curl', labels:['biceps curl','bicep curl','preacher curl'], ids:['0575','0592'] },
  { id:'triceps-extension', name:'Machine triceps extension', labels:['triceps extension','tricep extension'], ids:['0607','1033'] },
  { id:'calf-seated', name:'Seated calf raise', labels:['seated calf raise'], ids:['0594'] },
  { id:'calf-standing', name:'Standing calf raise', labels:['standing calf raise'], ids:['0605'] },
  { id:'lateral-raise', name:'Machine lateral raise', labels:['lateral raise'], ids:['0584','1876'] },
  { id:'hip-thrust', name:'Machine hip thrust', labels:['hip thrust','glute drive','glute bridge'], ids:['2146'] },
  { id:'back-extension', name:'Machine back extension', labels:['back extension','lumbar extension'], ids:['0573'] },
]

export const normalMachineLabel = value => String(value || '').toLowerCase().normalize('NFKD')
  .replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()

export function matchMachineLabels(text) {
  const words = normalMachineLabel(text).slice(0,4000)
  const matches = []
  for (const machine of SCANNABLE_MACHINES) {
    for (const label of machine.labels) {
      const alias = normalMachineLabel(label)
      const from = (' '+words+' ').indexOf(' '+alias+' ')
      if (from !== -1) matches.push({ machine, from, to:from+alias.length })
    }
  }
  // A more specific phrase at the same position trumps a nested generic match. Separate
  // phrases remain separate candidates (including two combined stations on one sign).
  const visible = matches.filter(m=>!matches.some(n=>n.from<=m.from && n.to>=m.to && n.to-n.from>m.to-m.from))
  return [...new Set(visible.sort((a,b)=>a.from-b.from || (b.to-b.from)-(a.to-a.from)).map(m=>m.machine))]
}

export function canScanMachinePhoto(file) {
  return !!file && file.size > 0 && file.size <= 18 * 1024 * 1024
    && (file.type && file.type !== 'application/octet-stream'
      ? /^image\/(?:jpe?g|png|webp|bmp|heic|heif|avif|gif)$/i.test(file.type)
      : /\.(?:jpe?g|png|webp|bmp|heic|heif|avif|gif)$/i.test(file.name || ''))
}
