#!/usr/bin/env node
// PreToolUse (Bash|PowerShell): deniega o pide confirmación para comandos destructivos o que
// rompen las reglas del repo (pnpm, nada de force push a main, no saltarse hooks).
// Entrada: JSON del hook por stdin. Salida: permissionDecision deny | ask, o nada para dejar pasar.
// CLAUDE_HOOKS_BRANCH fuerza la rama actual (tests).
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PROTECTED_BRANCHES = new Set(['main', 'master']);
// Rutas relativas al repo (las de fuera del repo se deniegan aparte, salvo el temporal del sistema).
const RM_DENY = new Set(['.', '*', '.*', 'src', '.git']);
const RM_SAFE = new Set([
  'node_modules',
  'dist',
  'coverage',
  'test-results',
  'playwright-report',
  'blob-report',
]);
const SHELLS = new Set(['bash', 'sh', 'zsh', 'dash', 'pwsh', 'powershell', 'cmd']);
const SHELL_BEFORE = /\b(bash|sh|zsh|dash|pwsh|powershell)(\.exe)?\s*$/i;
const RANK = { pass: 0, ask: 1, deny: 2 };

const input = JSON.parse(readFileSync(0, 'utf8') || '{}');
const cwd = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();

let branch;
const currentBranch = () => {
  if (branch === undefined) {
    branch = process.env.CLAUDE_HOOKS_BRANCH;
    if (branch === undefined) {
      try {
        branch = execFileSync('git', ['branch', '--show-current'], {
          cwd,
          encoding: 'utf8',
        }).trim();
      } catch {
        branch = '';
      }
    }
  }
  return branch;
};

const pass = () => ({ decision: 'pass' });
const ask = (reason) => ({ decision: 'ask', reason });
const deny = (reason) => ({ decision: 'deny', reason });
const worst = (verdicts) =>
  verdicts.reduce((acc, v) => (RANK[v.decision] > RANK[acc.decision] ? v : acc), pass());

