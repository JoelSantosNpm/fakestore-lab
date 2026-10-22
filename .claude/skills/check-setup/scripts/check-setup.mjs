#!/usr/bin/env node
// Comprueba la configuración que no vive en el repo (docs/setup.md). Solo lectura: no cambia
// configuración, nunca imprime la salida de gh ni el contenido de un fichero (solo mensajes
// propios), y a GitHub solo le hace peticiones GET. Sale con 1 si algún punto falla; lo que no
// se puede comprobar (gh sin sesión, sin permisos de admin) sale como "no verificable".
//
// Para los tests: CHECK_SETUP_BIN_DIR sustituye gh, gitleaks y pnpm por <dir>/<nombre>.mjs (si no
// existe, cuenta como no instalado) y CHECK_SETUP_HOME sustituye la carpeta personal.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';

const SETUP = 'docs/setup.md';
// Reglas que docs/setup.md pide en ~/.claude/settings.json ("Reglas personales de Claude Code").
const PERSONAL_DENY = [
  'Read(~/.ssh/**)',
  'Read(~/.aws/**)',
  'Read(~/.config/gh/**)',
  'Read(~/.npmrc)',
  'Read(~/.git-credentials)',
];
// Rutas de muestra: las primeras deben estar ignoradas por un .gitignore del repo; .env.example no.
const MUST_IGNORE = [
  '.env',
  'e2e/.env.local',
  'cert.pem',
  'private.key',
  'cert.p12',
  'cert.pfx',
  '.claude/settings.local.json',
];
const MUST_TRACK = ['.env.example'];

const binDir = process.env.CHECK_SETUP_BIN_DIR;
const home = process.env.CHECK_SETUP_HOME ?? homedir();

function run(cmd, args, cwd) {
  let result;
  // pnpm es un .cmd en Windows y sin shell no arranca; los argumentos son fijos, nunca del usuario.
  const shell = process.platform === 'win32' && cmd === 'pnpm' && !binDir;
  if (binDir && cmd !== 'git') {
    const fake = path.join(binDir, `${cmd}.mjs`);
    if (!existsSync(fake)) return { missing: true };
    result = spawnSync(process.execPath, [fake, ...args], { cwd, encoding: 'utf8' });
  } else {
    result = spawnSync(cmd, args, { cwd, encoding: 'utf8', shell });
  }
  if (result.error?.code === 'ENOENT') return { missing: true };
  // Con shell, un comando que no existe no da ENOENT: cmd.exe sale con 1 y lo dice en stderr.
  if (shell && result.status !== 0 && /not recognized|no se reconoce/i.test(result.stderr ?? '')) {
    return { missing: true };
  }
  return { status: result.status, stdout: result.stdout ?? '', stderr: result.stderr ?? '' };
}

const results = [];
const report = (group, name, status, detail, section) =>
  results.push({ group, name, status, detail, section });

const root = run('git', ['rev-parse', '--show-toplevel']).stdout?.trim();
if (!root) {
  console.error('check-setup: hay que ejecutarlo dentro del repo.');
  process.exit(2);
}
const git = (...args) => run('git', args, root);
const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'));
// Una versión solo se imprime si tiene forma de versión: así nunca sale otra cosa de un comando.
const version = (text) => /\d+\.\d+\.\d+/.exec(text ?? '')?.[0];

// ── Local ─────────────────────────────────────────────────────────────────────

function checkNode() {
  const section = 'Node, pnpm y Playwright';
  let engines;
  try {
    engines = readJson(path.join(root, 'package.json')).engines?.node;
  } catch {
    // sin package.json legible, se trata como sin engines
  }
  // Solo ">=X", ">=X.Y" o ">=X.Y.Z"; un rango más complejo sale como no verificable.
  const min = /^>=\s*(\d+(?:\.\d+){0,2})$/.exec(engines?.trim() ?? '')?.[1];
  const current = process.versions.node;
  const atLeast = (version, minimum) => {
    const [a, b] = [version, minimum].map((v) => v.split('.').map(Number));
    const diff = [0, 1, 2].map((i) => (a[i] ?? 0) - (b[i] ?? 0)).find((d) => d !== 0);
    return (diff ?? 0) >= 0;
  };
  if (!min) {
    report('Local', 'Node', 'no verificable', `${current}; engines.node no es ">=X.Y.Z"`, section);
  } else if (atLeast(current, min)) {
    report('Local', 'Node', 'ok', `${current} (engines: ${engines})`, section);
  } else {
    report('Local', 'Node', 'falla', `${current}, y engines pide ${engines}`, section);
  }
}

