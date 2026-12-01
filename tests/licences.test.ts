import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';

import {
  APACHE_2_0_TEXT,
  BSD_3_TEXT,
  BRAND_POLICY_FILE_PATH,
  LICENCE_SECTIONS,
  LLVM_EXCEPTION,
  MIT_TEXT,
  NOTICES_FILE_PATH,
  PROJECT_COPYRIGHT,
  PSL_NOTICE,
  THIRD_PARTY_BODY,
} from '../src/constants/licences';
import { APP_LICENSE_LABEL } from '../src/constants/app';

const repoFile = (name: string) =>
  readFileSync(join(__dirname, '..', '..', name), 'utf8');

const section = (id: string) => {
  const found = LICENCE_SECTIONS.find((entry) => entry.id === id);
  assert.ok(found, `missing licence section: ${id}`);
  return found;
};

describe('bundled licence text', () => {
  it('reproduces LICENSE byte for byte, apart from the final newline', () => {
    const licence = repoFile('LICENSE');
    assert.equal(licence, `${APACHE_2_0_TEXT}\n`);
  });

  it('keeps the whole Apache-2.0 document, not an excerpt', () => {
    assert.equal(APACHE_2_0_TEXT.split('\n').length, 201);
    assert.match(APACHE_2_0_TEXT, /^\s+Apache License\n\s+Version 2\.0, January 2004/);
    assert.match(APACHE_2_0_TEXT, /TERMS AND CONDITIONS FOR USE, REPRODUCTION, AND DISTRIBUTION/);
    assert.match(APACHE_2_0_TEXT, /APPENDIX: How to apply the Apache License to your work/);
    assert.match(APACHE_2_0_TEXT, /limitations under the License\.$/);
    assert.equal(APACHE_2_0_TEXT.includes('\uFFFD'), false);
  });

  it('ships the third-party notice texts it promises', () => {
    assert.match(MIT_TEXT, /Permission is hereby granted, free of charge/);
    assert.match(MIT_TEXT, /THE SOFTWARE IS PROVIDED "AS IS"/);
    assert.match(BSD_3_TEXT, /Redistributions of source code must retain/);
    assert.match(BSD_3_TEXT, /Neither the name of the copyright holder/);
    assert.equal(LLVM_EXCEPTION.startsWith('---- LLVM Exceptions to the Apache 2.0 License ----'), true);
    assert.match(LLVM_EXCEPTION, /Sections 4\(a\), 4\(b\) and 4\(d\)/);
  });

  it('quotes the Public Suffix List notice verbatim', () => {
    assert.equal(
      PSL_NOTICE,
      [
        'Note that publicsuffixes.gz is compiled from The Public Suffix List:',
        'https://publicsuffix.org/list/public_suffix_list.dat',
        '',
        'It is subject to the terms of the Mozilla Public License, v. 2.0:',
        'https://mozilla.org/MPL/2.0/',
      ].join('\n'),
    );
  });

  it('names the shipped component families and their copyright holders', () => {
    for (const name of [
      'React Native',
      'Expo',
      'AndroidX',
      'Kotlin',
      'OkHttp',
      'Meta Platforms',
      '650 Industries',
      'Square, Inc.',
      'LLVM Project',
      'Zstandard',
    ]) {
      assert.ok(THIRD_PARTY_BODY.includes(name), `notices omit ${name}`);
    }
    assert.match(THIRD_PARTY_BODY, /node-forge 1\.4\.0\s+BSD-3-Clause OR GPL-2\.0/);
    assert.match(THIRD_PARTY_BODY, /No GPL-only, LGPL or AGPL component/);
  });
});

describe('licence screen content', () => {
  it('exposes a unique, addressed section for every topic', () => {
    const ids = LICENCE_SECTIONS.map((entry) => entry.id);
    assert.equal(new Set(ids).size, ids.length);
    assert.deepEqual(ids, ['app', 'third-party', 'psl', 'llvm', 'brand', 'notices-file']);
  });

  it('gives every section a title, summary and body', () => {
    for (const entry of LICENCE_SECTIONS) {
      assert.ok(entry.title.trim().length > 0, `${entry.id} has no title`);
      assert.ok(entry.summary.trim().length > 0, `${entry.id} has no summary`);
      assert.ok(entry.body.trim().length > 0, `${entry.id} has no body`);
      assert.equal(/TODO|TBD|placeholder/i.test(entry.body), false, entry.id);
    }
  });

  it('carries the Apache-2.0 grant and the full text in the app section', () => {
    const body = section('app').body;
    assert.ok(body.includes(PROJECT_COPYRIGHT));
    assert.match(body, /http:\/\/www\.apache\.org\/licenses\/LICENSE-2\.0/);
    assert.ok(body.includes(APACHE_2_0_TEXT));
  });

  it('keeps the PSL and LLVM notices in their own sections', () => {
    assert.ok(section('psl').body.includes(PSL_NOTICE));
    assert.match(section('psl').body, /unmodified data, not linked code/);
    assert.ok(section('llvm').body.includes(LLVM_EXCEPTION));
  });

  it('summarises the brand carve-out without claiming clearance', () => {
    const body = section('brand').body;
    assert.match(body, /does not grant\s+rights to the TQ Shreds name/);
    assert.match(body, /not traced\s+or derived from any existing logo/);
    assert.match(body, /does not claim a registered trademark/);
    assert.match(body, /not legal advice/);
    assert.match(body, /origin is not documented/);
    assert.ok(body.includes(BRAND_POLICY_FILE_PATH));
  });

  it('points at the repo notice file without needing the network', () => {
    const body = section('notices-file').body;
    assert.ok(body.includes(NOTICES_FILE_PATH));
    assert.match(body, /readable offline/);
    assert.match(body, /nothing on this screen is\s+uploaded anywhere/);
  });
});

describe('licence metadata', () => {
  it('names the confirmed source licence', () => {
    assert.equal(APP_LICENSE_LABEL, 'Apache-2.0');
  });

  it('keeps the repo notice file and brand policy present', () => {
    assert.ok(repoFile(NOTICES_FILE_PATH).includes('THIRD-PARTY NOTICES'));
    assert.ok(repoFile(BRAND_POLICY_FILE_PATH).includes('Brand and Trademark Policy'));
    assert.ok(repoFile('NOTICE').includes('Apache License, Version 2.0'));
  });
});
