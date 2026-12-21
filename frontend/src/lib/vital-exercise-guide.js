// Reviewed canonical catalogue IDs. Alternate drawings and numbered variations are left in
// the full searchable catalogue; these group only distinct, useful choices, not duplicates.
export const movementFamilies = [
  { title: 'Horizontal press', ids: ['0025', '0289', '0662', '0047', '0314', '0577', '0030', '0251'] },
  { title: 'Squat and leg press', ids: ['1197', '1760', '3593', '0042', '8375', '0585', '0743', '1004', '7557'] },
  { title: 'Vertical pull', ids: ['0652', '1326', '2330', '1047', '0017', '0375'] },
  { title: 'Hip hinge', ids: ['0032', '0085', '1459', '0549', '0811', '0117', '0044'] },
  { title: 'Horizontal pull', ids: ['0861', '0027', '1236', '0293', '3896', '0499', '1350'] },
  { title: 'Shoulders and upper back', ids: ['0426', '0405', '1162', '0334', '0310', '0380', '5656', '1503', '0406', '0095', '0178'] },
  { title: 'Single-leg strength', ids: ['0336', '4295', '3743', '2290', '0801', '4853'] },
  { title: 'Glutes and hamstrings', ids: ['2072', '1060', '0586', '0599', '7589'] },
  { title: 'Chest fly', ids: ['0308', '0227', '1030'] },
  { title: 'Arms', ids: ['0416', '0313', '0031', '0868', '0201', '0430', '0297', '0333', '0194'] },
  { title: 'Calves', ids: ['3018', '1372', '0594', '5052'] },
  { title: 'Trunk stability', ids: ['0463', '0715', '0276', '1241', '0979', '0630', '4093'] },
  { title: 'Abdominal flexion', ids: ['0274', '0872', '0472', '0175'] },
  { title: 'Conditioning and carries', ids: ['2258', '2259', '1161', '2138', '2612', '3094', '4528', '2910', '2192'] },
  { title: 'Mobility', ids: ['4580', '1053', '1511', '1377', '8052'] },
]

// Show representative movements first, not eight variants of one lift. Then continue one
// per family per round. Keep IDs unchanged so plans and history still refer to the same moves.
export const commonMovementIds = Array.from({ length: Math.max(...movementFamilies.map(group => group.ids.length)) })
  .flatMap((_, round) => movementFamilies.flatMap(({ ids }) => ids[round] || []))
const ranks = new Map(commonMovementIds.map((id, index) => [id, index]))
export function featuredMovements(exercises, selected = () => false) {
  return [
    ...exercises.filter(ex => !ranks.has(ex.id) && selected(ex)),
    ...exercises.filter(ex => ranks.has(ex.id)).sort((a, b) => ranks.get(a.id) - ranks.get(b.id)),
  ]
}
export const movementFamily = id => movementFamilies.find(group => group.ids.includes(id))

