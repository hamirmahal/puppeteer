/**
 * @license
 * Copyright 2025 Google Inc.
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import {
  internalConstantsForTesting,
  unpackArchive,
} from '../../lib/esm/fileUtil.js';

describe('fileUtil', function () {
  let tmpDir = '/tmp/puppeteer-browsers-test';

  const fixturesPath = path.join(import.meta.dirname, '..', 'fixtures');

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'puppeteer-browsers-test'));
  });

  afterEach(async () => {
    try {
      fs.rmSync(tmpDir, {
        force: true,
        recursive: true,
        maxRetries: 10,
        retryDelay: 500,
      });
    } catch {}
  });

  function assertTestArchiveContentsUnpacked(): string[] {
    const dir = fs
      .readdirSync(tmpDir, {
        recursive: true,
      })
      .filter(item => {
        return typeof item === 'string' && !item.startsWith('._');
      });
    assert.deepStrictEqual(dir, [
      'test',
      path.join('test', 'folder'),
      path.join('test', 'main.txt'),
      path.join('test', 'run.sh'),
      path.join('test', 'folder', 'folder.txt'),
    ]);
    assert.strictEqual(
      fs.readFileSync(path.join(tmpDir, 'test/main.txt'), 'utf8'),
      'main',
    );

    return dir;
  }

  function assertTestArchiveUnpacked(): void {
    const dir = assertTestArchiveContentsUnpacked();
    const modes = dir.map(item => {
      return (
        fs.statSync(path.join(tmpDir, item)).mode &
        (fs.constants.S_IRWXU | fs.constants.S_IRWXG | fs.constants.S_IRWXO)
      ).toString(8);
    });
    assert.deepStrictEqual(
      modes,
      os.platform() === 'win32'
        ? ['0', '0', '0', '0', '0']
        : ['750', '750', '750', '751', '750'],
    );
  }

  function assertTestArchiveEmpty(): void {
    const dir = fs.readdirSync(tmpDir, {
      recursive: true,
    });
    assert.deepStrictEqual(dir, []);
  }

  function extractErrorMessage(error: unknown): string {
    if (error instanceof Error) {
      return error.message;
    }

    return String(error);
  }

  it('unpacks tar.xz', async () => {
    await unpackArchive(path.join(fixturesPath, 'test.tar.xz'), tmpDir);
    assertTestArchiveUnpacked();
  });

  it('unpacks tar.bz2', async () => {
    await unpackArchive(path.join(fixturesPath, 'test.tar.bz2'), tmpDir);
    assertTestArchiveUnpacked();
  });

  it('unpacks zip', async () => {
    await unpackArchive(path.join(fixturesPath, 'test.zip'), tmpDir);
    assertTestArchiveContentsUnpacked();
  });

  it('throws an error if xz is not found', async () => {
    internalConstantsForTesting.xz = 'xz-not-existent';
    try {
      try {
        await unpackArchive(path.join(fixturesPath, 'test.tar.xz'), tmpDir);
        assert.fail('unpacking did not fail');
      } catch (error) {
        assert.equal(
          extractErrorMessage(error),
          '`xz` utility is required to unpack this archive',
        );
      }
      assertTestArchiveEmpty();
    } finally {
      internalConstantsForTesting.xz = 'xz';
    }
  });

  it('throws an error if bzip2 is not found', async () => {
    internalConstantsForTesting.bzip2 = 'bzip2-not-existent';
    try {
      try {
        await unpackArchive(path.join(fixturesPath, 'test.tar.bz2'), tmpDir);
        assert.fail('unpacking did not fail');
      } catch (error) {
        assert.equal(
          extractErrorMessage(error),
          '`bzip2` utility is required to unpack this archive',
        );
      }
      assertTestArchiveEmpty();
    } finally {
      internalConstantsForTesting.bzip2 = 'bzip2';
    }
  });

  it('throws an error if unzip is not found', async function () {
    const WINDOWS_PLATFORM = 'win32';

    if (os.platform() === WINDOWS_PLATFORM) {
      this.skip();
    }

    internalConstantsForTesting.unzip = 'unzip-not-existent';

    try {
      try {
        await unpackArchive(path.join(fixturesPath, 'test.zip'), tmpDir);
        assert.fail('unpacking did not fail');
      } catch (error) {
        assert.equal(
          extractErrorMessage(error),
          '`unzip-not-existent` utility is required to unpack this archive',
        );
      }

      assertTestArchiveEmpty();
    } finally {
      internalConstantsForTesting.unzip = 'unzip';
    }
  });

  it('throws an error if powershell is not found', async function () {
    const WINDOWS_PLATFORM = 'win32';

    if (os.platform() !== WINDOWS_PLATFORM) {
      this.skip();
    }

    internalConstantsForTesting.powershell = 'powershell-not-existent';

    try {
      try {
        await unpackArchive(path.join(fixturesPath, 'test.zip'), tmpDir);
        assert.fail('unpacking did not fail');
      } catch (error) {
        assert.equal(
          extractErrorMessage(error),
          '`powershell-not-existent` utility is required to unpack this archive',
        );
      }

      assertTestArchiveEmpty();
    } finally {
      internalConstantsForTesting.powershell = 'powershell.exe';
    }
  });
});
