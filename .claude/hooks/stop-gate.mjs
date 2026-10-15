#!/usr/bin/env node
// Stop: no deja cerrar el turno con el código en rojo. Ejecuta el modo rápido de la skill verify
// (check.sh) solo si el contenido del repo ha cambiado desde la última vez que pasó, y antes avisa
// (una vez) de ficheros basura sin trackear. Si solo ha cambiado documentación, no lo ejecuta.
// Bloquea como mucho MAX_BLOCKS veces por turno; después deja parar y avisa al usuario. Si el gate
// vuelve a verde tras 2 o más fallos, pide una vez que se valore añadir la lección a Gotchas.
//   CLAUDE_HOOKS_STATE_DIR  dónde guardar el estado (por defecto node_modules/.cache/claude-hooks)
//   CLAUDE_HOOKS_GATE_CMD   comando que sustituye a check.sh (tests)
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const MAX_BLOCKS = 3;
const OUTPUT_LINES = 60;

const input = JSON.parse(readFileSync(0, 'utf8') || '{}');
const root = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
const stateDir =
  process.env.CLAUDE_HOOKS_STATE_DIR || path.join(root, 'node_modules', '.cache', 'claude-hooks');
const stateFile = path.join(stateDir, 'stop-gate.json');

const readState = () => {
  try {
    return JSON.parse(readFileSync(stateFile, 'utf8'));
  } catch {
    return {};
  }
};
const writeState = (state) => {
  mkdirSync(stateDir, { recursive: true });
  writeFileSync(stateFile, JSON.stringify(state));
};
const respond = (output) => {
  process.stdout.write(JSON.stringify(output));
  process.exit(0);
};

const git = (args, env) =>
  execFileSync('git', args, {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env, ...env },
    stdio: ['ignore', 'pipe', 'pipe'], // sin los avisos de CRLF de `git add` en el stderr del hook
    maxBuffer: 64 * 1024 * 1024,
  }).trim();

// Huella = árbol git de la copia de trabajo tal cual (tracked + sin trackear no ignorados), con un
// índice temporal para no tocar el real. Depende solo del contenido: commitear lo ya verificado no
// la cambia, y commitear a mitad de turno no esquiva el gate.
// El índice temporal sale de HEAD (read-tree), no de copiar el real: sin la caché de stat, git lee
// cada fichero. Copiándolo, la copia era más nueva que sus entradas y un fichero reescrito con el
// mismo tamaño en el mismo segundo pasaba por no modificado ("racy git"; fallaba en CI).
function workingTree() {
  mkdirSync(stateDir, { recursive: true });
  const index = path.join(stateDir, `index-${process.pid}`);
  const env = { GIT_INDEX_FILE: index };
  try {
    try {
      git(['read-tree', 'HEAD'], env);
    } catch {
      git(['read-tree', '--empty'], env); // repo sin commits todavía
    }
    git(['add', '-A'], env);
    return git(['write-tree'], env);
  } finally {
    rmSync(index, { force: true });
  }
}

const tree = workingTree();
const state = readState();

// UserPromptSubmit (`--snapshot`): foto del árbol al empezar el turno. Si al terminar sigue igual,
// Claude no ha cambiado nada en este turno y no se le exige arreglar lo que estuviera ya en rojo
// (por ejemplo, trabajo a medias del usuario).
if (process.argv.includes('--snapshot')) {
  writeState({ ...state, turnStart: tree });
  process.exit(0);
}
if (tree === state.turnStart) process.exit(0);

// Un turno nuevo (no la continuación tras un bloqueo de este hook) reinicia los contadores: bloqueos
// en total y veces que el gate ha fallado.
if (!input.stop_hook_active || !state.blocks) state.blocks = 0;
if (!input.stop_hook_active || !state.red) state.red = 0;

if (!state.verified) {
  // Primera ejecución: lo commiteado se toma como punto de partida verificado.
  let headTree = '';
  try {
    headTree = git(['rev-parse', 'HEAD^{tree}']);
  } catch {
    // Repo sin commits todavía.
  }
  if (tree === headTree) {
    writeState({ ...state, blocks: 0, verified: tree });
    process.exit(0);
  }
}
if (tree === state.verified || tree === state.gaveUp) process.exit(0);