function checkPnpm() {
  const section = 'Node, pnpm y Playwright';
  let pinned;
  try {
    pinned = /^pnpm@(\d+\.\d+\.\d+)/.exec(
      readJson(path.join(root, 'package.json')).packageManager,
    )?.[1];
  } catch {
    // sin package.json legible, sin versión fijada
  }
  const result = run('pnpm', ['--version'], root);
  if (result.missing) return report('Local', 'pnpm', 'falla', 'no está instalado', section);
  const installed = version(result.stdout);
  if (!pinned) {
    report('Local', 'pnpm', 'no verificable', 'packageManager no fija una versión', section);
  } else if (installed === pinned) {
    report('Local', 'pnpm', 'ok', installed, section);
  } else {
    report(
      'Local',
      'pnpm',
      'falla',
      `${installed ?? 'versión desconocida'}, fijada ${pinned}`,
      section,
    );
  }
}

function checkGitleaks() {
  const section = 'Escáner de secretos (gitleaks)';
  let pinned;
  try {
    const ci = readFileSync(path.join(root, '.github/workflows/ci.yml'), 'utf8');
    pinned = /GITLEAKS_VERSION:\s*['"]?(\d+\.\d+\.\d+)/.exec(ci)?.[1];
  } catch {
    // sin ci.yml, sin versión fijada
  }
  const result = run('gitleaks', ['version'], root);
  if (result.missing) return report('Local', 'gitleaks', 'falla', 'no está instalado', section);
  const installed = version(result.stdout);
  if (!pinned) {
    report('Local', 'gitleaks', 'no verificable', 'ci.yml no fija GITLEAKS_VERSION', section);
  } else if (installed === pinned) {
    report('Local', 'gitleaks', 'ok', installed, section);
  } else {
    const found = installed ?? 'versión desconocida';
    report('Local', 'gitleaks', 'falla', `${found}, fijada ${pinned} en ci.yml`, section);
  }
}

function checkHooksPath() {
  const section = 'Hooks de git';
  const value = git('config', '--get', 'core.hooksPath').stdout?.trim();
  const target = value && path.resolve(root, value);
  if (target && path.relative(path.join(root, '.githooks'), target) === '') {
    report('Local', 'Hooks de git', 'ok', 'core.hooksPath apunta a .githooks', section);
  } else {
    const detail = value ? 'core.hooksPath apunta a otra carpeta' : 'core.hooksPath sin configurar';
    report('Local', 'Hooks de git', 'falla', detail, section);
  }
}

function checkGitignore() {
  const section = 'Ficheros ignorados';
  const samples = [...MUST_IGNORE, ...MUST_TRACK];
  const out = git('check-ignore', '--no-index', '-v', '-n', ...samples).stdout ?? '';
  // Línea: "<fuente>:<línea>:<patrón>\t<ruta>". Solo cuenta un .gitignore del repo, no el global.
  const ignoredByRepo = new Set(
    out
      .split('\n')
      .map((line) => /^(.*?):\d+:(.*)\t(.*)$/.exec(line))
      .filter((m) => m && path.basename(m[1]) === '.gitignore' && !path.isAbsolute(m[1]))
      .filter((m) => !m[2].startsWith('!'))
      .map((m) => m[3]),
  );
  const wrong = [
    ...MUST_IGNORE.filter((file) => !ignoredByRepo.has(file)).map((file) => `${file} sin ignorar`),
    ...MUST_TRACK.filter((file) => ignoredByRepo.has(file)).map((file) => `${file} ignorado`),
  ];
  if (wrong.length) report('Local', '.gitignore', 'falla', wrong.join(', '), section);
  else report('Local', '.gitignore', 'ok', 'claves, .env y ajustes locales ignorados', section);
}

function checkPersonalRules() {
  const section = 'Reglas personales de Claude Code';
  const file = path.join(home, '.claude', 'settings.json');
  if (!existsSync(file)) {
    return report(
      'Local',
      'Reglas personales',
      'falla',
      '~/.claude/settings.json no existe',
      section,
    );
  }
  let deny;
  try {
    deny = readJson(file).permissions?.deny ?? [];
  } catch {
    return report(
      'Local',
      'Reglas personales',
      'no verificable',
      '~/.claude/settings.json no es JSON válido',
      section,
    );
  }
  if (!Array.isArray(deny)) {
    return report(
      'Local',
      'Reglas personales',
      'falla',
      'permissions.deny no es una lista',
      section,
    );
  }
  // Se buscan las reglas tal cual las escribe docs/setup.md; otra forma equivalente sale como falta.
  const missing = PERSONAL_DENY.filter((rule) => !deny.includes(rule));
  if (missing.length) {
    report('Local', 'Reglas personales', 'falla', `faltan en deny: ${missing.join(', ')}`, section);
  } else {
    report('Local', 'Reglas personales', 'ok', 'credenciales de ~ denegadas', section);
  }
}

function checkSkills() {
  const section = 'Skills de terceros';
  let names;
  try {
    names = Object.keys(readJson(path.join(root, 'skills-lock.json')).skills ?? {});
  } catch {
    return report('Local', 'Skills', 'no aplica', 'el repo no tiene skills-lock.json', section);
  }
  const missing = names.filter(
    (name) => !existsSync(path.join(root, '.claude', 'skills', name, 'SKILL.md')),
  );
  if (missing.length) {
    report(
      'Local',
      'Skills',
      'falla',
      `sin enlace en .claude/skills: ${missing.join(', ')}`,
      section,
    );
  } else {
    report('Local', 'Skills', 'ok', `${names.length} de skills-lock.json`, section);
  }
}

// ── GitHub (solo GET) ─────────────────────────────────────────────────────────

function ghGet(route) {
  const result = run('gh', ['api', '--method', 'GET', route], root);
  if (result.missing) return { missing: true };
  let body;
  try {
    body = JSON.parse(result.stdout);
  } catch {
    // gh sin sesión no devuelve JSON
  }
  const httpStatus = Number(/HTTP (\d{3})/.exec(result.stderr)?.[1]) || undefined;
  return { ok: result.status === 0, body, httpStatus };
}

// GitHub responde 403 con este mensaje cuando el plan de la cuenta no incluye la función.
const notInPlan = (res) =>
  res.httpStatus === 403 &&
  /upgrade to github|make this repository public/i.test(res.body?.message ?? '');

function checkGitHub() {
  const group = 'GitHub';
  const checks = [
    ['Secret scanning', 'Secret scanning y push protection'],
    ['Push protection', 'Secret scanning y push protection'],
    ['Token de Actions', 'Token de GitHub Actions'],
    ['Protección de main', 'Protección de main (rulesets)'],
  ];
  const all = (status, detail) =>
    checks.forEach(([name, section]) => report(group, name, status, detail, section));

  const remote = git('remote', 'get-url', 'origin').stdout?.trim() ?? '';
  const match = /github\.com[:/]([^/]+)\/([^/]+?)(?:\.git)?\/?$/.exec(remote);
  if (!match) return all('no verificable', 'origin no es un repo de github.com');
  const repo = `${match[1]}/${match[2]}`;

  const info = ghGet(`repos/${repo}`);
  if (info.missing) return all('no verificable', 'gh no está instalado');
  if (!info.ok) return all('no verificable', 'gh sin sesión o sin acceso al repo');

  const { visibility, owner, security_and_analysis: security } = info.body;
  const personalPrivate = visibility !== 'public' && owner?.type === 'User';
  for (const [name, key] of [
    ['Secret scanning', 'secret_scanning'],
    ['Push protection', 'secret_scanning_push_protection'],
  ]) {
    const section = 'Secret scanning y push protection';
    const status = security?.[key]?.status;
    if (personalPrivate) {
      report(
        group,
        name,
        'no aplica',
        'GitHub no lo ofrece en repos privados de cuentas personales',
        section,
      );
    } else if (status === 'enabled') {
      report(group, name, 'ok', 'activado', section);
    } else if (status && visibility === 'public') {
      report(group, name, 'falla', 'desactivado', section);
    } else if (status) {
      report(
        group,
        name,
        'no verificable',
        'desactivado; en un repo privado depende del plan de la organización',
        section,
      );
    } else {
      report(group, name, 'no verificable', 'hace falta ser admin del repo para verlo', section);
    }
  }

  const workflow = ghGet(`repos/${repo}/actions/permissions/workflow`);
  const tokenSection = 'Token de GitHub Actions';
  if (!workflow.ok) {
    report(
      group,
      'Token de Actions',
      'no verificable',
      'hace falta ser admin del repo para verlo',
      tokenSection,
    );
  } else {
    const problems = [
      workflow.body?.default_workflow_permissions !== 'read' && 'lectura y escritura por defecto',
      workflow.body?.can_approve_pull_request_reviews !== false && 'puede crear y aprobar PRs',
    ].filter(Boolean);
    if (problems.length) {
      report(group, 'Token de Actions', 'falla', problems.join('; '), tokenSection);
    } else {
      report(group, 'Token de Actions', 'ok', 'solo lectura, sin aprobar PRs', tokenSection);
    }
  }

  const rules = ghGet(`repos/${repo}/rules/branches/main`);
  const rulesSection = 'Protección de main (rulesets)';
  if (notInPlan(rules)) {
    report(
      group,
      'Protección de main',
      'no aplica',
      'el plan de la cuenta no incluye rulesets en repos privados',
      rulesSection,
    );
  } else if (!rules.ok || !Array.isArray(rules.body)) {
    report(
      group,
      'Protección de main',
      'no verificable',
      'no se pudieron leer las reglas de main',
      rulesSection,
    );
  } else {
    const wanted = rules.body.filter((rule) =>
      ['non_fast_forward', 'deletion'].includes(rule.type),
    );
    const types = new Set(wanted.map((rule) => rule.type));
    const missing = ['non_fast_forward', 'deletion'].filter((type) => !types.has(type));
    // Una excepción (bypass) deja hacer force push a quien la tenga, p. ej. al propio admin.
    // GitHub solo enseña bypass_actors a quien puede editar el ruleset.
    const rulesets = [...new Set(wanted.map((rule) => rule.ruleset_id))].map((id) =>
      ghGet(`repos/${repo}/rulesets/${id}`),
    );
    if (missing.length) {
      report(
        group,
        'Protección de main',
        'falla',
        `main sin las reglas ${missing.join(', ')}`,
        rulesSection,
      );
    } else if (rulesets.some((ruleset) => ruleset.body?.bypass_actors?.length)) {
      report(
        group,
        'Protección de main',
        'falla',
        'el ruleset tiene excepciones (bypass) que se saltan sus reglas',
        rulesSection,
      );
    } else if (rulesets.some((ruleset) => !Array.isArray(ruleset.body?.bypass_actors))) {
      report(
        group,
        'Protección de main',
        'no verificable',
        'reglas presentes, pero hace falta ser admin para ver sus excepciones',
        rulesSection,
      );
    } else {
      report(
        group,
        'Protección de main',
        'ok',
        'sin force push ni borrado, sin excepciones',
        rulesSection,
      );
    }
  }
}

checkNode();
checkPnpm();
checkGitleaks();
checkHooksPath();
checkGitignore();
checkPersonalRules();
checkSkills();
checkGitHub();

console.log(`Configuración fuera del repo (qué es y cómo se arregla: ${SETUP})`);
for (const group of ['Local', 'GitHub']) {
  console.log(`\n${group}${group === 'GitHub' ? ' (solo lectura, peticiones GET)' : ''}`);
  for (const { name, status, detail, section } of results.filter((r) => r.group === group)) {
    const link = status === 'ok' ? '' : ` → ${SETUP} § ${section}`;
    console.log(`  [${status}] ${name}: ${detail}${link}`);
  }
}
const count = (status) => results.filter((r) => r.status === status).length;
console.log(
  `\nResultado: ${count('ok')} ok · ${count('falla')} falla · ${count('no verificable')} no verificable · ${count('no aplica')} no aplica`,
);
process.exit(count('falla') ? 1 : 0);
