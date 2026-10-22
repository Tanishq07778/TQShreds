# ADR 0001 — Local-First Android Architecture

## Status
Accepted

## Decision
TQ Shreds uses React Native + Expo + TypeScript with Expo Router and local SQLite. It has no backend, account system, or required network dependency.

## Why
The app is a personal journal whose primary value is fast logging and reliable history. A backend would add operational complexity without being necessary for the core product.

## Consequences
Positive:
- works offline
- simple deployment
- private-by-default data storage
- low infrastructure overhead
- fast local interactions

Tradeoffs:
- backup/restore must be designed carefully
- cross-device sync is out of scope
- AI must be local or explicitly optional
