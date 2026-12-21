# VITAL parity with Lyfta: local-first release candidate

This change uses existing openGym features and original starter templates. It does not copy Lyfta content, coach profiles, exercise media or data.

| Area | Implemented or retained | Still open |
| --- | --- | --- |
| Discovery | Plan → Explore programmes. Filter by goal, experience and equipment; display length and training days. Save routines separately from starting a programme; start uses the existing scheduler. | Larger original catalogue. No public coach marketplace or review system on the static host. |
| In-gym logging | Existing timers, set types and Workout settings → Last time means (same routine or any workout) stay intact. | Physical Wear OS, Apple Watch and Health Connect validation with the VITAL package identity. |
| Backup and migration | Settings → Data & backup: combined training + wellness export/restore on a local profile. Keeps newer destination wellness dates and merges training history; backup plan/settings take priority. Existing JSON/ZIP and CSV paths are retained. Lyfta-style Title/Date CSV now distinguishes workout duration from set time and preserves separate timestamped sessions, warm-up sets and supersets. | Combined JSON excludes photo/video files; the existing training ZIP still includes them. No automatic full cross-device sync. Verify other Lyfta export schemas with an anonymized sample. Unitless CSV weights use the VITAL profile's selected unit. |
| Wellness | Existing food, water, supplements, sleep, mood and energy stay local unless the user explicitly downloads a backup. | The existing opt-in cloud action backs up selected check-in fields only. No new cloud storage, automatic upload or authentication flow. |
| Analytics | Existing charts, lifting trends, volume and records are preserved. | A product-level comparison of premium equivalents and native validation remain separate. |

Combined backups are unencrypted private files; do not upload them to public locations. No production data migration is required for this release candidate.

## Verify

- In `frontend`: `npm run typecheck` and `VITE_VITAL_HOSTED=1 npm run build`.
- Run Vitest for the changed modules and their existing regressions.
- Run `scripts/qa/vital-local-recovery.cjs` with Playwright on `NODE_PATH` against the hosted-mode build (default port 4380). It uses synthetic workouts and wellness data only.
- Android physical-device and signed-in cloud behaviour are not covered by the hosted browser test.