// Los textos entre comillas con espacios o separadores, y los heredocs (mensajes de commit, cuerpos
// de PR), no son comandos: se guardan aparte y se sustituyen por un marcador, para que "npm" o ";"
// dentro de ellos no cuenten. Sí se analiza lo que la shell ejecutaría de ellos: `$(…)` y `…`
// dentro de comillas dobles, el heredoc que se le pasa a una shell (`bash <<EOF`) y el argumento de
// `bash -c` y similares. Una palabra suelta entre comillas ("main", 'src') se desentrecomilla.
function tokenize(command) {
  const literals = [];
  const nested = [];
  const keep = (text) => ` __lit${literals.push(text) - 1}__ `;
  const stripped = command
    // Continuaciones de línea (`\` en bash, backtick en PowerShell): son un único comando.
    .replace(/[\\`]\r?\n/g, ' ')
    .replace(
      /<<-?\s*(['"]?)(\w+)\1[^\n]*\n([\s\S]*?)\n\s*\2\s*(?=\n|$)/g,
      (_, _q, _tag, body, offset, full) => {
        const before = full.slice(full.lastIndexOf('\n', offset) + 1, offset);
        if (SHELL_BEFORE.test(before)) nested.push(body);
        return keep(body);
      },
    )
    .replace(/"((?:\\.|[^"\\])*)"|'([^']*)'/g, (_, dq, sq) => {
      if (dq !== undefined)
        for (const [, a, b] of dq.matchAll(/\$\(([^()]*)\)|`([^`]*)`/g)) nested.push(a ?? b);
      const text = dq ?? sq;
      return /^[\w./:+~@*\\=${}-]*$/.test(text) ? text : keep(text);
    });
  const segments = stripped
    .split(/&&|\|\||[;|&\n()`]/)
    .map((s) => s.trim().split(/\s+/).filter(Boolean))
    .map((tokens) => {
      // Asignaciones de entorno y prefijos que no cambian qué se ejecuta.
      while (
        tokens.length &&
        (/^\w+=/.test(tokens[0]) || /^(\$|sudo|env|command|time|exec|nohup)$/.test(tokens[0]))
      )
        tokens.shift();
      return tokens;
    })
    .filter((tokens) => tokens.length);
  return { segments, nested, literal: (token) => literals[/^__lit(\d+)__$/.exec(token)?.[1]] };
}

const isFlag = (t) => t.startsWith('-');
const shortFlags = (args, letter) =>
  args.some((a) => /^-[a-zA-Z]+$/.test(a) && a.slice(1).includes(letter));

function gitPush(args) {
  // `--force-if-includes` solo tiene efecto junto a --force-with-lease: por sí solo no protege.
  const lease = args.some((a) => a.startsWith('--force-with-lease'));
  const refspecs = args.filter((a) => !isFlag(a)).slice(1);
  const force =
    args.includes('--force') || shortFlags(args, 'f') || refspecs.some((r) => r.startsWith('+'));
  const dst = (r) =>
    r
      .replace(/^\+/, '')
      .split(':')
      .pop()
      .replace(/^refs\/heads\//, '');
  const isProtected = (r) =>
    PROTECTED_BRANCHES.has(dst(r)) || (r === 'HEAD' && PROTECTED_BRANCHES.has(currentBranch()));
  const deleting = args.includes('--delete') || shortFlags(args, 'd');
  const deletesProtected =
    refspecs.some((r) => r.startsWith(':') && isProtected(r)) ||
    (deleting && refspecs.some(isProtected));
  const toProtected =
    args.includes('--all') ||
    args.includes('--mirror') ||
    refspecs.some(isProtected) ||
    (refspecs.length === 0 && PROTECTED_BRANCHES.has(currentBranch()));

  if (deletesProtected) return deny('Borrar la rama main del remoto no está permitido.');
  if (toProtected && (force || lease))
    return deny('Force push a main no está permitido nunca, ni con --force-with-lease.');
  if (force && !lease)
    return deny(
      'Force push sin red: usa `git push --force-with-lease` para no pisar trabajo ajeno.',
    );
  if (toProtected) return ask('Push directo a main: confirma que no debería ir por rama + PR.');
  return pass();
}

function git(args) {
  // Opciones globales antes del subcomando: -C <dir>, -c <k=v>, --no-pager…
  let i = 0;
  const globals = [];
  while (i < args.length && isFlag(args[i])) {
    if (args[i] === '-C' || args[i] === '-c') globals.push(args[i++]);
    globals.push(args[i++]);
  }
  const sub = args[i];
  const rest = args.slice(i + 1);

  // Tanto para una sola orden (`git -c k=v`) como de forma persistente (`git config k v`).
  const disablesChecks = (key, value) =>
    /^core\.hookspath$/i.test(key) ||
    (/^commit\.gpgsign$/i.test(key) && /^(false|no|off|0)$/i.test(value ?? ''));
  const configArgs = rest.filter((a) => !isFlag(a));
  // `git config [set] <clave> <valor>`; quitar core.hooksPath (--unset, `unset` o borrar la
  // sección core) también lo desactiva. Leerlo (`--get`, `get` o solo la clave) pasa.
  const [configKey, configValue] = configArgs[0] === 'set' ? configArgs.slice(1) : configArgs;
  const removesHooksPath =
    (['--unset', '--unset-all', 'unset'].some((a) => rest.includes(a)) &&
      configArgs.some((a) => /^core\.hookspath$/i.test(a))) ||
    (['--remove-section', '--rename-section', 'remove-section', 'rename-section'].some((a) =>
      rest.includes(a),
    ) &&
      configArgs.some((a) => /^core$/i.test(a)));
  if (
    rest.includes('--no-verify') ||
    rest.includes('--no-gpg-sign') ||
    (sub === 'commit' && shortFlags(rest, 'n')) ||
    globals.some((g) => disablesChecks(...g.split('='))) ||
    (sub === 'config' &&
      ((configValue !== undefined && disablesChecks(configKey, configValue)) || removesHooksPath))
  )
    return deny(
      'No se saltan hooks ni la firma de commits (--no-verify/-n, --no-gpg-sign, commit.gpgsign, core.hooksPath).',
    );

  const discards = (what) => ask(`${what} descarta cambios sin commitear de la copia de trabajo.`);
  switch (sub) {
    case 'push':
      return gitPush(rest);
    case 'commit':
      return PROTECTED_BRANCHES.has(currentBranch())
        ? ask(`Commit directo en ${currentBranch()}: el flujo del repo es crear antes una rama.`)
        : pass();
    case 'reset':
      return rest.includes('--hard') ? discards('`git reset --hard`') : pass();
    case 'clean':
      return rest.includes('--force') || shortFlags(rest, 'f')
        ? ask('`git clean -f` borra ficheros sin trackear de forma irrecuperable.')
        : pass();
    case 'checkout':
      // `git checkout <rama>` cambia de rama; con una ruta (o `--`, `.`, `-f`) machaca cambios.
      return rest.includes('--') ||
        rest.includes('--force') ||
        shortFlags(rest, 'f') ||
        rest.some((a) => !isFlag(a) && existsSync(path.resolve(cwd, a)))
        ? discards('`git checkout` sobre rutas')
        : pass();
    case 'switch':
      return rest.includes('--force') || rest.includes('--discard-changes') || shortFlags(rest, 'f')
        ? discards('`git switch --discard-changes`')
        : pass();
    case 'restore':
      return !(rest.includes('--staged') || shortFlags(rest, 'S')) ||
        rest.includes('--worktree') ||
        shortFlags(rest, 'W')
        ? discards('`git restore`')
        : pass();
    case 'branch':
      return rest.includes('-D') || (rest.includes('--delete') && rest.includes('--force'))
        ? ask('`git branch -D` borra la rama aunque no esté mergeada.')
        : pass();
    case 'stash':
      return rest[0] === 'drop' || rest[0] === 'clear'
        ? ask(`\`git stash ${rest[0]}\` pierde el trabajo guardado en el stash.`)
        : pass();
    default:
      return pass();
  }
}