const block = (reason) => {
  if (state.blocks >= MAX_BLOCKS) {
    writeState({ ...state, gaveUp: tree });
    respond({
      systemMessage: `[stop-gate] Sigue en rojo tras ${MAX_BLOCKS} intentos; se deja parar sin verificar. Último motivo:\n${reason}`,
    });
  }
  writeState({ ...state, blocks: state.blocks + 1 });
  respond({
    decision: 'block',
    reason: `[stop-gate · intento ${state.blocks + 1}/${MAX_BLOCKS}] ${reason}`,
  });
};

// Basura sin trackear. Se avisa una vez por conjunto de ficheros: si Claude decide (y explica al
// usuario) que alguno debe quedarse, el siguiente Stop ya no bloquea por él.
const junk = git(['ls-files', '--others', '--exclude-standard'])
  .split('\n')
  .filter((file) => {
    const base = path.posix.basename(file);
    return (
      /^(package-lock\.json|npm-shrinkwrap\.json|yarn\.lock)$/.test(base) ||
      /\.(orig|rej|bak|tmp)$|~$/.test(base) ||
      (!file.includes('/') && /^(tmp|temp|scratch|debug)([._-]|\d|$)/i.test(base))
    );
  });
const junkKey = junk.join('\n');
if (junk.length && junkKey !== state.junkWarned) {
  state.junkWarned = junkKey;
  block(
    `Hay ficheros basura sin trackear. Bórralos, o explica al usuario por qué deben quedarse ` +
      `(no se volverá a avisar de estos mismos). El lockfile del repo es pnpm-lock.yaml:\n` +
      junk.map((f) => `  ${f}`).join('\n'),
  );
}

// Si desde el último árbol en verde solo ha cambiado documentación, check.sh no tiene nada que
// comprobar (ni typecheck ni ESLint ni Vitest miran los .md).
const changedSinceVerified = () => {
  try {
    return git(['diff', '--name-only', state.verified, tree]).split('\n').filter(Boolean);
  } catch {
    return []; // el árbol verificado ya no existe (git gc): se ejecuta el gate
  }
};
if (state.verified) {
  const changed = changedSinceVerified();
  if (changed.length && changed.every((file) => file.endsWith('.md'))) {
    writeState({ ...state, blocks: 0, red: 0, verified: tree });
    process.exit(0);
  }
}

// Sin colores: la salida va al contexto de Claude, donde los códigos ANSI solo gastan tokens.
const spawnOptions = {
  cwd: root,
  encoding: 'utf8',
  env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0' },
};
const gate = process.env.CLAUDE_HOOKS_GATE_CMD
  ? spawnSync(process.env.CLAUDE_HOOKS_GATE_CMD, { ...spawnOptions, shell: true })
  : spawnSync('bash', ['.claude/skills/verify/scripts/check.sh'], spawnOptions);

if (gate.status === 0) {
  writeState({ ...state, blocks: 0, red: 0, verified: tree });
  // Si costó más de un intento, es el momento de guardar la lección: ahora el contexto está
  // completo; al compactar ya no lo estará. Se pregunta una vez (con red a 0, no se repite).
  if (state.red >= 2) {
    respond({
      decision: 'block',
      reason:
        `[stop-gate] El gate estuvo en rojo ${state.red} intentos y ya pasa. Si la causa no era ` +
        `obvia (una trampa del repo, del entorno o de una librería; no un typo), añade una línea a ` +
        `"Gotchas" de AGENTS.md con la causa y dónde se ve. Si fue trivial, no añadas nada y termina.`,
    });
  }
  process.exit(0);
}
state.red += 1;

const output = `${gate.stdout ?? ''}${gate.stderr ?? ''}${gate.error ? String(gate.error) : ''}`
  .trimEnd()
  .split('\n')
  .slice(-OUTPUT_LINES)
  .join('\n');
block(
  `El gate rápido (check.sh: typecheck, eslint y vitest de lo cambiado) falla. Corrige la causa; ` +
    `está prohibido relajar o borrar tests, añadir .skip o suprimir lint/tipos para ponerlo en verde.\n` +
    output,
);
