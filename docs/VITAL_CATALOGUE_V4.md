# VITAL 20073 catalogue quality and coverage

## Scope and acceptance
The prior release had 187 canonical movements with no movement classification and 636 unresolved mechanics labels. This revision reviews all 636 exact IDs using the bundled exercise names, source descriptions, instructions, target and activity categories (including source-description/instructions review for ambiguous movements). The review table is `frontend/src/lib/vital-catalogue-reviewed-20073.json`. Each row includes its exact source name, a paraphrased rationale and SHA-256 of the original catalogue record, checked during the audit. Original exercise IDs, names, training history, exercise media and source JSON are unchanged. No cloud AI, external data, additional media or subscription is used.

- **5,632/5,632 canonical movements classified** (+187).
- **5,624/5,632 mechanics classifications resolved** (+628). Five multi-phase prescribed sequences receive an explicit mixed-sequence label, not a forced compound/isolation claim. Mixes of different exercises are never used as automatic name-derived equipment swaps.
- **Eight** records remain genuinely unresolved; see `VITAL_CATALOGUE_REVIEW_QUEUE.json` for the full explicit queue. They include a mismatching description/instructions for stalder press, conflicting toe-raise terminology and plantarflexion cues, a glute-ham raise lacking joint execution detail, and pulls whose source does not establish elbow movement.
- Source-derived movement/mechanics labels are searchable; personal overrides, clear/reset and sync are preserved. The mechanics filter and override now offer Mixed sequence. Unknown mechanics remains explicit instead of being treated as an exercise error. Individual movement names and categories are not medical/biomechanical validation.

This review also corrects ambiguous apparatus names: e.g. inverse leg curl on a pull-up machine is knee flexion, sled calf press on leg press machine is calves, and sled arm curls/extensions are elbow isolation. Footwork/reaction, form-check and skill drills are not automatically compound/isolation resistance sets. Custom exercises are still not automatically categorized from an arbitrary name. Personal annotations are unchanged and do not influence automatic substitutions.

## Reproducible media integrity
The original repository's Gym visual notice restricts reuse outside openGym and forbids feeding the assets to AI. Do not extract or analyze their images with AI, republish them, obtain new assets or introduce a new license. Existing license notice and hash blocklist remain intact; any independent/public/commercial distribution needs separate rights confirmation.

New deterministic audit checks all source IDs, names, category, equipment, instructions, canonical clip/still paths and alternate-figure links against original source. It validates media headers and SHA-256 for the packaged bytes at their exact corresponding paths (not merely presence in a hash set). Optional FFmpeg first-frame decode validates the requested evenly distributed sample or all files locally. No decoded images are uploaded or passed to an AI tool.

Actual verification against the unchanged 20072 signed-build staging assets (20073 uses the same originals): 5,632 canonical records, 948 alternate figure references, 6,554 distinct referenced media IDs, 13,108 exact file headers and hashes; **13,108/13,108 package files byte-identical**, 13,108 unique hashes, **256/256 first-frame decodes** (128 evenly spaced pairs), zero errors. Complete original hash blocklist matches. These checks detect mismatched file identity, missing assets and sample decoding failures; they do not prove every animation depicts the named exercise or its form is correct. Semantic visual review requires a human authorized to inspect the licensed catalogue within the original application.

Commands (from repo root):
```sh
node scripts/qa/vital-catalogue-media-integrity.mjs /path/to/package/exercise-media --decode=128
# Optional deeper local decode; specify --decode=all
node scripts/catalogue/media-hashes.mjs --check
cd frontend
VITAL_WRITE_CATALOGUE_AUDIT=1 npm exec -- vitest run src/lib/vital-catalogue-audit.test.js src/lib/vital-catalogue-filters.test.js src/lib/vital-catalogue-sync.test.js src/lib/vital-equipment-review.test.js --maxWorkers=1
```

Focused catalogue, source hash, filter/override/sync and equipment-review tests: 10/10. Typecheck and hosted production bundle passed. The app's complete Android and final integrated regression is performed by release integration; no physical-device or external service acceptance is claimed here.

Production-path Chromium at 390px and 1440px passed mixed/unclassified filter isolation, exact movement/muscle filters, private override persistence through reload, preview/apply/undo of equipment adaptations, per-routine cancel/replace, no weight carry, and specialist programme preview/save/reload with unchanged calendar. All non-local requests were blocked. Existing 100 curated-movement audit also passed (67 alternate figure mappings, 167 mapped clips and stills, 56 directed substitutions); full hosted-build media reference audit reports 13,108 headers, zero errors.