// Rutas en forma `a/b`, con la unidad en minúsculas en Windows para poder compararlas.
const slash = (p) => p.replace(/\\/g, '/');
const comparable = (p) => (/^[a-z]:/i.test(p) ? p.toLowerCase() : p);
const REPO = comparable(slash(path.resolve(cwd)).replace(/\/+$/, ''));
const HOME = slash(os.homedir());
const TEMP_DIRS = [comparable(slash(os.tmpdir())), '/tmp'];

// Relativa al repo si cae dentro; si no, `outside` (y si está en el temporal del sistema, `temp`).
function locate(target) {
  let p = slash(target).replace(/^(~|\$HOME|\$\{HOME\})(?=\/|$)/, HOME);
  if (process.platform === 'win32') p = p.replace(/^\/([a-z])(?=\/|$)/i, '$1:'); // /c/x → c:/x
  if (!p.startsWith('/') && !/^[a-z]:/i.test(p)) {
    const rel = path.posix.normalize(p).replace(/(.)\/+$/, '$1');
    return rel.startsWith('..') ? { outside: true } : { rel };
  }
  const abs = comparable(path.posix.normalize(p).replace(/(.)\/+$/, '$1'));
  if (abs === REPO) return { rel: '.' };
  if (abs.startsWith(`${REPO}/`)) return { rel: abs.slice(REPO.length + 1) };
  return { outside: true, temp: TEMP_DIRS.some((dir) => abs.startsWith(`${dir}/`)) };
}

function rmRecursive(args, literal) {
  const raw = args.filter((a) => !isFlag(a));
  if (!raw.length) return pass();
  // Una ruta con espacios (guardada como literal) no se puede clasificar: se pregunta.
  const targets = raw.map((t) => (literal(t) === undefined ? locate(t) : { unknown: true }));
  const shown = raw.map((t) => literal(t) ?? t).join(' ');
  if (targets.some((t) => (t.outside && !t.temp) || RM_DENY.has(t.rel)))
    return deny(`Borrado recursivo de una ruta crítica o fuera del repo (${shown}).`);
  if (targets.every((t) => RM_SAFE.has(t.rel) || t.rel?.startsWith('node_modules/'))) return pass();
  return ask(`Borrado recursivo de ${shown}: confirma que no hay nada que conservar.`);
}

function classify(tokens, literal) {
  const [cmd, ...args] = tokens;
  const name = cmd
    .split(/[\\/]/)
    .pop()
    .toLowerCase()
    .replace(/\.(cmd|exe|ps1)$/, '');
  const recurse = args.some((a) => /^-r(e(c(u(r(se?)?)?)?)?)?$/i.test(a));
  switch (name) {
    case 'npm':
    case 'yarn':
      return deny('El gestor de paquetes del repo es pnpm: usa `pnpm` en su lugar.');
    case 'npx':
      return deny(
        'Usa `pnpm exec <bin>` (dependencia instalada) o `pnpm dlx <paquete>` en lugar de npx.',
      );
    case 'git':
      return git(args);
    case 'rm':
      return recurse || args.includes('--recursive') || args.some((a) => /^-[fivdrR]*[rR]/.test(a))
        ? rmRecursive(args, literal)
        : pass();
    case 'remove-item':
    case 'ri':
    case 'del':
    case 'erase':
    case 'rd':
    case 'rmdir':
      return recurse ? rmRecursive(args, literal) : pass();
    default: {
      // Un comando envuelto en otra shell (`bash -c "…"`, `pwsh -Command "…"`, `bash <<< "…"`) se
      // analiza dentro.
      if (!SHELLS.has(name)) return pass();
      const at = args.findIndex((a) => /^(-l?c|-command|\/c|<<<)$/i.test(a));
      if (at === -1 || at + 1 >= args.length) return pass();
      const inner = args.slice(at + 1).map((a) => literal(a) ?? a);
      return analyze(inner.join(' '));
    }
  }
}

function analyze(command) {
  const { segments, nested, literal } = tokenize(command);
  return worst([...segments.map((tokens) => classify(tokens, literal)), ...nested.map(analyze)]);
}

const verdict = analyze(input.tool_input?.command ?? '');
if (verdict.decision !== 'pass') {
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: verdict.decision,
        permissionDecisionReason: `[bash-guard] ${verdict.reason}`,
      },
    }),
  );
}
