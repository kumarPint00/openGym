# VITAL: Build my plan

## User flow

- Today on an empty profile, or Plan → Build my plan. The five existing presets
  remain under Explore programmes.
- Select a goal, experience, equipment, 1–4 actual training days and a
  20/30/45/60-minute budget. Optional movement exclusions remove whole categories
  from both original suggestions and preview alternatives.
- Preview four weeks and see why the split was picked. Before saving, name the
  programme, choose offered exercise alternatives and edit the set counts.
- Saving adds routines and a programme only. Start is a separate, existing
  confirmed action. It uses calendar weeks and restores the prior recurring
  schedule when the programme ends. Existing scheduled date overrides stay put.
- For deeper edits, the saved programme uses the existing routine and programme
  editors. The plan can be included in the existing training backup.

## Boundaries

The planner is deterministic, not a cloud model. The questionnaire answers are
component state, not sent to a planner server or stored as additional profile
data. The saved plan itself follows the existing storage and backup settings.
Time is an estimate that budgets warm-up, transitions, work and between-set
rest; it is not a guarantee. Repetitions on alternating or unilateral exercises
should follow their catalogue instructions. Week 1 starts in the calendar week
you activate the programme. Bodyweight upper-back work does not replace the
loading options of a real row or pulldown.

This is general training, not rehab or a medical assessment. This release does
not continuously regenerate the plan from recovery, sleep, soreness or missed
sessions. Missed-day actions and logged-set progression still use the app's
existing workflows.

## Verification

The VITAL profile test exercises 288 goal × experience × equipment × duration ×
session-count profiles, invalid input, time budgets, exclusions, editable
prescriptions and save/start/end invariants. The browser acceptance script
in `scripts/qa/vital-profile-planner-browser.cjs` checks the production bundle
with disposable guest data at 390 px and 1280 px. Serve the built frontend
over HTTPS or loopback; set `VITAL_QA_URL`, `CHROME_BIN` and optionally
`PLAYWRIGHT_MODULE` (an installed Playwright module). It expects the normal
local guest entry, not the seeded demo. Loopback uses an explicit test worker
registration because the app registers automatically on HTTPS only.
