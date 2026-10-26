#!/usr/bin/env node
// Presupuesto de las instrucciones que Claude Code carga: CLAUDE.md y .claude/rules/ (ver
// "Mantenimiento" en CLAUDE.md). Sale con 1 si algo falla:
//   - lo que se carga siempre (CLAUDE.md y las reglas sin `paths`) pasa de ALWAYS_MAX líneas;
//   - una regla con `paths` pasa de RULE_MAX líneas;
//   - un glob de `paths` no coincide con ningún fichero del repo (la regla no se cargaría nunca);
//   - una regla no aparece en el índice "Reglas por ruta" de CLAUDE.md.
// Los globs se comprueban contra los ficheros versionados y los nuevos sin ignorar. El matcher
// cubre lo que documenta Claude Code (`**`, `*`, `?`, `[…]` y llaves): es una comprobación de que
// el glob sigue mordiendo, no una réplica exacta del de Claude Code.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ALWAYS_MAX = 200;
const RULE_MAX = 60;
const INDEX = 'CLAUDE.md';
const RULES_DIR = '.claude/rules';

const root = spawnSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).stdout?.trim();
if (!root) {
  console.error('check-instructions: hay que ejecutarlo dentro del repo.');
  process.exit(2);
}
// Desde la raíz: ejecutado en un subdirectorio, ls-files solo listaría ese subárbol.
const git = (...args) => spawnSync('git', args, { cwd: root, encoding: 'utf8' });

// Como `wc -l`: cuenta saltos de línea.
const lineCount = (text) => (text.match(/\n/g) ?? []).length;

