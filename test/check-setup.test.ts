// @vitest-environment node
// Tests de caja negra de .claude/skills/check-setup: el script corre sobre un repo temporal con gh,
// gitleaks y pnpm falsos (CHECK_SETUP_BIN_DIR) y una carpeta personal falsa (CHECK_SETUP_HOME).
// El gh falso apunta cada llamada y, en los errores, intenta filtrar el token del entorno.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const root = path.resolve(import.meta.dirname, '..');
const script = path.join(root, '.claude/skills/check-setup/scripts/check-setup.mjs');
const setupSections = new Set(
  readFileSync(path.join(root, 'docs/setup.md'), 'utf8')
    .split('\n')
    .filter((line) => line.startsWith('## '))
    .map((line) => line.slice(3).trim()),
);
// Marca que hace de token: si aparece en la salida, el script ha filtrado algo. No tiene forma de
// token real a propósito, para que gitleaks no la tome por un secreto.
const MARKER = 'marca-de-prueba-que-nunca-debe-salir';

type GhResponse = { status: number; body: unknown };

const PERSONAL_DENY = [
  'Read(~/.ssh/**)',
  'Read(~/.aws/**)',
  'Read(~/.config/gh/**)',
  'Read(~/.npmrc)',
  'Read(~/.git-credentials)',
];

const publicRepo = {
  'repos/acme/shop': {
    status: 200,
    body: {
      visibility: 'public',
      owner: { type: 'Organization' },
      security_and_analysis: {
        secret_scanning: { status: 'enabled' },
        secret_scanning_push_protection: { status: 'enabled' },
      },
    },
  },
  'repos/acme/shop/actions/permissions/workflow': {
    status: 200,
    body: { default_workflow_permissions: 'read', can_approve_pull_request_reviews: false },
  },
  'repos/acme/shop/rules/branches/main': {
    status: 200,
    body: [
      { type: 'deletion', ruleset_id: 7 },
      { type: 'non_fast_forward', ruleset_id: 7 },
      { type: 'pull_request', ruleset_id: 7 },
    ],
  },
  'repos/acme/shop/rulesets/7': { status: 200, body: { id: 7, bypass_actors: [] } },
} satisfies Record<string, GhResponse>;

