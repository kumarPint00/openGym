# Exercise guidance and progress verification

## Product scope
- The existing full catalogue remains searchable. The 100-movement Common collection retains its IDs, history and media settings.
- 59 curated movements have original setup/execution/common-mistake cues (20 added). The rest keep the exact catalogue instructions. The extra alternatives are 56 directional, exercise-specific options from 31 starting movements; an active equipment profile filters availability. Links open details, never replace exercises or move history.
- Exercise details link to the same exercise on Stats. The Strength/Performance, Volume and Personal records views use the existing exercise and date-range pickers.
- Volume uses completed load × reps as represented by the workout engine and respects the warm-up volume preference. Assisted-machine load is not shown as weight lifted. PR milestones start at the first recorded result, then show strict improvements with their dates; narrowing the date range does not reset the baseline. This does not replace the app's all-time rep record table. Counted-log exclusions and exercise-specific units are inherited from Stats.

## Media and regression evidence
- Run `node scripts/qa/vital-exercise-media.mjs`. It checks catalogue source IDs, names, equipment, instruction presence, generated file names, alternate-figure field mapping, the associated file headers and known substitute IDs. Pass: 100 canonical / 67 alternate figure mappings, 167 distinct MP4 clips and 167 WebP stills. First video frames also decoded locally with FFmpeg.
- Sample frames at 1 second visually checked against the expected movement: flat bench press, incline bench press, push-up, squat, assisted pull-up, trap bar deadlift, inverted row, dumbbell Bulgarian split squat and standing military press. This is a named visual sample; the 167-count verification is identity/file/decoding, not an independent human form review of every animation. Existing licensed artwork is reused unchanged.
- Targeted Vitest: 36 passed across seven files (movement registry, synthetic trend series, four Stats suites and exercise duplication). Frontend typecheck passed. Synthetic browser workflow is available in `scripts/qa/vital-exercise-progress.cjs`; requires a local hosted-mode VITAL process, Playwright and a browser executable. No real user history or cloud account required.

- Integrated hosted build: the exercise-details-to-progress flow passed in Chromium on a Pixel 7 viewport and at 1440px, including dated volume and all-time-baseline PRs.
