#!/usr/bin/env node
// PreToolUse (Bash) del subagente repo-reviewer: aprueba sin diálogo los git de consulta y
// deniega todo lo demás, para que el "solo lectura" del revisor no dependa de su prompt.
// Entrada: JSON del hook por stdin. Salida: permissionDecision allow | deny.
// bash-guard sigue corriendo como hook del proyecto; si deniega, gana su deny.
import { readFileSync } from 'node:fs';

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
process.stdout.write(
  JSON.stringify({
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      permissionDecision: problem ? 'deny' : 'allow',
      permissionDecisionReason: problem
        ? `[reviewer-readonly] El revisor es de solo lectura: ${problem}.`
        : '[reviewer-readonly] git de consulta',
    },
  }),
);
