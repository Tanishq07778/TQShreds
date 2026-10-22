# ADR 0002 — Page-by-Page Delivery

## Status
Accepted

## Decision
Build and verify the application page-by-page rather than separating all frontend, backend, and testing work into distant phases.

## Stage contract
Design → Implementation → Interaction → Animation → Data integration → Tests → Device verification → Visual review → PASS.

## Why
The product's quality depends heavily on interaction and visual behavior. Delaying runtime/visual validation makes it too easy to accumulate UI defects.