describe('check-setup', { timeout: 20_000 }, () => {
  let base: string;
  let repo: string;
  let bin: string;
  let home: string;
  let ghLog: string;

  const git = (...args: string[]) => execFileSync('git', args, { cwd: repo, encoding: 'utf8' });

  function install(tools: { gh?: Record<string, GhResponse>; gitleaks?: string; pnpm?: string }) {
    if (tools.gh) {
      writeFileSync(path.join(base, 'gh.json'), JSON.stringify(tools.gh));
      writeFileSync(
        path.join(bin, 'gh.mjs'),
        "import { appendFileSync, readFileSync } from 'node:fs';\n" +
          'const args = process.argv.slice(2);\n' +
          'appendFileSync(process.env.GH_LOG, JSON.stringify(args) + "\\n");\n' +
          'const res = JSON.parse(readFileSync(process.env.GH_FIXTURE, "utf8"))[args.at(-1)]\n' +
          '  ?? { status: 404, body: { message: "Not Found " + process.env.GH_TOKEN } };\n' +
          'console.log(JSON.stringify(res.body));\n' +
          'if (res.status >= 400) {\n' +
          '  console.error(`gh: ${res.body.message} token=${process.env.GH_TOKEN} (HTTP ${res.status})`);\n' +
          '  process.exit(1);\n' +
          '}\n',
      );
    }
    for (const tool of ['gitleaks', 'pnpm'] as const) {
      const output = tools[tool];
      if (output !== undefined) {
        writeFileSync(path.join(bin, `${tool}.mjs`), `console.log(${JSON.stringify(output)});\n`);
      }
    }
  }

  function configure({ hooks = true, personal = PERSONAL_DENY, skill = true } = {}) {
    if (hooks) git('config', 'core.hooksPath', '.githooks');
    if (personal) {
      writeFileSync(
        path.join(home, '.claude', 'settings.json'),
        JSON.stringify({ permissions: { deny: personal }, env: { GH_TOKEN: MARKER } }),
      );
    }
    if (skill) {
      mkdirSync(path.join(repo, '.claude/skills/fsd'), { recursive: true });
      writeFileSync(path.join(repo, '.claude/skills/fsd/SKILL.md'), '# fsd\n');
    }
  }

  function state() {
    return {
      config: git('config', '--local', '--list'),
      status: git('status', '--porcelain', '--ignored'),
      personal: (() => {
        try {
          return readFileSync(path.join(home, '.claude', 'settings.json'), 'utf8');
        } catch {
          return null;
        }
      })(),
    };
  }

  function checkSetup() {
    const before = state();
    const result = spawnSync(process.execPath, [script], {
      cwd: repo,
      encoding: 'utf8',
      env: {
        ...process.env,
        CHECK_SETUP_BIN_DIR: bin,
        CHECK_SETUP_HOME: home,
        GH_LOG: ghLog,
        GH_FIXTURE: path.join(base, 'gh.json'),
        GH_TOKEN: MARKER,
      },
    });
    // Nunca cambia configuración ni deja ficheros, y nunca imprime el token.
    expect(state()).toEqual(before);
    expect(result.stdout + result.stderr).not.toContain(MARKER);
    const lines = result.stdout.split('\n');
    const status = (name: string) =>
      /^\s+\[([^\]]+)\]/.exec(lines.find((line) => line.includes(`] ${name}:`)) ?? '')?.[1];
    return { code: result.status, stdout: result.stdout, status };
  }

  beforeEach(() => {
    base = mkdtempSync(path.join(tmpdir(), 'check-setup-'));
    repo = path.join(base, 'repo');
    bin = path.join(base, 'bin');
    home = path.join(base, 'home');
    ghLog = path.join(base, 'gh.log');
    for (const dir of [
      repo,
      bin,
      path.join(home, '.claude'),
      path.join(repo, '.github/workflows'),
    ]) {
      mkdirSync(dir, { recursive: true });
    }
    writeFileSync(ghLog, '');
    writeFileSync(path.join(repo, '.gitignore'), readFileSync(path.join(root, '.gitignore')));
    writeFileSync(
      path.join(repo, 'package.json'),
      JSON.stringify({ packageManager: 'pnpm@10.29.3', engines: { node: '>=20' } }),
    );
    writeFileSync(
      path.join(repo, '.github/workflows/ci.yml'),
      'env:\n  GITLEAKS_VERSION: 8.30.1\n',
    );
    writeFileSync(path.join(repo, 'skills-lock.json'), JSON.stringify({ skills: { fsd: {} } }));
    git('init', '-q');
    git('remote', 'add', 'origin', 'https://github.com/acme/shop.git');
  });

  afterEach(() => {
    // A GitHub solo le llegan peticiones GET.
    const calls = readFileSync(ghLog, 'utf8').split('\n').filter(Boolean);
    for (const call of calls) {
      const args = JSON.parse(call) as string[];
      expect(args.slice(0, 3)).toEqual(['api', '--method', 'GET']);
      expect(args).toHaveLength(4);
      expect(args[3]).not.toMatch(/^-/);
    }
    rmSync(base, { recursive: true, force: true });
  });

  it('con todo configurado en un repo público, todo ok', () => {
    install({ gh: publicRepo, gitleaks: '8.30.1', pnpm: '10.29.3' });
    configure();
    const { code, stdout } = checkSetup();
    expect(stdout).not.toMatch(/\[(falla|no verificable|no aplica)\]/);
    expect(stdout).toContain('Resultado: 11 ok');
    expect(code).toBe(0);
  });

  it('en un repo privado de cuenta personal, secret scanning y rulesets no aplican', () => {
    install({
      gh: {
        'repos/acme/shop': {
          status: 200,
          body: { visibility: 'private', owner: { type: 'User' }, security_and_analysis: null },
        },
        'repos/acme/shop/actions/permissions/workflow': {
          status: 200,
          body: { default_workflow_permissions: 'read', can_approve_pull_request_reviews: false },
        },
        'repos/acme/shop/rules/branches/main': {
          status: 403,
          body: {
            message: 'Upgrade to GitHub Pro or make this repository public to enable this feature.',
          },
        },
      },
      gitleaks: '8.30.1',
      pnpm: '10.29.3',
    });
    configure();
    const { code, status } = checkSetup();
    expect(status('Secret scanning')).toBe('no aplica');
    expect(status('Push protection')).toBe('no aplica');
    expect(status('Protección de main')).toBe('no aplica');
    expect(status('Token de Actions')).toBe('ok');
    expect(code).toBe(0);
  });

  it('sin permisos de admin marca no verificable en vez de fallar', () => {
    install({
      gh: {
        ...publicRepo,
        'repos/acme/shop': {
          status: 200,
          body: { visibility: 'public', owner: { type: 'Organization' } },
        },
        'repos/acme/shop/actions/permissions/workflow': {
          status: 403,
          body: { message: 'Must have admin rights to Repository.' },
        },
        // Sin permiso de escritura sobre el ruleset, GitHub no devuelve bypass_actors.
        'repos/acme/shop/rulesets/7': { status: 200, body: { id: 7 } },
      },
      gitleaks: '8.30.1',
      pnpm: '10.29.3',
    });
    configure();
    const { code, status } = checkSetup();
    expect(status('Secret scanning')).toBe('no verificable');
    expect(status('Push protection')).toBe('no verificable');
    expect(status('Token de Actions')).toBe('no verificable');
    expect(status('Protección de main')).toBe('no verificable');
    expect(code).toBe(0);
  });

  it('falla si el ruleset de main tiene excepciones (bypass)', () => {
    install({
      gh: {
        ...publicRepo,
        'repos/acme/shop/rulesets/7': {
          status: 200,
          body: { id: 7, bypass_actors: [{ actor_type: 'RepositoryRole', bypass_mode: 'always' }] },
        },
      },
      gitleaks: '8.30.1',
      pnpm: '10.29.3',
    });
    configure();
    const { code, status } = checkSetup();
    expect(status('Protección de main')).toBe('falla');
    expect(code).toBe(1);
  });

  it('una versión de Node por debajo de engines o un deny que no es lista fallan sin romper el informe', () => {
    install({ gh: publicRepo, gitleaks: '8.30.1', pnpm: '10.29.3' });
    configure();
    writeFileSync(
      path.join(repo, 'package.json'),
      JSON.stringify({
        packageManager: 'pnpm@10.29.3',
        // Misma versión mayor y una menor por encima: comparar solo la mayor daría ok.
        engines: {
          node: `>=${process.versions.node.split('.')[0]}.${Number(process.versions.node.split('.')[1]) + 1}.0`,
        },
      }),
    );
    writeFileSync(
      path.join(home, '.claude', 'settings.json'),
      JSON.stringify({ permissions: { deny: {} } }),
    );
    const { code, stdout, status } = checkSetup();
    expect(status('Node')).toBe('falla');
    expect(status('Reglas personales')).toBe('falla');
    expect(stdout).toContain('permissions.deny no es una lista');
    expect(stdout).toContain('Resultado:');
    expect(code).toBe(1);
  });

  it('sin nada instalado ni configurado falla, y remite a secciones que existen en docs/setup.md', () => {
    configure({ hooks: false, personal: [], skill: false });
    const { code, stdout, status } = checkSetup();
    for (const name of ['pnpm', 'gitleaks', 'Hooks de git', 'Reglas personales', 'Skills']) {
      expect(status(name), name).toBe('falla');
    }
    for (const name of [
      'Secret scanning',
      'Push protection',
      'Token de Actions',
      'Protección de main',
    ]) {
      expect(status(name), name).toBe('no verificable');
    }
    expect(stdout).toContain('gh no está instalado');
    const sections = [...stdout.matchAll(/§ (.+)$/gm)].map((m) => m[1]);
    expect(sections.length).toBeGreaterThan(0);
    for (const section of sections) expect(setupSections, section).toContain(section);
    expect(code).toBe(1);
  });

  it('gh sin sesión: GitHub no verificable, sin imprimir lo que devuelve gh', () => {
    install({ gh: {}, gitleaks: '8.30.1', pnpm: '10.29.3' });
    configure();
    const { code, stdout, status } = checkSetup();
    expect(status('Secret scanning')).toBe('no verificable');
    expect(stdout).toContain('gh sin sesión o sin acceso al repo');
    expect(stdout).not.toContain('Not Found');
    expect(code).toBe(0);
  });

  it('detecta versiones distintas de las fijadas, un .gitignore incompleto y hooks en otra carpeta', () => {
    install({ gh: publicRepo, gitleaks: 'v8.18.0', pnpm: '9.0.0' });
    configure({ hooks: false });
    git('config', 'core.hooksPath', '/dev/null');
    writeFileSync(path.join(repo, '.gitignore'), '.env\n');
    const { code, stdout, status } = checkSetup();
    expect(status('gitleaks')).toBe('falla');
    expect(stdout).toContain('8.18.0, fijada 8.30.1');
    expect(status('pnpm')).toBe('falla');
    expect(status('Hooks de git')).toBe('falla');
    expect(status('.gitignore')).toBe('falla');
    expect(stdout).toContain('cert.pem sin ignorar');
    expect(code).toBe(1);
  });

  it('falla si el token de Actions escribe por defecto o puede aprobar PRs', () => {
    install({
      gh: {
        ...publicRepo,
        'repos/acme/shop/actions/permissions/workflow': {
          status: 200,
          body: { default_workflow_permissions: 'write', can_approve_pull_request_reviews: true },
        },
      },
      gitleaks: '8.30.1',
      pnpm: '10.29.3',
    });
    configure();
    const { code, stdout, status } = checkSetup();
    expect(status('Token de Actions')).toBe('falla');
    expect(stdout).toContain('lectura y escritura por defecto; puede crear y aprobar PRs');
    expect(code).toBe(1);
  });
});
