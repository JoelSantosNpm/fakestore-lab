// @vitest-environment node
// Tests de caja negra de los hooks de git (.githooks): git los ejecuta de verdad en un repo
// temporal, con un gitleaks falso en el PATH que apunta sus argumentos y sale con el código que
// pida el test. El gitleaks real lo prueba el job `secrets` de CI.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const root = path.resolve(import.meta.dirname, '..');

describe('pre-commit (gitleaks)', { timeout: 20_000 }, () => {
  let base: string;
  let repo: string;
  let fakeBin: string;
  let log: string;

  const git = (...args: string[]) => execFileSync('git', args, { cwd: repo, encoding: 'utf8' });
  const commitCount = () => Number(git('rev-list', '--count', 'HEAD').trim());
  const pathDirs = (process.env.PATH ?? '').split(path.delimiter);
  const findIn = (dirs: string[], name: string) =>
    dirs
      .map((dir) => [name, `${name}.exe`].map((bin) => path.join(dir, bin)))
      .flat()
      .find(existsSync);
  // El PATH del sistema sin ningún directorio que tenga un gitleaks real instalado. git se lanza
  // por su ruta absoluta: puede estar en uno de esos directorios (scoop, Homebrew).
  const systemPath = pathDirs.filter((dir) => !findIn([dir], 'gitleaks'));
  const gitBin = findIn(pathDirs, 'git') ?? 'git';

  function commit(extraPath: string[], gitleaksExit = 0) {
    // En Windows la variable se llama `Path`: se quita en cualquier grafía antes de poner la nuestra.
    const env = Object.fromEntries(
      Object.entries(process.env).filter(([key]) => key.toUpperCase() !== 'PATH'),
    );
    writeFileSync(path.join(repo, 'b.ts'), `export const b = ${Math.random()};\n`);
    git('add', 'b.ts');
    return spawnSync(
      gitBin,
      [
        '-c',
        `core.hooksPath=${path.join(root, '.githooks')}`,
        '-c',
        'user.name=t',
        '-c',
        'user.email=t@t',
        'commit',
        '-qm',
        'wip',
      ],
      {
        cwd: repo,
        encoding: 'utf8',
        env: {
          ...env,
          PATH: [...extraPath, ...systemPath].join(path.delimiter),
          GITLEAKS_LOG: log,
          GITLEAKS_EXIT: String(gitleaksExit),
        },
      },
    );
  }

  beforeEach(() => {
    base = mkdtempSync(path.join(tmpdir(), 'git-hooks-'));
    repo = path.join(base, 'repo');
    fakeBin = path.join(base, 'bin');
    log = path.join(base, 'gitleaks.log');
    mkdirSync(repo);
    mkdirSync(fakeBin);
    writeFileSync(log, '');
    writeFileSync(
      path.join(fakeBin, 'gitleaks'),
      '#!/bin/sh\nprintf \'%s\\n\' "$*" >> "$GITLEAKS_LOG"\nexit "$GITLEAKS_EXIT"\n',
      { mode: 0o755 },
    );
    git('init', '-q');
    git('config', 'core.autocrlf', 'false');
    writeFileSync(path.join(repo, 'a.ts'), 'export const a = 1;\n');
    git('add', '.');
    git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'init');
  });

  afterEach(() => {
    rmSync(base, { recursive: true, force: true });
  });

  it('pasa a gitleaks solo lo que está en stage, con los secretos tapados, y deja commitear', () => {
    const result = commit([fakeBin]);
    expect(result.status, result.stderr).toBe(0);
    expect(readFileSync(log, 'utf8')).toBe(
      'git --pre-commit --staged --redact --no-banner --verbose\n',
    );
    expect(commitCount()).toBe(2);
  });

  it('si gitleaks encuentra algo, cancela el commit', () => {
    const result = commit([fakeBin], 1);
    expect(result.status).not.toBe(0);
    expect(readFileSync(log, 'utf8')).not.toBe('');
    expect(commitCount()).toBe(1);
  });

  it('sin gitleaks instalado cancela el commit y remite a docs/setup.md', () => {
    const result = commit([]);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('gitleaks no está instalado');
    expect(result.stderr).toContain('docs/setup.md');
    expect(commitCount()).toBe(1);
  });
});
