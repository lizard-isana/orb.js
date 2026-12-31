# .ai Notes

This directory stores development notes and decisions for `orb.js`.

## Contents

- `decisions/`
  One topic per file for important implementation or API decisions.
- `plans/`
  Ordered implementation plans with scope, verification gates, and release
  criteria.
- `reviews/`
  Measurements, integration findings, limitations and release evidence.

Library design:

- [Everyday use and control · Traceable under consideration](decisions/2026-12-30-traceable-library.md)

Current release-related decisions:

- `decisions/2026-09-27-traceable-release-separation.md`
- `decisions/2026-04-27-full-vsop87a-api.md`
- `decisions/2026-09-22-npm-package-and-release-lines.md`
- `decisions/2026-09-22-separate-educational-materials.md`
- `decisions/2026-09-24-v2-v3-branch-roles.md`
- `decisions/2026-09-25-v3-parallel-maintenance.md`

Current implementation plans:

- [3.2 maintenance and proposed 3.3 roadmap](plans/2026-12-28-v3.3-roadmap.md)
- [3.3 example discovery and composition review](reviews/2026-12-30-v3.3-examples.md)
- [3.2 development and coordinated manual release](plans/2026-09-27-v3.2-documentation-driven-release.md)
  (revised 2026-12-27, integration branch `v3`)
- `plans/2026-09-25-orb-docs-project-architecture.md` (accepted architecture
  for the separate documentation site project)
- `plans/2026-09-25-traceable-experiment-architecture.md` (release-unassigned
  semantic traceability experiment)
- `plans/2026-09-22-v3.1-implementation-plan-revised.md` (completed v3.1 plan)
- `plans/2026-09-22-v3.1-implementation-plan.md` (superseded initial draft)

Current freeze and release tracking:

- [3.2 numerical contracts](decisions/2026-12-27-v3.2-numerical-contracts.md)
- [3.2 feature freeze and cleanup review](reviews/2026-12-27-v3.2-cleanup.md)
- [3.2 implementation, trial results and consumer handoff](reviews/2026-12-27-v3.2-implementation.md)
- [3.2 preview performance and mixed VSOP87A workloads](reviews/2026-12-27-v3.2-performance.md)
- [OrbGraph integration and satellite orbit experiments](reviews/2026-12-27-v3.2-orbgraph.md)
- [HYG 4.2 supplement and constellation migration](reviews/2026-12-27-bsc-redistribution.md#implementation-follow-up--hyg-42)
- [Numerical audit and VSOP87A experiments](reviews/2026-12-27-v3.1.2-numerical-audit.md)
- [3.1.3 corrections carried into v3](reviews/2026-12-27-v3.1.3-corrections.md)
- `known-issues.md` (accepted limitations and open release-validation gaps)
- `reviews/2026-09-24-code-freeze-audit.md` (audit of implementation `112959b`)

## Guidelines

- Keep stable contributor guidance in `AGENT.md`.
- Keep implementation rationale and temporary context in `.ai/`.
- Include commit hashes when a note refers to a concrete change.
- Do not store credentials, tokens, or environment-specific secrets here.