// Original cues reviewed against the exact catalogue movement. Never apply another movement's
// guide to a custom exercise, an unknown ID, or a variant that has not been reviewed.
const cues = {
  '0025': ['Plant both feet and set a comfortable grip with wrists above elbows at the bottom. Use a spotter or safeties when needed.', 'Lower under control to your chest, then press up without changing your foot or shoulder position.', 'Avoid bouncing the bar, lifting your hips from the bench or pressing an amount you cannot rack safely.'],
  '0289': ['Sit with the dumbbells on your thighs, then lie back and settle both feet on the floor.', 'Lower each dumbbell to a comfortable depth with wrists over elbows, then press both up together.', 'Avoid letting wrists fold back or dropping the dumbbells into a range your shoulders do not tolerate.'],
  '0662': ['Place hands a little wider than shoulders and walk feet back into a straight line from head to heels.', 'Keep ribs and hips together as you lower, then press the floor away.', 'Avoid letting hips sag, leading with your chin or forcing depth after you lose control.'],
  '0577': ['Adjust the seat so the handles begin near mid-chest. Plant your feet and settle your back against the pad.', 'Press the handles away together, then return slowly until you reach a comfortable stretch.', 'Avoid shrugging into the handles or letting the return pull your shoulders too far back.'],
  '1197': ['Stand with feet at a comfortable width. Keep heels and the base of each big and little toe down.', 'Bend hips and knees together, then stand by pressing through your whole foot.', 'Avoid forcing a depth that lifts your heels or changes your balance.'],
  '1760': ['Hold one dumbbell upright close to your chest and set feet where you can squat comfortably.', 'Sit down between your feet, keeping the load close; stand without tipping forward.', 'Avoid letting the weight drift away or dropping into the bottom uncontrolled.'],
  '3593': ['Set rack safeties, center the bar across your upper back and take a stable stance.', 'Brace, bend hips and knees together, and stand while keeping pressure through your whole foot.', 'Avoid walking too far from the rack or forcing more depth after your feet or torso lose position.'],
  '0042': ['Rest the bar on the front of the shoulders with elbows comfortably high; set rack safeties.', 'Brace and squat down, then stand while keeping the elbows and chest from dropping.', 'Avoid trying to hold the bar entirely in the hands or allowing it to roll down the arms.'],
  '8375': ['Sit with your back and hips against the pad and both feet fully supported on the platform.', 'Lower the platform until just before your hips lift, then push through your whole foot.', 'Avoid going so deep that the pelvis tucks off the pad, or slamming your knees straight.'],
  '0585': ['Set the seat so the machine pivot lines up with your knees and the shin pad sits above the ankles.', 'Extend the knees smoothly, then lower the pad without letting the stack slam.', 'Avoid kicking the load up or lifting your hips to finish the rep.'],
  '0652': ['Take an overhand grip on a secure bar. Begin with your arms long and your body still.', 'Pull elbows toward your sides and lower under control. Use assistance if needed for clean reps.', 'Avoid swinging, kicking or craning your neck over the bar.'],
  '1326': ['Take an underhand grip at about shoulder width and start from a still hang.', 'Drive elbows down as you pull up; lower smoothly to the start.', 'Avoid turning the movement into a kick or letting your wrists roll away from their comfortable position.'],
  '2330': ['Secure your thighs under the pad and take an overhand grip you can control.', 'Pull your elbows down and bring the bar toward the upper chest, then let the arms lengthen overhead.', 'Avoid yanking the bar behind your neck or leaning so far back that it becomes a row.'],
  '0032': ['Set the bar over midfoot, grip it just outside the legs, and brace before lifting.', 'Press the floor away, keep the bar close, then hinge and bend the knees to set it down.', 'Avoid jerking slack out of the bar, letting it drift forward or leaning back to finish.'],
  '0085': ['Start standing with the bar against your thighs and a slight bend in your knees.', 'Hinge your hips back with the bar close; stand when you reach your comfortable hamstring range.', 'Avoid chasing the floor or turning the rep into a squat by bending deeper at the knees.'],
  '1459': ['Hold the dumbbells close to the thighs and soften your knees before you hinge.', 'Send your hips back and let the dumbbells track near your legs; stand without leaning back.', 'Avoid reaching the dumbbells toward the floor at the expense of your back position.'],
  '0549': ['Place the kettlebell just in front of you with room around you, then hinge to grip it with two hands.', 'Hike it between your legs and snap your hips forward so the bell floats; hinge again as it falls.', 'Avoid lifting the bell with your arms or bending your knees into a deep squat on every swing.'],
  '0861': ['Sit with feet braced and take the handle with shoulders relaxed and torso tall.', 'Draw the handle toward your lower ribs, then let your arms reach forward under control.', 'Avoid jerking from your lower back or shrugging to finish the pull.'],
  '0027': ['Hinge at the hips with soft knees, grip the bar, and brace with your torso steady.', 'Pull toward your lower ribs and lower the bar until your arms lengthen without lifting your chest.', 'Avoid standing up on each rep or using a load that forces your torso to swing.'],
  '1236': ['Brace one hand on a secure rack and set both feet for balance, then hinge to let the dumbbell hang.', 'Pull the working elbow toward your hip and lower until the arm lengthens again.', 'Avoid twisting your torso up or shrugging to get the dumbbell higher.'],
  '0426': ['Stand with both dumbbells at shoulder height and feet planted. Keep ribs over pelvis.', 'Press overhead until your arms extend comfortably, then lower back to shoulder height.', 'Avoid turning the press into a backbend or pushing off the floor with your legs.'],
  '0405': ['Sit with feet planted, dumbbells at shoulder height and your torso supported or steady.', 'Press both dumbbells up without bumping them together, then lower to your comfortable start depth.', 'Avoid flaring your ribs or dropping your elbows deeper than your shoulders can control.'],
  '0334': ['Hold light dumbbells at your sides with soft elbows and steady feet.', 'Raise your upper arms slightly forward of your sides, then lower without swinging.', 'Avoid lifting by shrugging or using your legs to launch the weights.'],
  '5656': ['Attach a rope near face level, take both ends and stand far enough back to put the cable under tension.', 'Pull the rope toward your face while spreading the ends; return with control.', 'Avoid leaning back to move the load or pulling the rope down toward your waist.'],
  '0336': ['Hold dumbbells at your sides and start with feet about hip-width apart.', 'Step forward and bend both knees; push through your front foot to return.', 'Avoid stepping along a tightrope or letting the back knee hit the floor.'],
  '0801': ['Choose a secure step low enough to keep your hips level and place your entire lead foot on it.', 'Drive through the foot on the step, then lower with that leg in control.', 'Avoid launching off the back foot or letting the lead knee fold inward.'],
  '1060': ['Anchor the bench, rest the upper back against it and pad the bar across your hip crease.', 'Press through your feet to raise your hips, then lower slowly without changing your foot position.', 'Avoid throwing your head back or finishing by arching the lower back instead of extending the hips.'],
  '0586': ['Line your knees up with the machine pivot and place the pad just above the heels.', 'Curl the pad toward you without lifting your hips, then straighten your knees slowly.', 'Avoid letting the pad slam down or arching your back to finish.'],
  '0313': ['Hold a dumbbell in each hand with palms facing in and upper arms close to your sides.', 'Bend your elbows with the grip unchanged and lower slowly to long arms.', 'Avoid rocking your torso or pushing your elbows forward to get past the sticking point.'],
  '0201': ['Set a cable handle high, grip it evenly and place elbows close to your sides.', 'Straighten the elbows while keeping upper arms still, then let the handle return slowly.', 'Avoid leaning your body weight onto the handle or letting elbows travel with every rep.'],
  '3018': ['Stand with weight evenly distributed across your feet. Use support for balance if needed.', 'Rise onto the balls of both feet, pause and lower with control.', 'Avoid bouncing or rolling onto the outside edges of your feet.'],
  '0463': ['Place elbows below shoulders and step feet back with your body in one long line.', 'Gently brace, keep hips in line with shoulders and continue breathing.', 'Avoid sagging at the waist, hiking hips high or holding your breath.'],
  '0715': ['Lie on one side with your elbow beneath your shoulder. Stack or stagger your feet for balance.', 'Raise your hips until your body forms a line, then hold while breathing.', 'Avoid rolling your chest down or allowing your supporting shoulder to collapse.'],
  '0276': ['Lie on your back with arms up and hips and knees bent. Set your ribs down before moving.', 'Reach opposite arm and leg away only as far as you can keep your torso steady, then alternate.', 'Avoid reaching so far that your low back arches or your ribs lift.'],
  '1241': ['Begin on hands and knees with wrists beneath shoulders and knees beneath hips.', 'Reach one arm and the opposite leg long, pause, return and switch sides.', 'Avoid rotating your pelvis or lifting your leg higher by arching your lower back.'],
  '0274': ['Lie with knees bent and feet planted; let your hands lightly support your head if needed.', 'Curl the shoulder blades just off the floor, then lower without dropping.', 'Avoid yanking on your neck or turning the curl into a full sit-up.'],
  '1161': ['Secure your feet and sit tall at the catch with knees bent and arms long.', 'Push with legs, swing the torso slightly and pull the handle in. Return arms, torso, then legs.', 'Avoid pulling with the arms first or bending the knees before the handle clears them on the return.'],
  '2258': ['Choose a clear route and begin at an easy pace with your shoulders loose.', 'Walk with relaxed arm swing and a stride you can repeat comfortably.', 'Avoid overstriding to force the pace; take slightly quicker steps instead.'],
  '1377': ['Face a wall with hands supported and one foot behind you, pointing forward.', 'Keep the back knee straight and heel down as you lean gently into the wall.', 'Avoid bouncing, turning the rear foot outward or pushing into pain.'],
  '0047': ['Set a stable incline and use safeties or a spotter. Plant your feet before unracking.', 'Lower the bar toward your upper chest with wrists over elbows, then press without losing the shoulder position.', 'Avoid setting the bench so upright that the movement becomes an overhead press or bouncing the bar on your chest.'],
  '0314': ['Set a moderate bench incline and bring the dumbbells to the sides of your chest before the first rep.', 'Press the weights upward, then lower evenly to a depth you can control.', 'Avoid forcing your elbows below your comfortable range or bringing the bells together hard at the top.'],
  '0030': ['Use a grip about shoulder width and line wrists up over the forearms. Set your feet and rack safeties.', 'Lower toward the lower chest and press back up with elbows moving naturally.', 'Avoid narrowing the grip until your wrists bend sideways or dropping the bar onto your chest.'],
  '1047': ['Secure your thighs under the pads and hold the close-grip attachment with arms extended.', 'Pull the elbows down until the handle nears your upper chest, then return slowly.', 'Avoid driving the cable with a big backward swing or extending your neck to reach the handle.'],
  '0017': ['Set enough assistance to move smoothly, use the machine’s step, and settle your knees or feet on its support.', 'Pull upward without swinging, and return slowly to extended arms.', 'Avoid dismounting abruptly or assuming a higher displayed assistance weight means a harder rep.'],
  '0811': ['Stand centered inside the trap bar and grip both handles evenly. Brace before driving from the floor.', 'Stand tall as the bar rises level, then bend hips and knees so it returns under control.', 'Avoid gripping one end of the handles, tilting the bar or leaning backward at the top.'],
  '0117': ['Take a wider stance with toes turned out as needed. Grip the bar between your legs and brace before lifting.', 'Push the floor away and stand tall, keeping the bar close. Lower by reversing the motion.', 'Avoid choosing a stance so wide that you cannot keep weight on your whole feet.'],
  '0499': ['Grip a securely fixed bar and position your heels so your body forms a straight line.', 'Pull your chest toward the bar, then lower without changing hip height.', 'Avoid setting an unsecured bar or reaching the bar by craning your neck.'],
  '1350': ['Adjust the seat and chest pad so you can reach the handles without rounding forward.', 'Row the handles back with the chest against the support, then reach forward under control.', 'Avoid lifting off the pad or jerking the machine to get the first rep moving.'],
  '1162': ['Start with the bar at the front of your shoulders. Set your feet, brace and keep wrists over forearms.', 'Move your head just out of the way of the bar, press overhead, then return under control.', 'Avoid driving with your knees or arching farther back as the set gets harder.'],
  '0178': ['Use a low cable and stand with the working arm away from the stack, holding the handle with a soft elbow.', 'Raise the upper arm out and slightly forward, then lower smoothly against the cable.', 'Avoid rotating toward or away from the stack or shrugging to finish.'],
  '2290': ['Rest the rear foot on a stable bench and place the front foot far enough forward to balance.', 'Lower by bending the front knee and hip; push through the front foot to stand.', 'Avoid pushing mostly from the back foot or using a bench that shifts under load.'],
  '2072': ['Set your upper back against a stable bench, plant your feet and let your hips start low.', 'Press through your feet until your hips extend, then lower under control.', 'Avoid throwing your head back or finishing by arching your lower back.'],
  '0599': ['Adjust the back support so knees line up with the machine pivot and place the moving pad above your heels.', 'Curl the lower legs back, hold briefly, then straighten slowly.', 'Avoid lifting your thighs off the support or letting the weight stack slam.'],
  '0308': ['Lie on a flat bench with the dumbbells above your chest and your elbows softly bent.', 'Open your arms in an arc to a comfortable stretch, then bring them back above your chest.', 'Avoid making the arms rigid or forcing a deeper stretch when the shoulders lose control.'],
  '1030': ['Adjust the seat so the machine pads or handles match your shoulder height and your back is supported.', 'Bring your arms together in front of your chest, then slowly reopen.', 'Avoid letting the machine pull your arms back too far or lifting off the seat.'],
  '0416': ['Stand with feet steady and dumbbells beside your thighs. Keep your upper arms near your ribs.', 'Curl the weights and turn the palms upward as comfortable, then lower slowly.', 'Avoid using a hip swing or letting your shoulders roll back to move more weight.'],
  '0594': ['Set the pad across your thighs and place the balls of your feet securely on the platform.', 'Raise your heels, pause, then lower them to a comfortable stretch.', 'Avoid bouncing at the bottom or rolling over the outer edge of your foot.'],
  '0979': ['Anchor the band securely at chest height and stand sideways to the anchor with light tension.', 'Press your hands straight away from your chest and return without letting your torso turn.', 'Avoid stepping so far from the anchor that you cannot stay square or the band is overstretched.'],
  '8052': ['Start in the kneeling position shown, with your support steady and hips comfortably square.', 'Rotate through your upper back, follow the moving arm with your eyes, then return slowly.', 'Avoid rolling the pelvis to chase more range or forcing your neck to turn farther.'],
}
export function movementGuide(id) {
  return Object.hasOwn(cues, id) ? cues[id] : undefined
}
export const guidedMovementIds = Object.keys(cues)

