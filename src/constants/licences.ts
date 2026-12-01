/**
 * Bundled licence and notice content for the offline Licences screen.
 *
 * Everything here is compiled into the app. No file, network or service is
 * read at runtime. The Apache-2.0 text is generated from LICENSE by
 * tools/licensing/sync_licence_texts.py so the two cannot drift.
 */

import { APACHE_2_0_LINES } from './apache-2.0';

export const APACHE_2_0_TEXT = APACHE_2_0_LINES.join('\n');

/** Repository file that holds the canonical, full third-party notices. */
export const NOTICES_FILE_PATH = 'THIRD-PARTY-NOTICES';

/** Repository file that defines the brand carve-out. */
export const BRAND_POLICY_FILE_PATH = 'docs/BRAND_AND_TRADEMARK_POLICY.md';

export const PROJECT_COPYRIGHT =
  'Copyright 2026 the TQ Shreds project author (GitHub: Tanishq07778).';

export const MIT_TEXT = `Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.`;

export const BSD_3_TEXT = `Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this
   list of conditions and the following disclaimer.

2. Redistributions in binary form must reproduce the above copyright notice,
   this list of conditions and the following disclaimer in the documentation
   and/or other materials provided with the distribution.

3. Neither the name of the copyright holder nor the names of its contributors
   may be used to endorse or promote products derived from this software
   without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE
FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER
CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,
OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.`;

/** Verbatim from okhttp3/internal/publicsuffix/NOTICE inside the APK. */
export const PSL_NOTICE = `Note that publicsuffixes.gz is compiled from The Public Suffix List:
https://publicsuffix.org/list/public_suffix_list.dat

It is subject to the terms of the Mozilla Public License, v. 2.0:
https://mozilla.org/MPL/2.0/`;

/** Verbatim LLVM exception text that covers libc++_shared.so. */
export const LLVM_EXCEPTION = `---- LLVM Exceptions to the Apache 2.0 License ----

As an exception, if, as a result of your compiling your source code, portions
of this Software are embedded into an Object form of such source code, you
may redistribute such embedded portions in such Object form without complying
with the conditions of Sections 4(a), 4(b) and 4(d) of the License.

In addition, if you combine or link compiled forms of this Software with
software that is licensed under the GPLv2 ("Combined Software") and if a
court of competent jurisdiction determines that the patent provision (Section
3), the indemnity provision (Section 9) or other Section of the License
conflicts with the conditions of the GPLv2, you may retroactively and
prospectively choose to deem waived or otherwise exclude such Section(s) of
the License, but only in their entirety and only with respect to the Combined
Software.`;

const MIT_COMPONENTS = `MIT License

React, React DOM                         19.3.0
React Native                             0.88.0
Hermes                                   260318099.0.4
Fresco (Android image pipeline)          3.7.0
Yoga annotations                         1.19.0
Infer annotation                         0.18.0
JSI (JavaScript Interface)
  Copyright (c) Meta Platforms, Inc. and affiliates

Bolts Tasks                              1.4.0
  Copyright (c) Facebook, Inc. and its affiliates

Expo, Expo Modules, Expo Router, Expo Constants, Expo File System,
Expo SQLite, Expo Document Picker, Expo Linking, Expo Navigation Bar,
Expo Splash Screen, Expo System UI
  Copyright (c) 2015-present 650 Industries, Inc. (aka Expo)

React Native Reanimated                  4.7.1
React Native Worklets                    0.13.0
React Native Screens                     4.30.0
React Native Gesture Handler
  Copyright (c) Software Mansion

React Native Safe Area Context           5.10.1
  Copyright (c) 2017 th3rdwave

React Native Masked View                 0.3.2
  Copyright (c) React Native Masked View contributors

Kolibri (io.github.expo.kolibri)         0.2.3
  Copyright (c) Expo

Brotli decoder (org.brotli:dec)          0.1.2
  Copyright (c) 2009, 2010, 2013-2016 by the Brotli Authors`;

const APACHE_COMPONENTS = `Apache License 2.0

AndroidX (64 artifacts across 35 groups), Material Components
  Copyright (C) The Android Open Source Project

Kotlin standard library, kotlin-annotations-jvm   2.2.20 / 1.3.72
  Copyright 2010-2022 JetBrains s.r.o. and Kotlin Programming Language
  contributors

JetBrains annotations                    23.0.0
  Copyright 2000-2023 JetBrains s.r.o.

OkHttp, Okio                             4.12.0 / 3.16.0
  Copyright 2019 Square, Inc.

zstd-kmp (Kotlin wrapper)                0.4.0
  Copyright 2024 Square, Inc.

fbjni                                    0.7.0
SoLoader                                 0.12.1
  Copyright (c) Meta Platforms, Inc. and affiliates

jspecify                                 1.0.0
  Copyright 2024 The JSpecify Authors

error_prone_annotations                  2.15.0
  Copyright 2015 The Error Prone Authors

libc++ (libc++_shared.so, Android NDK)
  Copyright (c) The LLVM Project
  Apache-2.0 WITH LLVM-exception (see the libc++ section)`;