// Separa por comas que no estén dentro de llaves: `a/*.{ts,tsx}, b/**` son dos globs.
function splitTopLevel(text) {
  const parts = [];
  let depth = 0;
  let current = '';
  for (const char of text) {
    if (char === '{') depth += 1;
    if (char === '}') depth -= 1;
    if (char === ',' && depth === 0) {
      parts.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  parts.push(current);
  return parts;
}

// Un valor YAML de una línea: entre comillas (lo que haya tras ellas es un comentario) o sin
// ellas (un ` #` empieza un comentario).
function scalar(raw) {
  const value = raw.trim();
  const quoted = /^(['"])(.*?)\1(\s+#.*)?$/.exec(value);
  return quoted ? quoted[2] : value.replace(/\s+#.*$/, '');
}

// Devuelve los globs de `paths` (lista YAML o cadena separada por comas), null si la regla no
// tiene `paths`, o { error } si el frontmatter no se puede leer.
function readPaths(text) {
  // Sin el BOM (U+FEFF) que dejan algunos editores al principio del fichero.
  const lines = (text.charCodeAt(0) === 0xfeff ? text.slice(1) : text).split(/\r?\n/);
  if (lines[0] !== '---') return null;
  const end = lines.indexOf('---', 1);
  if (end === -1) return { error: 'frontmatter sin cerrar' };
  const frontmatter = lines.slice(1, end);
  const start = frontmatter.findIndex((line) => /^paths\s*:/.test(line));
  if (start === -1) return null;
  let inline = frontmatter[start].replace(/^paths\s*:/, '').trim();
  let globs;
  if (inline && !inline.startsWith('#')) {
    // Lista YAML en línea (`['a', 'b']`) o una cadena entera, con o sin comillas, separada por comas.
    const flow = /^\[(.*)\](\s+#.*)?$/.exec(inline);
    inline = flow ? flow[1] : scalar(inline);
    globs = splitTopLevel(inline).map(scalar);
  } else {
    // Lista en bloque: los `- ` pueden ir sangrados o a la altura de `paths:`, como admite YAML.
    globs = [];
    for (const line of frontmatter.slice(start + 1)) {
      const item = /^\s*-\s+(.*)$/.exec(line);
      if (item) globs.push(scalar(item[1]));
      else if (/^\S/.test(line) && !line.startsWith('#')) break;
    }
  }
  globs = globs.filter(Boolean);
  return globs.length ? globs : { error: '`paths` sin ningún glob' };
}

function expandBraces(glob) {
  const group = /\{([^{}]*)\}/.exec(glob);
  if (!group) return [glob];
  const before = glob.slice(0, group.index);
  const after = glob.slice(group.index + group[0].length);
  return group[1].split(',').flatMap((option) => expandBraces(before + option + after));
}

const escapeRegExp = (char) => char.replace(/[.+^${}()|\\/]/g, '\\$&');

// null si el glob no es válido (un `[` sin cerrar, como en la documentación de Claude Code).
function toRegExp(glob) {
  let source = '';
  for (let i = 0; i < glob.length; i++) {
    const char = glob[i];
    if (char === '*' && glob[i + 1] === '*') {
      i += 1;
      if (glob[i + 1] === '/') {
        i += 1;
        source += '(?:.*/)?';
      } else {
        source += '.*';
      }
    } else if (char === '*') {
      source += '[^/]*';
    } else if (char === '?') {
      source += '[^/]';
    } else if (char === '[') {
      const close = glob.indexOf(']', i + 1);
      if (close === -1) return null;
      source += `[${glob
        .slice(i + 1, close)
        .replace(/^!/, '^')
        .replace(/\\/g, '\\\\')}]`;
      i = close;
    } else if (char === '\\' && i + 1 < glob.length) {
      i += 1;
      source += escapeRegExp(glob[i]);
    } else {
      source += escapeRegExp(char);
    }
  }
  return new RegExp(`^${source}$`);
}

function findRules(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.md'))
    .map((entry) =>
      path
        .relative(root, path.join(entry.parentPath ?? entry.path, entry.name))
        .split(path.sep)
        .join('/'),
    )
    .sort();
}

const failures = [];
const indexPath = path.join(root, INDEX);
if (!existsSync(indexPath)) {
  console.error(`FALLA — no existe ${INDEX}.`);
  process.exit(1);
}
const index = readFileSync(indexPath, 'utf8');
// La sección "Reglas por ruta" de CLAUDE.md: desde su título hasta el siguiente título o bloque en
// negrita. Una regla nombrada en otra parte del fichero no cuenta como indexada.
const indexLines = index.split(/\r?\n/);
const sectionStart = indexLines.findIndex((line) => line.startsWith('**Reglas por ruta**'));
const sectionEnd = indexLines.findIndex(
  (line, i) => i > sectionStart && /^(\*\*|#)/.test(line),
);
const section =
  sectionStart === -1
    ? ''
    : indexLines.slice(sectionStart, sectionEnd === -1 ? undefined : sectionEnd).join('\n');
// -z: sin él, git entrecomilla y escapa las rutas con caracteres no ASCII (core.quotePath).
const files = git('ls-files', '-z', '--cached', '--others', '--exclude-standard')
  .stdout.split('\0')
  .filter(Boolean);

let always = lineCount(index);
const alwaysParts = [`${INDEX} ${lineCount(index)}`];
const scoped = [];

const rules = findRules(path.join(root, RULES_DIR));
for (const listed of new Set(section.match(/\.claude\/rules\/[^\s`)]+\.md/g) ?? [])) {
  if (!rules.includes(listed)) {
    failures.push(`el índice "Reglas por ruta" de ${INDEX} nombra ${listed}, que no existe.`);
  }
}

for (const rule of rules) {
  const text = readFileSync(path.join(root, rule), 'utf8');
  const lines = lineCount(text);
  const paths = readPaths(text);
  if (!section.includes(rule)) {
    failures.push(`${rule} no está en el índice "Reglas por ruta" de ${INDEX}.`);
  }
  if (paths?.error) {
    failures.push(`${rule}: ${paths.error}.`);
  } else if (paths === null) {
    always += lines;
    alwaysParts.push(`${rule} ${lines}`);
  } else {
    scoped.push(`${rule}: ${lines}/${RULE_MAX} líneas, ${paths.length} globs`);
    if (lines > RULE_MAX) {
      failures.push(
        `${rule} tiene ${lines} líneas (máximo ${RULE_MAX} para una regla con \`paths\`).`,
      );
    }
    for (const glob of paths) {
      const patterns = expandBraces(glob.replace(/^\.\//, '')).map(toRegExp);
      if (patterns.includes(null)) failures.push(`${rule}: glob no válido: ${glob}`);
      else if (!files.some((file) => patterns.some((re) => re.test(file)))) {
        failures.push(`${rule}: el glob ${glob} no coincide con ningún fichero del repo.`);
      }
    }
  }
}

if (always > ALWAYS_MAX) {
  failures.push(
    `Lo que se carga siempre suma ${always} líneas (máximo ${ALWAYS_MAX}): mueve a una regla con ` +
      '`paths` o a docs/ lo que solo importa en un caso concreto.',
  );
}

console.log(`Se carga siempre: ${always}/${ALWAYS_MAX} líneas (${alwaysParts.join(' + ')})`);
for (const line of scoped) console.log(`Con paths — ${line}`);
for (const failure of failures) console.log(`FALLA — ${failure}`);
process.exit(failures.length ? 1 : 0);
