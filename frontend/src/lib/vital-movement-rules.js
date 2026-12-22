// Deterministic taxonomy from the original catalogue name and category. Rule matches are
// evidence, not individually verified biomechanical measurements. Never use muscle count
// to infer joint mechanics and never treat broad activity classes as a joint classification.
import reviewedCatalogue from './vital-catalogue-reviewed-20073.json'

const rule=(pattern,mechanics,words)=>({pattern,mechanics,words})
const RULES=[
 rule('Upper-back pull','compound',/\b(?:face pulls?|muscle ?ups?|rope climb|monkey bars)\b/),
 rule('Scapular movement','not-applicable',/\b(?:scapular retraction|scapular adduction|scapular shrugs?|scapula dips?|serratus wall slide)\b/),
 rule('Hip rotation','isolation',/\b(?:hip external rotation|hip internal rotation|hip clam shell|clam shell)\b/),
 rule('Shoulder rotation','isolation',/\b(?:external shoulder rotation|internal shoulder rotation|shoulder external rotation|shoulder internal rotation)\b/),
 rule('Neck movement','not-applicable',/\b(?:neck flexion|neck extension|neck side flexion|neck raises?|neck twist)\b/),
 rule('Ankle movement','isolation',/\b(?:tibialis (?:anterior )?(?:raise|press|curl)|foot eversion|foot inversion)\b/),
 rule('Grip and wrist','isolation',/\b(?:wrist roll(?:er)?|wrist rotation|finger curls?|finger press|hand squeeze|gripper hands)\b/),
 rule('Knee flexion','isolation',/\b(?:glute ham raise|glute hamstring raise|knee flexion|legs curls?|leg curls?)\b/),
 rule('Carry','compound',/\b(?:sandbag carry|goblet carry|high low carry|shield carry|timber carry|yoke walk|overhead march)\b/),
 rule('Sled movement','compound',/\b(?:power sled|sled drag|sled push|sled pull)\b/),
 rule('Trunk stability','not-applicable',/\b(?:shoulder taps?|hollow rock|dragon flag|front lever|windshield wipers|abdominal fallout|mountain climber|deadbug)\b/),
 rule('Abdominal flexion','not-applicable',/\b(?:air bike|flutter kicks?|curl up|cocoons|crunchy frog|jack knife|tuck up|toe tap|hanging toes to bar|leg hip raise|leg and hip raise|elbow to knee)\b/),
 rule('Hip extension','isolation',/\b(?:single leg bridge|hip bridge|hamstring bridge|glute march|glute squeeze|donkey kick|glute press|glute pulse bridge)\b/),
 rule('Cross-training movement','compound',/\b(?:thrusters?|wall ball|handstand walk|tire flip|turkish get up)\b/),
 rule('Single-leg strength','compound',/\b(?:patrick step|peterson step|poliquin step|step over box|deep knee bend|chair stand up)\b/),
 rule('Calves','isolation',/\b(?:calf press|rotary calf|standing calves)\b/),
 rule('Shoulder raise','isolation',/\b(?:y raise|t raise|w raise|empty can exercise|full can exercise)\b/),
 rule('Elbow extension','isolation',/\b(?:french press|tate press|skullcrushers?)\b/),

 rule('Horizontal press','compound',/\b(?:bench press|chest press|floor press|push[ -]?ups?)\b/),
 rule('Vertical press','compound',/\b(?:shoulder press|overhead press|military press|arnold press|push press|pike push[ -]?up)\b/),
 rule('Horizontal pull','compound',/\b(?:rows?|rowing)\b/),
 rule('Vertical pull','compound',/\b(?:pull[ -]?ups?|chin[ -]?ups?|lat pull[ -]?downs?)\b/),
 rule('Squat and leg press','compound',/\b(?:squats?|leg press)\b/),
 rule('Single-leg strength','compound',/\b(?:lunges?|step[ -]?ups?|split squat)\b/),
 rule('Hip hinge','compound',/\b(?:deadlift|dead lift|good morning|kettlebell (?:one arm |single arm |full |banded |side |overhand grip )?swings?)\b/),
 rule('Hip extension','isolation',/\b(?:hip thrusts?|glute bridge|hip extension|glute kickbacks?)\b/),
 rule('Chest fly','isolation',/\b(?:chest fl(?:y|ies|yes)|pec(?:toral)? deck|dumbbell fl(?:y|ies|yes))\b/),
 rule('Shoulder raise','isolation',/\b(?:lateral raises?|front raises?|rear delt raises?|reverse fly|reverse pec deck)\b/),
 rule('Elbow flexion','isolation',/\b(?:biceps? curls?|hammer curls?|preacher curls?|concentration curls?|spider curls?)\b/),
 rule('Elbow extension','isolation',/\b(?:triceps? extensions?|triceps? kickbacks?|push[ -]?downs?|skull crushers?)\b/),
 rule('Knee flexion','isolation',/\b(?:leg curls?|hamstring curls?)\b/),
 rule('Knee extension','isolation',/\b(?:leg extensions?|knee extensions?)\b/),
 rule('Calves','isolation',/\b(?:calf raises?|heel raises?|ankle plantarflexion)\b/),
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
 [rule('Hip extension','isolation',/\b(?:rear kick|back kick|single leg kick|hip raise|flat hip raise|reverse hyper)\b/),/glutes|hamstrings/],
 [rule('Elbow extension','isolation',/\bkickback\b/),/triceps/],
 [rule('Horizontal press','compound',/\b(?:close grip press|close press|diamond press)\b/),/triceps/],
 [rule('Chest fly','isolation',/\bcrossovers?\b/),/pectorals|chest/],
 [rule('Abdominal flexion','not-applicable',/\b(?:hip raise|pike|wipers?|kick out sit|leg pull in|scissors|scissor kick|toe touch|leg figure eight|leg cross|leg lift|knee circle|pulse up|v sit|floor wiper|lower back curl)\b/),/abs|abdominals|obliques/],
 [rule('Shoulder extension','isolation',/\b(?:straight arm pull down|straight arm pulldown)\b/),/lats|pectorals/],
 [rule('Shoulder raise','isolation',/\b(?:pull apart|pullapart|shoulder raises?|shoulder flexion|shoulder adduction|shoulder extension|scapula raise|trap raise|rear delt fly|flyes)\b/),/delts|shoulders|traps/],
 [rule('Hip abduction / adduction','isolation',/\b(?:clam|side kick|side leg kick|side leg raise|outward knee kick)\b/),/abductors|adductors|glutes/],
 [rule('Hip abduction / adduction','not-applicable',/\b(?:monster walk|side walk|lateral walk|duck walk)\b/),/abductors|adductors|glutes|quads/],
 [rule('Elbow flexion','isolation',/\b21s\b/),/biceps/],
 [rule('Hip hinge','compound',/\bswings?\b/),/glutes|hamstrings/],
 [rule('Vertical pull','compound',/\bchin\b/),/lats|latissimus|biceps/],
 [rule('Trunk stability','not-applicable',/\b(?:windmill|inchworm|bear crawl|crab walk|wall walk|side bridge|table top bridge|opposite arm and leg raise)\b/),/abs|abdominals|obliques|spine|core/],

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
// Exact-ID supplemental reviews against the bundled English descriptions, sampled from the
// review queue. The reasons are source paraphrases rather than inferred from muscle counts.
const reviewedDescriptions=new Map()
function reviewed(pattern,mechanics,reason,ids){for(const id of ids.split(' '))reviewedDescriptions.set(id,{patterns:[pattern],mechanics,evidence:`Reviewed catalogue description (${id}): ${reason}`,kind:'description-reviewed'})}
reviewed('Elbow extension','isolation','body or load lowers and returns through elbow extension','0816 1191 4803 4804 1734')
reviewed('Horizontal press','compound','chest and triceps press from incline or rack pins','0048 1751')
reviewed('Shoulder raise','isolation','incline forward shoulder/serratus raise','0050 0328 0759')
reviewed('Trunk lateral flexion','not-applicable','side bend with bar on shoulders','0096')
reviewed('Knee flexion','isolation','prone assisted leg curl toward glutes','0016')
reviewed('Hip abduction / adduction','isolation','lying band leg raise, target hip abductors','0912')
reviewed('Hip extension','isolation','one leg extends or kicks back at the hip, or one-leg hip thrust','3034 6742 4421 5120 9928 8083 6209 4772 1049 2149 11059 7281 2161 3903 3114 5774')
reviewed('Hip abduction / adduction','isolation','angled-out glute medius kickback or side-lying leg kickback','5470 9863')
reviewed('Chest fly','isolation','cable crossover or seated pec-dec chest motion','0155 8621')
reviewed('Wrist / forearm','isolation','reverse grip curl with forearm and brachialis target or finger squeeze','2954 11791 11794')
reviewed('Neck movement','not-applicable','side flexion, head rotation or resisted side neck raise','2283 2284 4432 4431 0838')
reviewed('Ankle movement','unclassified','name and target indicate shin/toe raise but description describes plantarflexion; conflict needs review','1396 9509')
reviewed('Calves','not-applicable','toe walking with heels lifted, including lateral variations','10761 10760 10762 4802')
reviewed('Trunk stability','not-applicable','crawl on hands and feet with knees hovering','3360')
reviewed('Hip extension','isolation','reverse tabletop with hips lifted','4800')
reviewed('Trunk stability','unclassified','reverse tabletop combined with foot hops or rotating arm sweep','10057 4801')
reviewed('Hip hinge','compound','standing supported hip hinge','1157')
reviewed('Upper-back pull','compound','hand-over-hand rope climbing','10439 2709')
reviewed('Strongman event','compound','floor-to-overhead thick axle or log lift, stone or object platform loading, or vehicle flip','2733 2724 3317 2722 2721 2707')
reviewed('Carry','compound','loaded distance walk or stairs, rope truck pull or loaded wheelbarrow push','2716 2725 2712 2710 2723')
reviewed('Strongman event','compound','explosive heavy-object throw over bar','3307 2731')
reviewed('Strongman event','unclassified','grip challenge or grip-and-pull contest; description does not establish joint mechanism','3306 2708')
const MODALITIES={cardio:'Cardio / locomotion',stretching:'Stretching',mobility:'Mobility',yoga:'Yoga',pilates:'Pilates',combat:'Combat',rehab:'Rehabilitation',plyometrics:'Jump / explosive',olympic:'Olympic lift',isometric:'Isometric hold'}
export const movementRuleOptions=[...new Set([...RULES.map(r=>r.pattern),...CONDITIONAL.map(([r])=>r.pattern),...Array.from(reviewedDescriptions.values()).flatMap(r=>r.patterns),...Object.values(MODALITIES),...Object.values(reviewedCatalogue).flatMap(r=>r.patterns)])]
export function movementEvidence(ex){
  const reviewedCatalogueRow=Object.hasOwn(reviewedCatalogue,ex.id)?reviewedCatalogue[ex.id]:null
  if(reviewedCatalogueRow&&reviewedCatalogueRow.sourceName===ex.n){
    const {patterns,mechanics,reason}=reviewedCatalogueRow
    return {patterns:[...patterns],mechanics,evidence:`Reviewed original catalogue (${ex.id}): ${reason}`,kind:'description-reviewed'}
  }
  if(reviewedDescriptions.has(ex.id))return reviewedDescriptions.get(ex.id)
  const name=ex.n.toLowerCase().replace(/[-–]/g,' ')
  .replace(/\b(?:inside |on |in |at )?(?:squat cage|squat rack|pull up cage|dip pull up cage|squat position)\b/g,' ')
  .replace(/\b(?:with|using) (?:a |the )?(?:rope(?: attachment)?|chains?|rack|towel|bed sheet|(?:[12] )?board|bar|v bar|mag grip|arm blaster|chest support|back support|resistance band|chair|wall|stability ball)\b/g,' ')
  .replace(/\b(?:with hanging band technique|with band suspended kettlebell)\b/g,' ')
  const modality=MODALITIES[ex.cat]
  // A stretch, pose, rehab exercise or cardio drill is not a resistance rep merely
  // because its name contains a familiar lifting word. Prefer explicit category here.
  if(modality && !['plyometrics','olympic','isometric'].includes(ex.cat)) return {patterns:[modality],mechanics:'not-applicable',evidence:`Catalogue category: ${ex.cat}`,kind:'category'}
  let hits=RULES.filter(r=>r.words.test(name))
  // Straight-arm pulldown is shoulder extension rather than ordinary multi-joint vertical pull.
  if(/\bstraight arms? pull ?down\b/.test(name))hits=[rule('Shoulder extension','isolation',/./)]
  // Do not call a triceps kickback a hip extension, and distinguish upright row from horizontal pull.
  if(/\bkickback\b/.test(name)&&/triceps/.test(ex.tg||''))hits=[rule('Elbow extension','isolation',/./)]
  if(/\bupright rows?\b/.test(name))hits=hits.filter(r=>r.pattern!=='Horizontal pull').concat(rule('Upper-back pull','compound',/./))
  if(!hits.length)hits.push(...CONDITIONAL.filter(([r,target])=>r.words.test(name)&&target.test(ex.tg||'')).map(([r])=>r))
  if (ex.cat==='isometric') return {patterns:[...new Set([modality,...hits.map(r=>r.pattern)])],mechanics:'not-applicable',evidence:`Catalogue category: ${ex.cat}`,kind:'category'}
  // Multiple named actions, unusual combinations and holds stay reviewable. A broad
  // category alone never proves a compound / isolation joint count.
  const patterns=[...new Set([...hits.map(r=>r.pattern),...(modality?[modality]:[])])]
  const ambiguous=/\b(?:stretch|hold|form check|position|combination|combo|complex|with|and|to)\b/.test(name)
  const types=new Set(hits.map(r=>r.mechanics))
  // Two taxonomic labels for one recognizable motion (split squat), or multiple named
  // compound actions, support the same mechanics class; conflicting or vaguely described
  // actions are left unresolved. Olympic/plyometric name evidence must still identify motion.
  const mechanics=!/\b(?:glute ham(?:string)? raise|triceps press)\b/.test(name)&&hits.length&&types.size===1&&(!ambiguous||(/\bclean and jerk\b/.test(name)&&ex.cat==='olympic')) ? hits[0].mechanics : 'unclassified'
  return {patterns,mechanics,evidence:hits.length?`Catalogue name: ${ex.n}; primary target: ${ex.tg || 'not supplied'}; matched ${hits.map(r=>r.pattern).join(', ')}`:modality?`Catalogue category: ${ex.cat}; mechanics require review`:`No specific movement rule for “${ex.n}” (${ex.cat || 'no category'})`,kind:hits.length?'name-rule':modality?'category':'unclassified'}
}
