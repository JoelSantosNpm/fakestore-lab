#!/usr/bin/env node
// PostToolUse (Write|Edit|MultiEdit): formatea con Prettier el fichero editado y le pasa ESLint
// (incluye el enforcement de capas FSD). Si ESLint falla, devuelve el error a Claude para que lo
// corrija en el siguiente paso; la edición no se deshace.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const PRETTIER_EXT = /\.(ts|tsx|css|md)$/; // el mismo glob que `pnpm format`
const ESLINT_EXT = /\.(ts|tsx|js|mjs|cjs)$/;
const SKIP = /^(node_modules|dist|coverage|test-results|playwright-report|blob-report|\.agents)\//;

const input = JSON.parse(readFileSync(0, 'utf8') || '{}');
const root = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
const filePath = input.tool_input?.file_path;
if (!filePath) process.exit(0);

const rel = path.relative(root, path.resolve(root, filePath)).split(path.sep).join('/');
if (rel.startsWith('../') || path.isAbsolute(rel) || SKIP.test(rel)) process.exit(0);

if (!existsSync(path.join(root, 'node_modules', 'eslint'))) {
  process.stderr.write(
    '[post-edit] Sin node_modules: ejecuta `pnpm install` para formatear y lintar.\n',
  );
  process.exit(1);
}

const run = (bin, args) =>
  spawnSync(process.execPath, [path.join(root, 'node_modules', bin), ...args], {
    cwd: root,
    encoding: 'utf8',
  });

// Si Prettier no puede parsear el fichero no se informa: el error de sintaxis lo da ESLint.
// `--end-of-line auto` conserva los CRLF de la copia de trabajo (core.autocrlf=true en Windows):
// pasarlos a LF no cambia el diff pero deja el fichero como modificado en `git status`.
if (PRETTIER_EXT.test(rel))
  run('prettier/bin/prettier.cjs', [
    '--write',
    '--end-of-line',
    'auto',
    '--log-level',
    'silent',
    rel,
  ]);

if (ESLINT_EXT.test(rel)) {
  const eslint = run('eslint/bin/eslint.js', ['--max-warnings', '0', '--no-warn-ignored', rel]);
  const output = `${eslint.stdout}${eslint.stderr}`.trim();
  // ESLint sale con 1 si hay errores en el fichero y con 2 si falla él (config rota, crash): eso no
  // es culpa del fichero editado, así que se informa sin bloquear.
  if (eslint.status !== 0 && eslint.status !== 1) {
    process.stderr.write(
      `[post-edit] ESLint no pudo ejecutarse (exit ${eslint.status}):\n${output}\n`,
    );
    process.exit(1);
  }
  if (eslint.status === 1) {
    process.stdout.write(
      JSON.stringify({
        decision: 'block',
        reason: `[post-edit] ESLint falla en ${rel}. Corrígelo (sin eslint-disable):\n${output}`,
      }),
    );
  }
}
