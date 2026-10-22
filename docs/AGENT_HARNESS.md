# TQ Shreds — Agent Harness Execution Guide

## Governing authority

`CLAUDE.md` is the repository constitution and defines the authority hierarchy.
This document is a supporting execution guide governed by `CLAUDE.md`; it is
not a competing authority layer. If this guide conflicts with `CLAUDE.md`,
`CLAUDE.md` wins.

In this guide, **explicit product requirement** means either:

1. a requirement in the current user request, which has highest priority; or
2. a repository specification explicitly accepted under the authority rules in
   `CLAUDE.md`.

Inferences, preferences, examples, and unaccepted proposals are not explicit
product requirements.

## Mission

Build a small, highly polished Android fitness/nutrition journal with strong
local persistence and excellent interaction quality. Keep the scope narrow and
the implementation reliable.

## Task-scoped execution

Every task starts with the smallest useful amount of understanding and
inspection. Do not load every skill or reread the whole repository.

For **implementation tasks**, use this loop:

```text
Understand request → Inspect relevant files → Load only needed context/skills
→ Define acceptance criteria → Plan smallest safe change → Implement
→ Run relevant checks → Review diff → Runtime/device check when applicable
→ Report evidence → Stop
```

This loop is not mandatory for read-only audits, research, reviews, planning,
or documentation-only tasks. Those tasks should use an appropriate
inspect/research/review/plan/document loop and must not be forced through
implementation or device-verification steps.

Load a local skill only when it directly applies. The complete installed set is
the physical `SKILL.md` set registered in `.agents/skills/README.md`. A skill
name found in external documentation, an imported catalog, or an example is
reference material only; it is not locally available unless its own
`.agents/skills/<name>/SKILL.md` exists.

### Relevant local skill groups

- Foundation: `context-engineering`, `incremental-implementation`,
  `planning-and-task-breakdown`, `spec-driven-development`,
  `using-agent-skills`
- Design/UI: `break-ui`, `design-taste-frontend`, `emil-design-eng`,
  `impeccable`, `mobile-native`
- Motion: `animate`, `animate-expo`
- Engineering: `api-and-interface-design`, `debugging-and-error-recovery`,
  `source-driven-development`
- Quality/security: `code-review-and-quality`, `code-simplification`,
  `doubt-driven-development`, `security-and-hardening`,
  `test-driven-development`
- Documentation/Git: `documentation-and-adrs`,
  `git-workflow-and-versioning`

## Review and verification scope

Verify the acceptance criteria that apply to the task. Security, privacy, and
performance review are risk-dependent: perform them when the change touches
those concerns or the risk warrants it, but do not impose them on every trivial
documentation or harness edit.

Device verification applies only to work that produces or modifies runnable
mobile application behavior. It is not required for read-only work,
documentation-only work, harness cleanup, or other changes with no runnable
mobile behavior. When a required check cannot be run, report `NOT VERIFIED` or
`BLOCKED`; never convert an inference into a verification claim.

## Authority-sensitive design guidance

For runnable screen or page implementation:

1. establish the intended composition;
2. define hierarchy and interaction states;
3. identify reusable primitives only where reuse is real;
4. implement the smallest working version;
5. add motion when it improves interaction;
6. validate visually on the target device when applicable; and
7. refine based on actual behavior.

`emil-design-eng` is the primary UI design authority within the lower-level
design guidance permitted by `CLAUDE.md`. Do not use it or another skill to
override the user request, `CLAUDE.md`, accepted specifications, or accepted
ADRs.

Reject UI that looks like a generic generated dashboard. Ask:

- Does this look like TQ Shreds?
- Does it feel Dragon Ball-inspired without becoming chaotic?
- Is every element earning its space?
- Is typography doing real work?
- Are colors purposeful?
- Does motion improve interaction?

## Evidence standard

Use these labels when useful:

- **VERIFIED** — directly tested
- **NOT VERIFIED** — could not test
- **INFERRED** — reasoned from implementation or specification
- **BLOCKED** — cannot proceed without missing dependency or input

Never turn an inference into a verification claim.

## Stop conditions

Stop and ask the user when:

- requirements conflict materially;
- a change requires leaving the repository;
- destructive data migration is ambiguous;
- a new external service is required;
- a copyrighted/licensed asset source is uncertain for public distribution; or
- the requested behavior cannot be safely implemented with available information.

Otherwise, solve locally, verify the relevant risk surface, report evidence,
and stop.
