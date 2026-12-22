# VITAL 20074 catalogue acceptance

This is an incremental quality release for requirement #13. Canonical catalogue text, IDs, source media, stored history and the license notice are unchanged. No new licensed asset acquisition, external analysis, republishing or AI vision review was performed.

## Full local decode and package identity

- 5,632 canonical exercises and 948 alternate-figure references, 6,554 distinct referenced media IDs.
- 13,108/13,108 original media headers and exact packaged-file SHA-256 matches, zero mismatches.
- In a second complete run (FFmpeg 8.1 libraries, single decoder thread, strict error recognition), fully decoded **all 6,554 clips and 6,554 still images**, **101,519 frames total** (94,965 clip frames and 6,554 stills). Every available declared frame count matched, zero decode failures. Frames remained within 180 × 180 source bound; no near-flat or repeated-identical multi-frame media by the deterministic 32 × 32 luma check. These are technical quality checks, not semantic exercise/form correctness.
- 37 original clip files have only a single frame: 35 canonical exercises and two alternate figures corresponding to those exercises. Thus 5,597 canonical records have motion clips; the remainder have still references. Many are held poses, but a few dynamic movements also have only a single-frame source representation. No replacement animation was fabricated. The player now shows the ordinary still and honest “Still only” label, disables faux play/pause, and leaves written instructions, uploaded personal media, movement tracking, and optional unaudited higher-quality sources unchanged. Exact bundled source ID is used, including alternate figures.
- Full report: [VITAL_CATALOGUE_FULL_DECODE_20074.json](VITAL_CATALOGUE_FULL_DECODE_20074.json). Reproducible per-file TSV includes relative path, decoded dimensions, frame count, luma extrema, maximum frame difference and error status. SHA-256 of actual 13,108-row TSV: `6154c789cd2d970d29d21f386fea979619c67c078cbb5de4705bf216f8b0fe3e` (raw file retained locally). No frames are written or transmitted. The decoder checks input frame counts where declared, validates dimensions, and emits a nonzero exit for decode errors; the wrapper also gates any near-flat/frozen/unexpected-single-frame source and checks the exact static manifest.
- Synthetic decoder fixture: 4-frame black clip → near-flat; 4-frame generated moving test pattern → ok; one-frame test pattern → single-frame; invalid MP4 → decode-error; exit 1. No licensed images viewed by the model.

## Classification review

**5,632/5,632 movement families classified; 5,626/5,632 mechanics resolved** (up from 5,624). The two ankle source records previously unknown (1396, 9509) now receive isolation because both competing documented interpretations are single-joint ankle exercises. Their source name/target versus instruction direction conflict is explicitly retained in the app and review evidence. No target or substitute is inferred by resolving mechanics.

The six remaining mechanics labels are intentionally unresolved, not guessed. Exact original metadata hashes, names and evidence retained in [review queue](VITAL_CATALOGUE_REVIEW_QUEUE.json).

Authorized semantic reviewer workflow inside openGym:
1. Library → Show all equipment → Advanced exercise filters → Mechanics → Not classified. Search each of the six entries (IDs and names in review queue). Open exercise detail; compare exact written instructions with the licensed demonstration in the app itself. For 1396 and 9509, check which ankle direction the figure actually demonstrates; conflicting targeting remains source-level uncertainty even though isolation is established.
2. For unknown records, expand Movement classification → Evidence. Correct only the private override after establishing the joint motions from the demonstration; restore the catalogue classification if unsure. Overrides are not canonical catalogue changes and cannot modify workout history or automatic exercise substitution.
3. Record the exercise ID, exact observed movement, clip/still and figure IDs, reviewer, date and whether the classification remains unresolved. A canonical correction requires verified source evidence and reviewer responsibility. For a one-frame dynamic exercise such as ring skin the cat (10663) or lying floor negative half dragon flag (9319), written instructions remain available, but a moving demonstration is missing at the source. A licensed replacement would require rights confirmation.
4. Full semantic form and source name matching across all clips is a human review task: the original notice explicitly forbids passing the animation assets to an AI system. This full deterministic audit does not impersonate a human reviewer. It does not validate that the named exercise is depicted correctly, or that every exercise is safe for a particular person.

## Verification

Focused catalogue and equipment tests 10/10; media, motion, animation and catalogue regression batch 50/50. Production build succeeded. Real Chromium catalogue entry-point acceptance at 390 and 1440 px: static-reference still loaded and decoded, no play button/video; ordinary bench press video loaded and played, isolation filter + contested ankle source evidence visible. All external browser requests blocked; no snapshots or video content sent to AI.

Run from repo root with local FFmpeg development libraries and C compiler:
```sh
node scripts/qa/vital-catalogue-media-integrity.mjs /path/to/package/exercise-media
node scripts/qa/vital-catalogue-full-decode.mjs /path/to/package/exercise-media --report=/tmp/catalogue-qa.tsv
cd frontend
npm exec -- vitest run src/components/Media.test.jsx src/components/Media.tap-play.test.jsx src/components/Media.motion.test.jsx src/components/Animations.test.jsx src/lib/vital-catalogue-audit.test.js src/lib/vital-catalogue-filters.test.js src/lib/vital-catalogue-sync.test.js src/lib/vital-equipment-review.test.js --maxWorkers=1
```
