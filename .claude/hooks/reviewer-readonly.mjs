#!/usr/bin/env node
// PreToolUse del subagente repo-reviewer, para que su "solo lectura" no dependa de su prompt:
//   Bash: aprueba sin diálogo los git de consulta y deniega todo lo demás.
//   Read, Grep y Glob: deniega lo que lea el catálogo de casos sembrados (~/.claude-seeded-cases,
//   o CLAUDE_SEEDED_CASES_DIR en los tests); en lo demás no decide y sigue el flujo de permisos.
// Entrada: JSON del hook por stdin. Salida: permissionDecision allow | deny.
// bash-guard sigue corriendo como hook del proyecto; si deniega, gana su deny.
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';

const READ_ONLY = new Set([
  'diff',
  'log',
  'show',
  'status',
  'merge-base',
  'rev-parse',
  'ls-files',
  'symbolic-ref',
]);
// Lista blanca de caracteres: sin comillas, `\`, llaves, globs, `$`, redirecciones ni separadores
// la shell no reinterpreta nada, así que partir por espacios da exactamente los argumentos que
// recibe git. Lo que no cabe aquí (p. ej. --format="%h %s") tiene alternativa sin espacios.
const SAFE = /^[\p{L}0-9 %+,\-./:=@^_~]+$/u;
// @{u}, HEAD@{1}…: sin coma ni `..` dentro, bash no expande esas llaves.
const REFLOG = /@\{[A-Za-z0-9_-]+\}/g;
// bash expande ~ al principio de una palabra y tras = o : (p. ej. x=~/a).
const TILDE = /(^|[ =:])~/;
// Fuera del repo (absoluta, unidad de Windows o ..), git diff pasa a modo --no-index y lee
// cualquier fichero del disco, también los .env que settings.json prohíbe leer.
const OUTSIDE = (arg) => /^(\/|[A-Za-z]:)/.test(arg) || /(^|\/)\.\.(\/|$)/.test(arg);
// Opciones que abren el fichero que reciben (orderfile, lista de exclusiones, gitfile): con uno de
// fuera del repo, o con .env, su contenido se filtra en el orden, la lista o el error de la salida.
// diff, log y rev-parse no admiten abreviarlas: nombre exacto. diff sí abrevia en modo --no-index
// (--orderf=), pero a ese modo solo se llega con --no-index o una ruta de fuera, y las dos se niegan.
const READS_FILE = new Set(['orderfile', 'no-index', 'resolve-git-dir']);
// ls-files sí abrevia: --exclude-f= es --exclude-from y --exclude-p=, --exclude-per-directory.
const LS_FILES_READS_FILE = ['exclude-from', 'exclude-per-directory'];
const readsFile = (arg) => {
  if (arg.startsWith('--')) {
    const name = arg.slice(2).split('=')[0];
    return (
      READS_FILE.has(name) ||
      LS_FILES_READS_FILE.some(
        (option) => option.startsWith(name) && name.length > 'exclude-'.length,
      )
    );
  }
  // Cortas: -O y -X (ls-files) leen un fichero, también agrupadas tras otras letras (-RO/ruta,
  // -uoiX…). Qué letra toma valor cambia según el subcomando, así que cualquier O o X en el grupo
  // deniega (también -X de dirstat o -SOrden: --dirstat y -S Orden sí pasan).
  return arg.startsWith('-') && /[OX]/.test(arg);
};
// Opciones globales (antes del subcomando) que no cambian lo que hace git. Fuera quedan -c
// (core.pager o diff.external ejecutarían programas) y -C/--git-dir/--work-tree (otro repo, con su
// config, que puede ejecutar comandos vía core.fsmonitor).
const GLOBAL_FLAGS = new Set(['--no-pager']);
// --output escribe un fichero (diff, log y show lo aceptan); git no admite abreviarlo.
const WRITES = (arg) => arg === '--output' || arg.startsWith('--output=');
const SYMBOLIC_REF_FLAGS = new Set(['-q', '--quiet', '--short', '--no-recurse']);

const input = JSON.parse(readFileSync(0, 'utf8') || '{}');
const command = (input.tool_input?.command ?? '').trim();
const respond = (decision, reason) =>
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: decision,
        permissionDecisionReason: reason,
      },
    }),
  );