// Hand-picked alternatives, not a universal match or a replacement for the exercise's history.
const alternatives = {
  '0025': ['0289', '0577', '0662'], '0289': ['0025', '0662', '0577'], '0662': ['0289', '0577'],
  '0047': ['0314'], '0314': ['0047'], '3593': ['1760', '1197', '8375'],
  '1760': ['1197', '3593'], '8375': ['0743', '1760'], '0652': ['0017', '2330'],
  '1326': ['0017', '1047'], '2330': ['1047', '0017'], '0861': ['1350', '3896', '0499'],
  '0027': ['0293', '1236', '0499'], '0032': ['0811', '0117'], '0085': ['1459'],
  '1459': ['0085'], '0426': ['0405', '1162'], '0405': ['0426', '1162'],
  '0334': ['0178'], '0178': ['0334'], '5656': ['1503'], '0336': ['4295', '2290', '0801'],
  '1060': ['2072'], '0586': ['0599'], '0599': ['0586'], '0463': ['0276'],
  '1241': ['0276'], '0308': ['1030', '0227'], '0416': ['0868', '0031'],
  '0201': ['0194', '0430'], '3018': ['5052', '0594'],
}
export const substituteMovementIds = id => Object.hasOwn(alternatives, id) ? alternatives[id] : []