const BSD_COMPONENTS = `BSD 3-Clause

Zstandard core (statically linked inside libzstd-kmp.so)
  Copyright (c) Meta Platforms, Inc. and affiliates. All rights reserved.`;

const BUILD_ONLY = `Build-only (not distributed in the app)

node-forge 1.4.0            BSD-3-Clause OR GPL-2.0 (BSD-3-Clause elected)
lightningcss 1.33.0         MPL-2.0
caniuse-lite                CC-BY-4.0
glob, minimatch, minipass, lru-cache, path-scurry, sax
                            BlueOak-1.0.0
argparse 2.0.1              Python-2.0
big-integer, stream-buffers Unlicense
jsc-safe-url 0.2.4          0BSD
TypeScript 6.0.3            Apache-2.0
ESLint, eslint-config-expo, @types/react
                            MIT`;

export const THIRD_PARTY_BODY = `${MIT_COMPONENTS}

${MIT_TEXT}

---

${APACHE_COMPONENTS}

The full Apache License 2.0 text is in the "Application source" section.

---

${BSD_COMPONENTS}

${BSD_3_TEXT}

---

${BUILD_ONLY}

No GPL-only, LGPL or AGPL component is linked into or distributed with the app.`;

const BRAND_BODY = `The Apache-2.0 licence covers the application source code. It does not grant
rights to the TQ Shreds name, the "TRAIN / EAT / TRACK" tagline, the wordmark,
the logo, the launcher icon, the splash artwork or any other brand asset.
Those assets are reserved.

The current artwork was generated from original vector geometry by the
project's own script (tools/brand/generate_brand_assets.py). It is not traced
or derived from any existing logo, character or franchise artwork.

The project does not claim a registered trademark, and nothing here asserts
that the mark is cleared for use. The artwork used by v0.1.0 is retired: its
origin is not documented, no ownership is claimed over it, and it is not
distributed in this version.

This is project policy, not legal advice. The full policy is in
${BRAND_POLICY_FILE_PATH} in the repository.`;

export interface LicenceSection {
  id: string;
  title: string;
  summary: string;
  body: string;
}

export const LICENCE_SECTIONS: readonly LicenceSection[] = [
  {
    id: 'app',
    title: 'APPLICATION SOURCE — APACHE-2.0',
    summary:
      'The TQ Shreds source code is licensed under the Apache License, Version 2.0. Brand assets are not.',
    body: `${PROJECT_COPYRIGHT}

Licensed under the Apache License, Version 2.0 (the "License"); you may not
use the application source except in compliance with the License. You may
obtain a copy of the License at

    http://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software
distributed under the License is distributed on an "AS IS" BASIS, WITHOUT
WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied. See the
License for the specific language governing permissions and limitations under
the License.

The complete, unmodified licence text follows.

${APACHE_2_0_TEXT}`,
  },
  {
    id: 'third-party',
    title: 'THIRD-PARTY COMPONENTS',
    summary:
      'React Native, Expo, AndroidX, Kotlin, OkHttp and others ship in this app under MIT, Apache-2.0 and BSD-3-Clause terms.',
    body: THIRD_PARTY_BODY,
  },
  {
    id: 'psl',
    title: 'PUBLIC SUFFIX LIST — MPL-2.0',
    summary:
      'OkHttp bundles Public Suffix List data, which is subject to the Mozilla Public License 2.0.',
    body: `This app contains the Public Suffix List data file used by OkHttp:

  okhttp3/internal/publicsuffix/publicsuffixes.gz

The notice shipped with that data reads, verbatim:

${PSL_NOTICE}

The list is unmodified data, not linked code. The Mozilla Public License 2.0
text is available at https://mozilla.org/MPL/2.0/.`,
  },
  {
    id: 'llvm',
    title: 'LIBC++ — APACHE-2.0 WITH LLVM EXCEPTION',
    summary:
      'libc++_shared.so from the Android NDK carries the LLVM exception to Apache-2.0.',
    body: `libc++ (libc++_shared.so) is built from the LLVM Project and licensed
under the Apache License, Version 2.0 with the LLVM exception:

${LLVM_EXCEPTION}`,
  },
  {
    id: 'brand',
    title: 'BRAND AND TRADEMARKS',
    summary:
      'The TQ Shreds name, wordmark and logo are reserved and are not covered by the source licence.',
    body: BRAND_BODY,
  },
  {
    id: 'notices-file',
    title: 'FULL NOTICE FILE',
    summary:
      'The repository copy lists every component, copyright line and licence text.',
    body: `The canonical third-party notice file is ${NOTICES_FILE_PATH} at the root
of the repository:

  https://github.com/Tanishq07778/TQShreds/blob/main/${NOTICES_FILE_PATH}

The full Apache-2.0 text is the LICENSE file at the repository root. Both
files are readable offline; this screen carries the same content so no
network connection is needed.

The document does not list this device's data, and nothing on this screen is
uploaded anywhere.`,
  },
];
