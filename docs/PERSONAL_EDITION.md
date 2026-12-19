# Personal Edition — proposed product direction

This fork starts from upstream openGym. Development takes place on `personal-edition`; `main` remains an upstream-compatible baseline. This document proposes a direction, not a claim that features are implemented.

## Product goals

- A private, offline-first fitness and wellness companion with a distinctive, original interface.
- Preserve existing workout logging, catalogue, progression, exports, authentication, and synchronization.
- No mandatory paid services. Local AI is optional; all core tracking works without it.
- Mobile-first Android experience, responsive desktop experience, and accessible controls.
- User-owned data, explicit integration consent, and no personal health information in repository commits or fixtures.

## Proposed milestones

1. Baseline: reproduce an upstream build, run frontend/API/MCP tests, document results, review update and release workflows, confirm permitted media use.
2. Personal design system: original visual identity; configurable dashboard, fast logging, navigation, dark/light themes, accessibility.
3. Personal tracking: flexible activity goals, walking and cardio history, body measurements, sleep/habit check-ins; distinguish manual and imported data.
4. Local AI: compatible-provider adapter to a shared Model Manager; bounded correction, structured outputs, deterministic calculations, approval before plan changes, no clinical claims.
5. Integrations: Health Connect consent, scoped MCP tools, signed webhook integration with a separately deployed personal-development app.
6. Reliability: backup/restore tests, offline merge regression tests, performance checks, private deployment and signed Android builds using distinct application identity and update channel.

## Acceptance gates

- Each milestone has automated regression tests and documented verification.
- No upstream functionality is removed without a documented decision.
- Preserve AGPL licensing and attribution. Exercise media is separately licensed; do not extract it into independent products or use it as AI input. Review NOTICE.md before media changes or distribution.
- Use synthetic fixtures only. Do not commit credentials, personal records, photos, or private endpoints.
- No public deployment, new paid service or commercial distribution without explicit approval.
- Keep upstream releases mergeable; isolate extensions rather than rewriting the project wholesale.
