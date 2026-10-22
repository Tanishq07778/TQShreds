# TQ Shreds — Development Workflow

## Before changing code
1. Read the relevant product/design requirements.
2. Inspect the existing implementation.
3. Load only the skills relevant to the task.
4. Identify the smallest safe change.
5. Check for existing patterns before creating new ones.

## During implementation
- Prefer simple local solutions.
- Avoid speculative abstractions.
- Avoid introducing libraries for tiny problems.
- Keep data ownership local.
- Keep animation interruptible and fast.
- Preserve existing behavior unless the requested change requires it.
- Do not rewrite working code merely for style preference.

## After implementation
Run the smallest useful verification set, expanding when risk is high:
- TypeScript check
- lint/test suite
- focused tests
- Android build when appropriate
- runtime/device test
- visual review
- persistence/offline verification

## Page gate
A page is PASS only when:
- its UI is implemented
- its core interaction works
- its data integration works
- key states work
- animations are acceptable
- tests/checks pass
- runtime behavior is verified or limitations are explicitly documented

## Performance gate
On the Redmi Note 11 SE target class:
- avoid unnecessary rerenders
- avoid large images/assets when possible
- avoid long JS-thread animations
- avoid unbounded lists
- virtualize lists where appropriate
- keep startup work minimal
- lazy-load noncritical features where useful
- keep SQLite queries indexed and focused

## Git safety
- Never discard user changes.
- Inspect `git status` before modifying broad areas.
- Keep changes scoped.
- Review the diff before declaring completion.
- Do not automatically commit or push.
