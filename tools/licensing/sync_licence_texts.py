#!/usr/bin/env python3
"""Sync bundled licence text from the repository's canonical files.

The app must show the exact Apache-2.0 text that ships in LICENSE, offline.
Rather than duplicating the prose by hand, this script reads LICENSE and
regenerates src/constants/apache-2.0.ts as one string literal per line.

Usage (from the repository root):

    python3 tools/licensing/sync_licence_texts.py

The generated file is committed; the app never reads the licence from disk or
the network at runtime.
"""

from __future__ import annotations

import json
import os

HEADER = """/**
 * GENERATED FILE - do not edit by hand.
 *
 * Source: LICENSE (Apache License, Version 2.0) at the repository root.
 * Regenerate with: python3 tools/licensing/sync_licence_texts.py
 *
 * Stored as one literal per line so the bundled text stays byte-identical to
 * LICENSE while remaining readable in review diffs.
 */

export const APACHE_2_0_LINES: readonly string[] = [
"""


def main() -> None:
    root = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
    with open(os.path.join(root, "LICENSE"), "r", encoding="utf-8") as handle:
        text = handle.read()

    lines = text.split("\n")
    if lines and lines[-1] == "":
        lines.pop()

    body = "".join(f"  {json.dumps(line, ensure_ascii=False)},\n" for line in lines)
    out = HEADER + body + "];\n"

    target = os.path.join(root, "src", "constants", "apache-2.0.ts")
    with open(target, "w", encoding="utf-8", newline="\n") as handle:
        handle.write(out)
    print(f"wrote {target} ({len(lines)} lines)")


if __name__ == "__main__":
    main()
