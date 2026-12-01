# TQ Shreds — Project Instructions

This repository is agent-runtime agnostic. This file is the OpenCode entry point.

## Mandatory reading (in order)

1. `CLAUDE.md` — governing repository constitution and authority order.
2. `docs/PROJECT_CONTEXT.md` — persistent project knowledge base: architecture, database, routes, stage status, environment, and risks.
3. `docs/AGENT_HARNESS.md` — subordinate execution guide.

Read `CLAUDE.md` and `docs/PROJECT_CONTEXT.md` before any implementation, planning, or documentation task. `CLAUDE.md` remains the governing instruction file; if any guidance conflicts, `CLAUDE.md` wins.

## Specs (read as needed)

- `docs/PRODUCT_SPEC.md`
- `docs/DESIGN_SPEC.md`
- `docs/UX_RULES.md`
- `docs/decisions/` — accepted ADRs

## Hard rules

- Follow the stage development contract in `CLAUDE.md`. Never start a stage automatically.
- Do not modify dependencies or `package-lock.json` without approval.
- Do not use `@ts-ignore` or broad `any` types.
- Do not commit unless explicitly instructed.
- Use WSL for node/npm/tsc/test/lint (see `docs/PROJECT_CONTEXT.md` §9).
