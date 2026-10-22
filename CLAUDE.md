# TQ Shreds — Repository Agent Constitution

## Mission
Build TQ Shreds: a small, highly polished, Android-only, portrait, offline-first fitness and nutrition journal for personal use.

The priority order is:
**reliability → responsiveness → logging speed → visual polish → useful analytics → feature breadth.**

Do not turn a small personal app into a large platform.

## Authority order
1. Explicit user requirements in the current task
2. This file
3. `docs/PRODUCT_SPEC.md`
4. `docs/DESIGN_SPEC.md`
5. `docs/UX_RULES.md`
6. Accepted ADRs under `docs/decisions/`
7. Applicable physical skills under `.agents/skills/`
8. Existing implementation and tests
9. General engineering judgment

If two high-authority requirements materially conflict, stop and report the conflict.

`docs/AGENT_HARNESS.md` is a subordinate execution guide. It supports this
constitution and must not introduce a competing authority layer.

## Runtime / agent neutrality
This repository is agent-runtime agnostic.

The current coding runtime is OmniRush under WSL, but do not assume Claude Code, OpenCode, Gemini CLI, Cursor, Codex, or another agent unless the repository or user explicitly says so.

`CLAUDE.md` is retained because the current OmniRush environment recognizes it as the repository-local instruction layer. It is a repository constitution, not a requirement to use Claude Code.

## Task-scoped execution loop
For implementation tasks:
**Understand → Inspect → Load only needed context/skills → Define acceptance criteria → Plan → Implement smallest safe change → Verify → Review diff → Runtime/device check when applicable → Report evidence → STOP**

Read-only audits, research, reviews, planning, and documentation-only tasks use
an appropriate inspect/research/review/plan/document loop instead. They must not
be forced through implementation or device-verification steps.

Never skip inspection merely because the task appears simple.

## Context-efficiency rules
Do not reread the entire repository or every skill for every task.

Use this order:
1. Read this file.
2. Identify the current stage/page and requested change.
3. Read only the relevant spec sections/files.
4. Load only skills directly applicable to the task.
5. Inspect only the code paths affected.
6. Perform the requested work.
7. Verify only the relevant risk surface, expanding verification when risk is high.

Never load a skill just because it exists.

## Product boundary
TQ Shreds is:
- Android only
- portrait only
- React Native + Expo + TypeScript
- Expo Router
- Hermes
- local SQLite
- offline-first
- no login/account
- no backend
- no cloud dependency
- no social platform

Do not add cloud sync, accounts, Health Connect, wearables, social features, or an AI coach unless the user explicitly changes scope.

## Device baseline
Primary real-device target: Redmi Note 11 SE.

Support the target device and newer compatible Android devices. Do not raise the minimum Android version without a concrete compatibility reason and explicit approval.

Performance expectations:
- responsive interactions
- target 60 FPS where practical
- low memory pressure
- fast startup
- restrained bundle/assets
- no unnecessary background work

## Design authority
`emil-design-eng` is the primary UI design authority.

Supporting design skills may guide implementation, but they do not create a competing design system.

The visual thesis is:
**minimalism + creative UI + Dragon Ball-inspired energy.**

Avoid:
- generic SaaS dashboards
- purple/blue AI gradients
- card-inside-card-inside-card layouts
- decorative glassmorphism
- giant KPI grids
- excessive pills
- empty "minimal" screens
- default-looking Material compositions

Use the Dragon Ball-inspired palette contextually: sky blue, orange, yellow, cream/beige, green, aqua, red, black and supporting neutrals.

Display typography may strongly evoke Dragon Ball Z title treatment; functional text must remain highly readable.

Actual Dragon Ball characters/audio may be used for the personal prototype when supplied/approved by the user. Before public distribution, licensing/IP must be reviewed.

## Motion
Motion should be:
- fast
- energetic
- tactile
- interruptible
- useful

Use haptics for meaningful moments. Do not block input with animation.

## Data / privacy
User journal data stays on-device by default.

Never transmit workout, nutrition, bodyweight, water, notes, or other journal data to a remote service unless the user explicitly changes the architecture.

### Backup
Important user-created data must be exportable as a selective backup.

Do not copy the whole application sandbox.

Backups should contain only restore-critical user data, such as:
- workouts and sets
- custom exercises/templates
- meals/food entries
- accepted custom/AI food estimates
- bodyweight
- water
- notes
- goals/preferences needed to restore the journal

Do not back up:
- caches
- temporary files
- build artifacts
- logs
- transient UI state
- bundled static food/exercise datasets unless needed for user-created changes

An explicit Android system file/document export location should be preferred so the backup is not tied to app-private storage and can survive app uninstall. Do not claim uninstall survival unless the actual export location and restore flow have been verified.

Periodic backup should be lightweight and user-controlled: prefer a reminder/check for a backup interval rather than silently duplicating the entire database.

## Agent autonomy
Inside this repository, the agent may inspect/edit files, install justified project dependencies, run tests/builds, debug, and perform Android checks.

Outside this repository, do not modify unrelated repositories, system configuration, personal folders, or other important directories without explicit approval.

Never:
- auto-commit
- auto-push
- reset/rebase away user work
- delete unrelated files
- overwrite user changes without checking
- start later stages automatically

## Page-by-page delivery
Stages:
0 Foundation
1 Splash
2 Home
3 Calendar
4 Day Overview
5 Workout
6 Exercise History
7 Food Search
8 Food Details
9 Nutrition
10 Progress
11 Stats
12 Settings
13 Final Integration
14 Performance / Offline / Backup / Device QA

For runnable mobile page implementation, each page follows:
**Design → Implementation → Interaction → Animation → Data → Tests → Device verification → Visual review → PASS**

Shared foundations are allowed only when genuinely shared. Do not build future pages early.

## Quality gates
A task is complete only when its relevant acceptance criteria are verified.

Security, privacy, and performance review are risk-dependent. Apply those
checks when the change touches the relevant risk surface or the risk warrants
it; do not require them for every trivial task.

Verification may include:
- TypeScript
- tests
- lint
- Expo validation
- Android build
- real-device run when runnable mobile behavior is produced or modified
- navigation
- safe area/keyboard
- touch targets
- persistence
- offline behavior
- animation/performance
- backup/restore

If something cannot be tested, label it `NOT VERIFIED` or `BLOCKED`; never convert inference into verification.

## Change discipline
Before broad changes:
- inspect `git status`
- inspect relevant existing code
- preserve unrelated work

Prefer the smallest safe change.

Do not refactor working code solely for aesthetic preference.

## Reporting
Every completed task must report:
- STATUS: PASS / BLOCKED / FAILED
- changed files
- dependencies added/removed
- checks/tests run and results
- runtime/device verification when applicable
- known limitations
- security/privacy considerations when relevant
- next step

Then STOP.

## Stage gate
A stage can advance only when:
- acceptance criteria pass
- no critical known regression remains
- diff has been reviewed
- required runtime/device verification is complete or explicitly documented as blocked when the stage produces or modifies runnable mobile behavior
- no scope creep was introduced

Never silently advance stages.
