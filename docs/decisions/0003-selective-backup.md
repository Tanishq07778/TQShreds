# ADR 0003 — Selective Local Backup

## Status
Accepted

## Decision
Back up important user-created journal data only. Do not back up the entire application sandbox.

## Important data
- workouts and sets
- custom exercises/templates
- meals and food entries
- accepted custom/AI food estimates
- bodyweight
- water
- notes
- goals and relevant preferences

## Excluded
- cache
- temporary files
- logs
- build output
- transient UI state
- bundled static databases that ship with the app

## Uninstall requirement
The product should provide a user-controlled export/save flow that places backup files outside the app's volatile sandbox so the backup can survive app uninstall, subject to Android storage permissions and platform behavior.