// Read, Grep y Glob: nada dentro del catálogo de casos sembrados (docs/claude-code.md), que tiene
// que llegarle sin que lo haya visto. Las rutas se resuelven como la herramienta (relativas al
// repo, con ~ y enlaces seguidos). Una búsqueda (Grep, Glob) tampoco puede partir de una carpeta
// que contenga el catálogo. El resto de rutas de fuera del repo (un plan en ~/.claude/plans/) sí.
const SEEDED = process.env.CLAUDE_SEEDED_CASES_DIR || path.join(homedir(), '.claude-seeded-cases');
const root = path.resolve(process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd());
const real = (target) => (existsSync(target) ? realpathSync.native(target) : target);
const resolve = (target, from = root) =>
  real(path.resolve(from, target.replace(/^~(?=$|[\\/])/, homedir())));
const within = (child, parent) => {
  const relative = path.relative(parent, child);
  return !relative.startsWith('..') && !path.isAbsolute(relative);
};
const seeded = real(path.resolve(SEEDED));
const inCatalog = (target) => within(target, seeded);
const searchesCatalog = (target) => within(target, seeded) || within(seeded, target);

function expandBraces(pattern) {
  const group = /\{([^{}]*)\}/.exec(pattern);
  if (!group) return [pattern];
  const before = pattern.slice(0, group.index);
  const after = pattern.slice(group.index + group[0].length);
  return group[1].split(',').flatMap((option) => expandBraces(before + option + after));
}
// Glob: cada alternativa de llaves se busca desde su parte fija (hasta el directorio del primer
// comodín). Un `..` después de un comodín sube a una carpeta que no se puede saber de antemano.
function globProblem({ pattern = '', path: from }) {
  const start = from ? resolve(from) : root;
  if (searchesCatalog(start)) return 'busca en una carpeta que contiene el catálogo';
  for (const option of expandBraces(pattern)) {
    const prefix = option.split(/[*?[]/)[0];
    const cut = Math.max(prefix.lastIndexOf('/'), prefix.lastIndexOf('\\'));
    const base = prefix === option ? option : prefix.slice(0, cut + 1);
    if (/(^|[\\/])\.\.([\\/]|$)/.test(option.slice(base.length))) return 'un `..` tras un comodín';
    if (searchesCatalog(resolve(base || '.', start))) return `${option} llega al catálogo`;
  }
  return null;
}
const FILE_TOOLS = {
  Read: ({ file_path: file }) => (file && inCatalog(resolve(file)) ? `${file} está en él` : null),
  Grep: ({ path: from }) =>
    searchesCatalog(from ? resolve(from) : root) ? 'busca en una carpeta que lo contiene' : null,
  Glob: globProblem,
};
if (FILE_TOOLS[input.tool_name]) {
  const problem = FILE_TOOLS[input.tool_name](input.tool_input ?? {});
  if (problem) {
    respond(
      'deny',
      `[reviewer-readonly] El revisor no puede leer el catálogo de casos sembrados: ${problem}.`,
    );
  }
  process.exit(0);
}

function judge() {
  if (!SAFE.test(command.replace(REFLOG, ''))) {
    return 'un solo comando, sin comillas, `\\`, llaves, comodines, `$`, tuberías ni redirecciones';
  }
  if (TILDE.test(command)) return 'sin rutas con ~';
  const [bin, ...rest] = command.split(/ +/);
  if (bin !== 'git') return 'solo git de consulta';

  let i = 0;
  while (GLOBAL_FLAGS.has(rest[i])) i++;
  const [sub, ...args] = rest.slice(i);
  if (!READ_ONLY.has(sub)) return `solo git de consulta: ${[...READ_ONLY].join(', ')}`;
  if (args.some(WRITES)) return '--output escribe un fichero';
  // Tras `--` todo son rutas para git, no opciones (OUTSIDE sí las mira todas).
  const end = args.indexOf('--');
  if ((end === -1 ? args : args.slice(0, end)).some(readsFile)) {
    return (
      'sin opciones que lean un fichero (-O, -X, --no-index…); un valor con O o X va aparte: ' +
      '-S Orden, -L :Orden:fichero'
    );
  }
  if (args.some(OUTSIDE)) {
    return 'solo rutas del repo, relativas (git diff leería cualquier fichero)';
  }
  // Con un segundo argumento o con -d/--delete/-m, symbolic-ref escribe en vez de leer.
  if (sub === 'symbolic-ref') {
    const flags = args.filter((arg) => arg.startsWith('-'));
    if (flags.some((flag) => !SYMBOLIC_REF_FLAGS.has(flag)) || args.length - flags.length !== 1) {
      return 'symbolic-ref solo para leer una referencia';
    }
  }
  return null;
}

const problem = judge();
respond(
  problem ? 'deny' : 'allow',
  problem
    ? `[reviewer-readonly] El revisor es de solo lectura: ${problem}.`
    : '[reviewer-readonly] git de consulta',
);
