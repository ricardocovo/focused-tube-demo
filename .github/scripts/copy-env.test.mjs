import { spawnSync } from 'node:child_process';
import { linkSync, mkdirSync, mkdtempSync, readFileSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const script = fileURLToPath(new URL('./copy-env.mjs', import.meta.url));
const sourceContents = 'VALUE=fixture-source\n';
const destinationContents = 'VALUE=fixture-local\n';

describe('copy-env', () => {
  let fixture;
  let source;
  let destination;

  beforeEach(() => {
    fixture = mkdtempSync(path.join(tmpdir(), 'copy-env-test-'));
    source = path.join(fixture, 'main checkout', '.env');
    destination = path.join(fixture, 'worktree', '.env');
    mkdirSync(path.dirname(source));
    mkdirSync(path.dirname(destination));
    writeFileSync(source, sourceContents);
    writeFileSync(destination, destinationContents);
  });

  afterEach(() => {
    rmSync(fixture, { recursive: true, force: true });
  });

  function run(...args) {
    return spawnSync(process.execPath, [script, ...args], {
      encoding: 'utf8',
      env: {
        ...process.env,
        COPILOT_ROOT_PATH: path.dirname(source),
        COPILOT_WORKSPACE_PATH: path.dirname(destination),
      },
    });
  }

  it('reports both paths and preserves an existing worktree file by default', () => {
    const result = run();

    expect(result.status).toBe(0);
    expect(result.stdout.split(/\r?\n/)).toEqual([
      `Source: ${source}`,
      `Destination: ${destination}`,
      '.env already present',
      '',
    ]);
    expect(readFileSync(destination, 'utf8')).toBe(destinationContents);
  });

  it('copies the source on the first run without an overwrite flag', () => {
    unlinkSync(destination);

    expect(run().status).toBe(0);
    expect(readFileSync(destination, 'utf8')).toBe(sourceContents);
  });

  it('replaces only the destination with --overwrite and logs no file values', () => {
    const result = run('--overwrite');

    expect(result.status).toBe(0);
    expect(result.stdout.split(/\r?\n/)).toEqual([
      `Source: ${source}`,
      `Destination: ${destination}`,
      'Overwrote worktree .env',
      '',
    ]);
    expect(result.stderr).toBe('');
    expect(readFileSync(destination, 'utf8')).toBe(sourceContents);
    expect(readFileSync(source, 'utf8')).toBe(sourceContents);
  });

  it('fails and preserves the destination when the overwrite source is missing', () => {
    unlinkSync(source);

    const result = run('--overwrite');

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('No source .env found');
    expect(readFileSync(destination, 'utf8')).toBe(destinationContents);
  });

  it('refuses to overwrite a destination that aliases the source file', () => {
    unlinkSync(destination);
    linkSync(source, destination);

    const result = run('--overwrite');

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('destination is not a separate regular file');
    expect(readFileSync(source, 'utf8')).toBe(sourceContents);
  });
});
