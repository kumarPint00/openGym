// Deterministic taxonomy from the original catalogue name and category. Rule matches are
// evidence, not individually verified biomechanical measurements. Never use muscle count
// to infer joint mechanics and never treat broad activity classes as a joint classification.
const rule=(pattern,mechanics,words)=>({pattern,mechanics,words})
const RULES=[
 rule('Horizontal press','compound',/\b(?:bench press|chest press|floor press|push[ -]?ups?)\b/),
 rule('Vertical press','compound',/\b(?:shoulder press|overhead press|military press|arnold press|push press|pike push[ -]?up)\b/),
 rule('Horizontal pull','compound',/\b(?:rows?|rowing)\b/),
 rule('Vertical pull','compound',/\b(?:pull[ -]?ups?|chin[ -]?ups?|lat pull[ -]?downs?)\b/),
 rule('Squat and leg press','compound',/\b(?:squats?|leg press)\b/),
 rule('Single-leg strength','compound',/\b(?:lunges?|step[ -]?ups?|split squat)\b/),
 rule('Hip hinge','compound',/\b(?:deadlift|dead lift|good morning|kettlebell swings?)\b/),
 rule('Hip extension','isolation',/\b(?:hip thrust|glute bridge|hip extension|kickbacks?)\b/),
 rule('Chest fly','isolation',/\b(?:chest fl(?:y|ies)|pec(?:toral)? deck|crossover|dumbbell fl(?:y|ies))\b/),
 rule('Shoulder raise','isolation',/\b(?:lateral raise|front raise|rear delt raise|reverse fly|reverse pec deck)\b/),
 rule('Elbow flexion','isolation',/\b(?:biceps? curls?|hammer curls?|preacher curls?|concentration curls?|spider curls?)\b/),
 rule('Elbow extension','isolation',/\b(?:triceps? extensions?|triceps? kickbacks?|push[ -]?downs?|skull crushers?)\b/),
 rule('Knee flexion','isolation',/\b(?:leg curls?|hamstring curls?)\b/),
 rule('Knee extension','isolation',/\b(?:leg extensions?|knee extensions?)\b/),
 rule('Calves','isolation',/\b(?:calf raise|heel raise|ankle plantarflexion)\b/),
 rule('Hip abduction / adduction','isolation',/\b(?:hip abduction|hip adduction|hip abductor|hip adductor)\b/),
 rule('Wrist / forearm','isolation',/\b(?:wrist curls?|wrist extension|wrist flexion|wrist pronation|wrist supination)\b/),
 rule('Trunk stability','not-applicable',/\b(?:planks?|dead bugs?|bird dogs?|pallof press)\b/),
 rule('Abdominal flexion','not-applicable',/\b(?:crunch(?:es)?|sit[ -]?ups?)\b/),
 rule('Trunk rotation','not-applicable',/\b(?:russian twists?|wood ?chop|torso rotation|trunk rotation)\b/),
 rule('Carry','compound',/\b(?:farmer[’'s]* (?:walk|carry)|suitcase carry|overhead carry|loaded carry)\b/),
 rule('Olympic lift','compound',/\b(?:snatch|clean and jerk|power clean|hang clean|clean pull|split jerk)\b/),
 rule('Jump / explosive','compound',/\b(?:jumps?|hops?|burpees?|bounds?)\b/),
 rule('Dip','compound',/\b(?:chest dips?|triceps? dips?|parallel bar dips?|bench dips?)\b/),
]
// Broader name terms are only used when the original primary target agrees.
// Catalogue names like pulldown, curl, fly and press are otherwise ambiguous.
const CONDITIONAL=[
 [rule('Elbow flexion','isolation',/\bcurls?\b/),/biceps|brachialis/],
 [rule('Chest fly','isolation',/\bfl(?:y|ies)\b/),/pectorals|chest/],
 [rule('Horizontal press','compound',/\bpress(?:es)?\b/),/pectorals|chest/],
 [rule('Vertical press','compound',/\bpress(?:es)?\b/),/delts|shoulders/],
 [rule('Vertical pull','compound',/\bpull ?down\b/),/lats|latissimus/],
 [rule('Shoulder raise','isolation',/\b(?:raise|fly|fl(?:ies))\b/),/delts|shoulders/],
 [rule('Dip','compound',/\bdips?\b/),/triceps|pectorals/],
 [rule('Elbow extension','isolation',/\b(?:extension|pressdown|skullcrusher)\b/),/triceps/],
 [rule('Hip hinge','compound',/\b(?:rack pull|rdl|pull through)\b/),/glutes|hamstrings|spine/],
 [rule('Hip extension','isolation',/\b(?:frog pump|butt bridge|hip lift|reverse hyperextension)\b/),/glutes|hamstrings/],
 [rule('Trunk extension','not-applicable',/\b(?:hyperextension|back extension|superman)\b/),/spine|lower back|glutes|hamstrings/],
 [rule('Trunk stability','not-applicable',/\b(?:rollerout|rollout|bear crawl|body saw|hollow body)\b/),/abs|abdominals|core/],
 [rule('Abdominal flexion','not-applicable',/\b(?:v[ -]?up|jackknife|ab tuck|toe touch|heel touch|leg raise|knee raise)\b/),/abs|abdominals|obliques/],
 [rule('Trunk rotation','not-applicable',/\b(?:twist|chop)\b/),/obliques|abs/],
 [rule('Trunk lateral flexion','not-applicable',/\bside bend\b/),/obliques|abs/],
 [rule('Hip flexion','isolation',/\b(?:hip flexion|leg raise|knee raise)\b/),/hip flexors/],
 [rule('Hip abduction / adduction','isolation',/\b(?:abduction|adduction|lateral walk|side leg raise)\b/),/abductors|adductors|glutes/],
 [rule('Shoulder rotation','isolation',/\b(?:external rotation|internal rotation)\b/),/delts|rotator cuff|shoulders/],
 [rule('Shoulder extension','isolation',/\b(?:pullover|straight arm pull ?down)\b/),/lats|pectorals/],
 [rule('Scapular elevation','isolation',/\bshrugs?\b/),/traps|trapezius/],
 [rule('Wrist / forearm','isolation',/\b(?:pronation|supination|finger curl|reverse curl)\b/),/forearms/],
 [rule('Ankle dorsiflexion','isolation',/\b(?:tibialis raise|toe raise)\b/),/calves|tibialis/],
 [rule('Carry','compound',/\b(?:zercher carry|rack carry)\b/),/abs|glutes|forearms|core/],
]
const MODALITIES={cardio:'Cardio / locomotion',stretching:'Stretching',mobility:'Mobility',yoga:'Yoga',pilates:'Pilates',combat:'Combat',rehab:'Rehabilitation',plyometrics:'Jump / explosive',olympic:'Olympic lift',isometric:'Isometric hold'}
export const movementRuleOptions=[...new Set([...RULES.map(r=>r.pattern),...CONDITIONAL.map(([r])=>r.pattern),...Object.values(MODALITIES)])]
export function movementEvidence(ex){
  const name=ex.n.toLowerCase().replace(/[-–]/g,' ')
  const modality=MODALITIES[ex.cat]
  // A stretch, pose, rehab exercise or cardio drill is not a resistance rep merely
  // because its name contains a familiar lifting word. Prefer explicit category here.
  if(modality && !['plyometrics','olympic','isometric'].includes(ex.cat)) return {patterns:[modality],mechanics:'not-applicable',evidence:`Catalogue category: ${ex.cat}`,kind:'category'}
  const hits=RULES.filter(r=>r.words.test(name))
  if(!hits.length)hits.push(...CONDITIONAL.filter(([r,target])=>r.words.test(name)&&target.test(ex.tg||'')).map(([r])=>r))
  if (ex.cat==='isometric') return {patterns:[...new Set([modality,...hits.map(r=>r.pattern)])],mechanics:'not-applicable',evidence:`Catalogue category: ${ex.cat}`,kind:'category'}
  // Multiple named actions, unusual combinations and holds stay reviewable. A broad
  // category alone never proves a compound / isolation joint count.
  const patterns=[...new Set([...hits.map(r=>r.pattern),...(modality?[modality]:[])])]
  const ambiguous=/\b(?:stretch|hold|position|combination|combo|complex|with|and|to)\b/.test(name) || new Set(hits.map(r=>r.pattern)).size>1
  const mechanics=hits.length===1&&!ambiguous ? hits[0].mechanics : 'unclassified'
  return {patterns,mechanics,evidence:hits.length?`Catalogue name: ${ex.n}; primary target: ${ex.tg || 'not supplied'}; matched ${hits.map(r=>r.pattern).join(', ')}`:modality?`Catalogue category: ${ex.cat}; mechanics require review`:`No specific movement rule for “${ex.n}” (${ex.cat || 'no category'})`,kind:hits.length?'name-rule':modality?'category':'unclassified'}
}
