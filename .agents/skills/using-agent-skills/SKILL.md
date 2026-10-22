---
name: using-agent-skills
description: Discovers and invokes the locally installed agent skills that apply to the current task.
---

# Using Agent Skills

## Overview

Skills are procedural workflows organized by development phase. This skill
routes work to the smallest useful set of **local** skills.

The installed local set is defined by `.agents/skills/README.md` and verified
by the physical presence of `.agents/skills/<skill-name>/SKILL.md`. A name in
an external catalog, imported document, or example is not an installed skill
and must not be loaded, claimed as available, or added to the registry.

## Skill discovery

When a task arrives, identify the phase and choose only from the local
registry:

```text
Task arrives
    │
    ├── Requirements unclear? ─────────────→ clarify with the user
    ├── New project/feature/change? ────────→ spec-driven-development
    ├── Have a spec, need tasks? ──────────→ planning-and-task-breakdown
    ├── Need better context? ──────────────→ context-engineering
    ├── Implementing a change? ────────────→ incremental-implementation
    │   ├── UI/design work? ──────────────→ emil-design-eng or another local UI skill
    │   ├── API/interface work? ──────────→ api-and-interface-design
    │   ├── Need official documentation? ──→ source-driven-development
    │   └── Stakes high or unfamiliar? ────→ doubt-driven-development
    ├── Writing/running tests? ────────────→ test-driven-development
    ├── Something broke? ──────────────────→ debugging-and-error-recovery
    ├── Reviewing code? ───────────────────→ code-review-and-quality
    │   └── Too complex? ──────────────────→ code-simplification
    ├── Security/privacy concerns? ────────→ security-and-hardening
    ├── Writing docs/ADRs? ─────────────────→ documentation-and-adrs
    └── Committing or branching? ──────────→ git-workflow-and-versioning
```

Use `animate` or `animate-expo` only for motion work, and use `break-ui`,
`design-taste-frontend`, `impeccable`, or `mobile-native` only when their
specific scope applies. If no local skill covers a phase, follow
`CLAUDE.md`, the relevant repository specifications, and the task's
acceptance criteria directly. Do not substitute an external or example skill.

## Core operating behaviors

These behaviors apply across all tasks.

### 1. Surface assumptions

Before implementing anything non-trivial, state assumptions about:

1. requirements;
2. architecture; and
3. scope.

Do not silently fill in ambiguous requirements. Surface uncertainty before
rework becomes expensive.

### 2. Manage confusion actively

When requirements, specifications, or existing code conflict:

1. stop rather than guess;
2. name the specific conflict;
3. present the tradeoff or ask the clarifying question; and
4. wait for resolution when the conflict is material.

### 3. Push back when warranted

Point out concrete technical problems, explain the downside, and propose an
alternative. Accept the user's informed decision when they override it.

### 4. Enforce simplicity

Before finishing an implementation, ask whether fewer lines, fewer
abstractions, or a more obvious approach would preserve the required behavior.

### 5. Maintain scope discipline

Touch only what the task requires. Do not remove unexplained comments, refactor
adjacent systems, delete apparently unused code, or add speculative features.

### 6. Verify, don't assume

Verify the task's acceptance criteria with the relevant checks. Runtime or
device verification is required only when the task produces or changes runnable
behavior that needs it. Read-only, planning, review, documentation-only, and
harness tasks should use proportionate evidence instead.

## Failure modes to avoid

1. Making assumptions without checking
2. Ignoring a material inconsistency
3. Failing to present a non-obvious tradeoff
4. Overcomplicating code or APIs
5. Modifying unrelated code or comments
6. Removing things that are not understood
7. Building without adequate acceptance criteria
8. Skipping relevant verification because the result looks right
9. Treating an external catalog entry as a local skill

## Skill rules

1. Check `.agents/skills/README.md` and the physical `SKILL.md` before loading
   a skill.
2. Skills are workflows, not a checklist. Follow the loaded skill's relevant
   steps, including verification, without invoking unrelated skills.
3. Multiple local skills may apply; choose the smallest useful combination.
4. When no local skill applies, do not invent one or claim that one is
   installed. Follow the repository instructions directly.

## Typical implementation sequence

For a complete implementation task, a possible local sequence is:

```text
spec-driven-development
→ planning-and-task-breakdown
→ context-engineering
→ source-driven-development (when official documentation is needed)
→ incremental-implementation
→ test-driven-development
→ code-review-and-quality
→ code-simplification (when complexity remains)
→ documentation-and-adrs (when a decision or shipped behavior needs recording)
```

Add `debugging-and-error-recovery`, `security-and-hardening`, a relevant UI or
motion skill, or `git-workflow-and-versioning` only when the task calls for it.
This sequence is not a requirement for audits, research, reviews, planning, or
documentation-only work.

## Quick reference

| Phase | Local skill | Use it for |
|---|---|---|
| Define | `spec-driven-development` | Requirements and acceptance criteria |
| Plan | `planning-and-task-breakdown` | Small, verifiable tasks |
| Context | `context-engineering` | Loading the right context at the right time |
| Build | `incremental-implementation` | Thin, verifiable implementation slices |
| Build | `api-and-interface-design` | Stable interfaces and contracts |
| Build | `source-driven-development` | Official-documentation verification |
| Build | `doubt-driven-development` | Adversarial review of non-trivial decisions |
| Verify | `test-driven-development` | Meaningful tests and behavior boundaries |
| Debug | `debugging-and-error-recovery` | Reproduce, localize, fix, and guard |
| Review | `code-review-and-quality` | Correctness and quality review |
| Review | `code-simplification` | Reduce unnecessary complexity |
| Security | `security-and-hardening` | Security, privacy, and input-risk work |
| Design | `emil-design-eng` | Primary UI design guidance |
| Design | `design-taste-frontend` | Taste and visual-system work within scope |
| Design | `impeccable` | UI audit and polish within scope |
| Design | `break-ui` | Worst-case UI stress testing |
| Design | `mobile-native` | Mobile web/native-feel concerns within scope |
| Motion | `animate` | Web motion implementation |
| Motion | `animate-expo` | React Native/Expo motion implementation |
| Docs | `documentation-and-adrs` | Decisions and repository documentation |
| Git | `git-workflow-and-versioning` | Branch, commit, and versioning workflow |
| Meta | `using-agent-skills` | Route work to local skills |
