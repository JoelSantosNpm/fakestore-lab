// @vitest-environment node
// Tests de caja negra de los hooks de Claude Code (.claude/hooks): se lanzan como lo hace el
// harness, con el JSON del evento por stdin, y se comprueba su salida.
import { execFileSync, spawnSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const root = path.resolve(import.meta.dirname, '..');

type HookOutput = {
  decision?: string;
  reason?: string;
  systemMessage?: string;
  hookSpecificOutput?: { permissionDecision?: string; permissionDecisionReason?: string };
};

function runHook(name: string, payload: object, env: Record<string, string>, args: string[] = []) {
  const result = spawnSync(process.execPath, [path.join(root, '.claude/hooks', name), ...args], {
    input: JSON.stringify(payload),
    env: { ...process.env, ...env },
    encoding: 'utf8',
  });
  expect(result.status, result.stderr).toBe(0);
  return (result.stdout ? JSON.parse(result.stdout) : {}) as HookOutput;
}

describe('bash-guard (PreToolUse)', () => {
  const decide = (command: string, branch = 'feature/x') =>
    runHook(
      'bash-guard.mjs',
      { tool_name: 'Bash', tool_input: { command } },
      { CLAUDE_PROJECT_DIR: root, CLAUDE_HOOKS_BRANCH: branch },
    ).hookSpecificOutput?.permissionDecision ?? 'pass';

  it.each([
    ['npm install lodash'],
    ['cd src && npx vitest'],
    ['yarn add zod'],
    ['git push --force origin main'],
    ['git push origin main --force'],
    ['git push origin +main'],
    ['git push --force-with-lease origin main'],
    ['git push origin :main'],
    ['git push --force origin feature/x'],
    ['git commit --no-verify -m wip'],
    ['git -c commit.gpgsign=false commit -m wip'],
    ['rm -rf /'],
    ['rm -rf ./src/'],
    ['rm -fr .'],
    // Escapes por normalización de rutas, comillas, envoltorios y variantes de flags
    ['rm -rf node_modules/../src'],
    ['rm -rf node_modules/../..'],
    ['rm -rf ./'],
    ['rm -rf "src"'],
    ['Remove-Item -Recurse .\\src'],
    ['del -Recurse src'],
    ['git push --force-with-lease origin "main"'],
    ['git push -d origin main'],
    ['git commit -n -m wip'],
    ['git commit --no-gpg-sign -m wip'],
    ['git -c core.hookspath=/dev/null commit -m wip'],
    ['bash -c "npm install"'],
    ["pwsh -Command 'npx vitest'"],
    ['(npm install)'],
    ['echo $(npx foo)'],
    ['/usr/bin/git push --force origin main'],
    // Líneas partidas, sustituciones dentro de comillas, heredocs a una shell, rutas absolutas
    ['git push --force-with-lease origin \\\n  main'],
    ['Remove-Item -Recurse `\n  src'],
    ['git push --force --force-if-includes origin feature/x'],
    ['echo "$(npx foo)"'],
    ['git commit -m "`npm install`"'],
    ['bash <<EOF\nnpm install\nEOF'],
    ['bash <<< "npm install"'],
    [`rm -rf ${root}`],
    ['rm -rf "$HOME"'],
    ['rm -rf ~/projects'],
    ['git -c commit.gpgsign=no commit -m wip'],
    ['git config core.hooksPath /dev/null'],
    // Quitar core.hooksPath también desactiva el pre-commit de .githooks
    ['git config --unset core.hooksPath'],
    ['git config --unset-all core.hookspath'],
    ['git config unset core.hooksPath'],
    ['git config set core.hooksPath /dev/null'],
    ['git config --remove-section core'],
    ['git config set commit.gpgsign false'],
    // master vale como main; comodines entrecomillados o no (el hook no expande, no ejecuta nada)
    ['git push --force origin master'],
    ['git push --force-with-lease origin master'],
    ['git push origin :master'],
    ["rm -rf '*'"],
    ["rm -rf '.*'"],
    ['rm -rf *'],
  ])('deniega `%s`', (command) => {
    expect(decide(command)).toBe('deny');
  });

  it.each([['main'], ['master']])('deniega `git push -f` estando en %s', (branch) => {
    expect(decide('git push -f', branch)).toBe('deny');
  });

  it.each([
    ['git push origin main'],
    ['git push origin HEAD:main'],
    ['git reset --hard HEAD~1'],
    ['git clean -fd'],
    ['git checkout -- .'],
    ['git restore src/app/App.tsx'],
    ['git branch -D old'],
    ['git stash drop'],
    ['rm -rf e2e'],
    ['Remove-Item -Recurse -Force docs'],
    ['rm -rf "my folder"'],
    ['git checkout src/app/App.tsx'],
    ['git switch -f main'],
    [`rm -rf ${path.join(tmpdir(), 'scratch')}`],
    ['git push origin master'],
    ['git push origin HEAD:master'],
  ])('pide confirmación para `%s`', (command) => {
    expect(decide(command)).toBe('ask');
  });

  it.each([
    ['git push', 'main'],
    ['git push -u origin HEAD', 'main'],
    ['git commit -m wip', 'main'],
    ['git push', 'master'],
    ['git commit -m wip', 'master'],
  ])('pide confirmación para `%s` estando en %s', (command, branch) => {
    expect(decide(command, branch)).toBe('ask');
  });

  it.each([
    ['pnpm test'],
    ['pnpm exec eslint .'],
    ['git status && git log --oneline -5'],
    ['git push -u origin feature/x'],
    ['git push --force-with-lease origin feature/x'],
    ['git commit -m wip'],
    ['git commit -m "chore: npm install; git push --force origin main"'],
    ['git commit -m "$(cat <<\'EOF\'\nchore: ni npm ni npx\n\nrm -rf / --no-verify\nEOF\n)"'],
    ['git checkout -b feature/y'],
    ['git restore --staged src/app/App.tsx'],
    ['rm -rf node_modules dist'],
    ['rm -rf node_modules/.cache/claude-hooks'],
    ['rm src/old.ts'],
    ['git checkout main'],
    ['git stash list'],
    ['pwsh -Command "pnpm test"'],
    ['git restore -S src/app/App.tsx'],
    ['git config user.name test'],
    ['git config --get core.hooksPath'],
    ['git config get core.hooksPath'],
    ['git config core.hooksPath'],
    ['git config --unset user.name'],
    [`rm -rf ${path.join(root, 'node_modules', '.cache')}`],
    ['cat <<EOF > notas.txt\nnpm install\nEOF'],
  ])('deja pasar `%s`', (command) => {
    expect(decide(command)).toBe('pass');
  });
});

describe('reviewer-readonly (PreToolUse del subagente repo-reviewer)', () => {
  const decide = (command: string) =>
    runHook('reviewer-readonly.mjs', { tool_name: 'Bash', tool_input: { command } }, {})
      .hookSpecificOutput?.permissionDecision;

  it.each([
    ['git diff abc123'],
    ['git diff HEAD -- src'],
    ['git status --short'],
    ['git log --oneline -5'],
    ['git log --format=%h%x09%an%x09%s HEAD~3..HEAD'],
    ['git show 5db7fd2:src/entities/order/model/schema.ts'],
    ['git merge-base HEAD origin/main'],
    ['git rev-parse --abbrev-ref HEAD'],
    ['git ls-files --others --exclude-standard'],
    ['git symbolic-ref refs/remotes/origin/HEAD'],
    ['git symbolic-ref --short refs/remotes/origin/HEAD'],
    ['git diff --output-indicator-new=+ HEAD'],
    ['git --no-pager log -3'],
    ['git diff @{upstream}...HEAD'],
    ['git log -1 HEAD@{1}'],
    ['git diff main..HEAD -- src'],
    ['git log -- docs/guía.md'],
    ['git diff -U5 --stat=100 HEAD'],
    // Valores que parecen rutas pero son texto o rangos; un valor con O, como argumento aparte
    ['git log -S/products --oneline -1'],
    ['git log -L/judge/,+2:src/main.tsx -1'],
    ['git log --grep=/fix -1'],
    ['git log -S Orden -1'],
    ['git diff --dirstat HEAD'],
    // Largas cuyo nombre empieza como uno de los que leen un fichero
    ['git ls-files -o --exclude=node_modules'],
    ['git ls-files -o --exclude-standard'],
    ['git log --all --exclude=refs/stash -1'],
    // Tras `--` son rutas, no opciones
    ['git log -- -Old.md'],
    ['git log -L :Orden:src/main.tsx -1'],
  ])('aprueba `%s`', (command) => {
    expect(decide(command)).toBe('allow');
  });

  it.each([
    ['git commit -m wip'],
    ['git checkout main'],
    ['git stash'],
    ['git -c core.pager=less diff'],
    ['git diff --output=diff.txt'],
    ['git log --output diff.txt'],
    // La shell quita comillas y `\` y expande llaves: el hook vería otra cosa que git
    ['git diff "--output=src/main.tsx"'],
    ['git diff \\--output=x'],
    ["git diff --'output'=x"],
    ['git symbolic-ref {HEAD,refs/heads/x}'],
    ['git diff HEAD -- src/*.ts'],
    ['git show ~/secreto'],
    ['git symbolic-ref HEAD refs/heads/main'],
    ['git symbolic-ref --delete refs/remotes/origin/HEAD'],
    ['git symbolic-ref -d HEAD'],
    ['git -c core.pager=sh diff'],
    ['git --git-dir=/otro/.git log'],
    ['git -C src diff HEAD'],
    ['git -C /c/Users/otro log -1'],
    // Leer fuera del repo: git diff pasa a --no-index y saltaría el deny de Read(.env)
    ['git diff --no-index /dev/null .env'],
    ['git diff /dev/null .env'],
    ['git diff C:/Users/otro/.ssh/id_rsa .env'],
    ['git log -- ../fuera'],
    // Opciones que abren un fichero: agrupadas, abreviadas (ls-files) o con .env del propio repo
    ['git diff -O/c/Users/otro/.env HEAD'],
    ['git diff -O /c/Users/otro/.env HEAD'],
    ['git diff -RO/c/Users/otro/.env HEAD'],
    ['git diff -pO../fuera HEAD'],
    ['git diff -uO.env HEAD'],
    ['git diff -O.env HEAD'],
    ['git diff --orderfile=/c/Users/otro/.env HEAD'],
    ['git diff --orderfile .env HEAD'],
    ['git ls-files -oiX/c/x'],
    ['git ls-files -uoiX.env'],
    ['git ls-files -oi -X .env'],
    ['git ls-files -oi --exclude-from=.env'],
    ['git ls-files -oi --exclude-f=.env'],
    ['git ls-files --exclude-per-directory=.env'],
    ['git ls-files -oi --exclude-pe=.env'],
    ['git ls-files -oi --exclude-from .env'],
    ['git diff --no-index .env src/main.tsx'],
    ['git rev-parse --resolve-git-dir .env'],
    ['git show HEAD x=~/a'],
    ['git diff {a,b}'],
    ['git diff $(git merge-base HEAD origin/main)'],
    ['git log | head'],
    ['git status && git log'],
    ['git diff > cambios.patch'],
    ['git show HEAD\nrm -rf src'],
    ['pnpm test'],
    ['cat src/main.tsx'],
    ['rm -rf src'],
    [''],
  ])('deniega `%s`', (command) => {
    expect(decide(command)).toBe('deny');
  });

  describe('Read, Grep y Glob: nada del catálogo de casos sembrados', () => {
    // base/ contiene el repo, el catálogo (sembrados/) y otra carpeta de fuera (planes/).
    let base: string;
    let repo: string;
    const read = (tool: string, toolInput: object, catalog = path.join(base, 'sembrados')) =>
      runHook(
        'reviewer-readonly.mjs',
        { tool_name: tool, tool_input: toolInput },
        { CLAUDE_PROJECT_DIR: repo, CLAUDE_SEEDED_CASES_DIR: catalog },
      ).hookSpecificOutput?.permissionDecision ?? 'pass';

    beforeEach(() => {
      base = mkdtempSync(path.join(tmpdir(), 'reviewer-files-'));
      repo = path.join(base, 'repo');
      mkdirSync(path.join(repo, 'src'), { recursive: true });
      mkdirSync(path.join(base, 'sembrados', 'fakestore-lab'), { recursive: true });
      writeFileSync(path.join(base, 'sembrados', 'fakestore-lab', 'casos.md'), '# casos\n');
      mkdirSync(path.join(base, 'planes'));
      writeFileSync(path.join(base, 'planes', 'feature.md'), '# plan\n');
      // Un enlace dentro del repo al catálogo ('junction': en Windows no pide permisos).
      symlinkSync(path.join(base, 'sembrados'), path.join(repo, 'enlace'), 'junction');
    });
    afterEach(() => rmSync(base, { recursive: true, force: true }));

    it.each([
      ['Read', { file_path: 'CLAUDE.md' }],
      ['Read', { file_path: 'src/main.tsx' }],
      ['Read', { file_path: '../planes/feature.md' }],
      ['Grep', { pattern: 'track', path: 'src' }],
      ['Grep', { pattern: 'track' }],
      ['Grep', { pattern: 'plan', path: '../planes' }],
      ['Glob', { pattern: '.claude/rules/**/*.md' }],
      ['Glob', { pattern: '**/*.test.ts', path: 'src' }],
      ['Glob', { pattern: '{src,e2e}/**/*.ts' }],
      ['Glob', { pattern: '../planes/*.md' }],
    ])('deja pasar %s %j', (tool, toolInput) => {
      expect(read(tool, toolInput)).toBe('pass');
    });

    it('deja pasar un plan fuera del repo por ruta absoluta (p. ej. ~/.claude/plans/)', () => {
      expect(read('Read', { file_path: path.join(base, 'planes', 'feature.md') })).toBe('pass');
    });

    it.each([
      ['Read', { file_path: '../sembrados/fakestore-lab/casos.md' }],
      ['Read', { file_path: 'enlace/fakestore-lab/casos.md' }],
      ['Grep', { pattern: 'caso', path: '../sembrados' }],
      ['Grep', { pattern: 'caso', path: '..' }],
      ['Grep', { pattern: 'caso', path: 'enlace' }],
      ['Glob', { pattern: '../sembrados/**' }],
      ['Glob', { pattern: '**/*.md', path: '..' }],
      ['Glob', { pattern: '*.md', path: 'enlace/fakestore-lab' }],
      ['Glob', { pattern: '{../sembrados,src}/**/*.md' }],
      ['Glob', { pattern: 'src/*/../../../sembrados/*.md' }],
    ])('deniega %s %j', (tool, toolInput) => {
      expect(read(tool, toolInput)).toBe('deny');
    });

    it('deniega el catálogo por ruta absoluta y con ~ (su ubicación por defecto)', () => {
      expect(
        read('Read', { file_path: path.join(base, 'sembrados', 'fakestore-lab', 'casos.md') }),
      ).toBe('deny');
      const home = path.join(homedir(), '.claude-seeded-cases');
      expect(
        read('Read', { file_path: '~/.claude-seeded-cases/fakestore-lab/casos.md' }, home),
      ).toBe('deny');
      expect(read('Glob', { pattern: '~/.claude-seeded-cases/**' }, home)).toBe('deny');
      expect(read('Grep', { pattern: 'caso', path: '~' }, home)).toBe('deny');
    });
  });
});

describe('post-edit (PostToolUse)', () => {
  const dir = path.join(root, 'src/entities/cart/model');
  const created: string[] = [];
  const edit = (name: string, content: string) => {
    const file = path.join(dir, `__post-edit-${process.pid}-${name}`);
    writeFileSync(file, content);
    created.push(file);
    const output = runHook(
      'post-edit.mjs',
      { tool_name: 'Write', tool_input: { file_path: file } },
      { CLAUDE_PROJECT_DIR: root },
    );
    return { output, content: readFileSync(file, 'utf8') };
  };

  afterEach(() => {
    for (const file of created.splice(0)) rmSync(file, { force: true });
  });

  it('formatea con Prettier y no dice nada si ESLint pasa', () => {
    const { output, content } = edit('ok.ts', 'export const answer   =  42\n');
    expect(output).toEqual({});
    expect(content).toBe('export const answer = 42;\n');
  }, 60_000);

  it('devuelve el error de ESLint cuando el fichero rompe las capas FSD', () => {
    const { output } = edit('fsd.ts', "import '@/features/add-to-cart';\n");
    expect(output.decision).toBe('block');
    expect(output.reason).toContain('no-restricted-imports');
  }, 60_000);

  it('ignora ficheros fuera del repo o en node_modules', () => {
    for (const file of [path.join(tmpdir(), 'x.ts'), path.join(root, 'node_modules/x/index.ts')]) {
      const output = runHook(
        'post-edit.mjs',
        { tool_name: 'Write', tool_input: { file_path: file } },
        { CLAUDE_PROJECT_DIR: root },
      );
      expect(output).toEqual({});
    }
  });
});

// Cada test lanza el hook hasta 5 veces, y cada lanzamiento hace varias llamadas a git: con el
// límite por defecto (5 s) falla por lentitud en Windows, no por comportamiento.
describe('stop-gate (Stop)', { timeout: 20_000 }, () => {
  let base: string;
  let repo: string;
  let gateLog: string;

  const git = (...args: string[]) => execFileSync('git', args, { cwd: repo });
  const runs = (kind: string) =>
    readFileSync(gateLog, 'utf8')
      .split('\n')
      .filter((line) => line === kind).length;
  const gateRuns = () => runs('gate');
  const env = (gateExit = 0) => ({
    CLAUDE_PROJECT_DIR: repo,
    CLAUDE_HOOKS_STATE_DIR: path.join(base, 'state'),
    CLAUDE_HOOKS_GATE_CMD: `node "${path.join(base, 'gate.mjs')}" gate`,
    CLAUDE_HOOKS_INSTRUCTIONS_CMD: `node "${path.join(base, 'gate.mjs')}" instructions`,
    GATE_LOG: gateLog,
    GATE_EXIT: String(gateExit),
  });
  const stop = (gateExit: number, stopHookActive = false) =>
    runHook(
      'stop-gate.mjs',
      { hook_event_name: 'Stop', stop_hook_active: stopHookActive },
      env(gateExit),
    );
  const promptSubmitted = () =>
    runHook('stop-gate.mjs', { hook_event_name: 'UserPromptSubmit' }, env(), ['--snapshot']);

  beforeEach(() => {
    base = mkdtempSync(path.join(tmpdir(), 'stop-gate-'));
    repo = path.join(base, 'repo');
    gateLog = path.join(base, 'gate.log');
    mkdirSync(repo);
    writeFileSync(gateLog, '');
    // Sustituye a check.sh (gate) y a check-instructions.mjs (instructions): apunta cada ejecución
    // y sale con el código que pida el test.
    writeFileSync(
      path.join(base, 'gate.mjs'),
      "import { appendFileSync } from 'node:fs';\n" +
        'appendFileSync(process.env.GATE_LOG, process.argv[2] + "\\n");\n' +
        "console.log('━━━ vitest: FALLA');\n" +
        'process.exit(Number(process.env.GATE_EXIT));\n',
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

  it('detecta un cambio del mismo tamaño en el mismo segundo que el índice (racy git)', () => {
    // Lo que pasa en CI cuando se reescribe un fichero justo tras el commit: tamaño y mtime (en
    // segundos) coinciden con el índice, y git solo lo relee si el índice no es más nuevo.
    const file = path.join(repo, 'a.ts');
    const index = path.join(repo, '.git', 'index');
    const second = Math.floor(Date.now() / 1000) - 60;
    git('config', 'core.trustctime', 'false');
    utimesSync(file, second, second);
    git('add', 'a.ts');
    utimesSync(index, second, second);
    expect(stop(0)).toEqual({}); // punto de partida: lo commiteado

    writeFileSync(file, 'export const a = 2;\n');
    utimesSync(file, second, second);
    utimesSync(index, second, second);
    expect(stop(1).decision).toBe('block');
  });

  it('con el árbol limpio no ejecuta el gate', () => {
    expect(stop(1)).toEqual({});
    expect(gateRuns()).toBe(0);
  });

  it('no exige arreglar lo que ya estaba en rojo si Claude no cambia nada en el turno', () => {
    writeFileSync(path.join(repo, 'a.ts'), 'export const a = 2;\n'); // trabajo a medias del usuario
    expect(promptSubmitted()).toEqual({});
    expect(stop(1)).toEqual({});
    expect(gateRuns()).toBe(0);

    // En cuanto Claude toca algo en el turno, el gate vuelve a mandar.
    writeFileSync(path.join(repo, 'b.ts'), 'export const b = 1;\n');
    expect(stop(1).decision).toBe('block');
  });

  it('en verde deja parar y no repite el gate mientras el árbol no cambie', () => {
    writeFileSync(path.join(repo, 'a.ts'), 'export const a = 2;\n');
    expect(stop(0)).toEqual({});
    expect(stop(0)).toEqual({});
    expect(gateRuns()).toBe(1);

    writeFileSync(path.join(repo, 'b.ts'), 'export const b = 1;\n');
    expect(stop(0)).toEqual({});
    expect(gateRuns()).toBe(2);
  });

  it('en rojo bloquea con la salida del gate como mucho 3 veces y luego avisa', () => {
    writeFileSync(path.join(repo, 'a.ts'), 'export const a = 2;\n');

    const first = stop(1);
    expect(first.decision).toBe('block');
    expect(first.reason).toContain('intento 1/3');
    expect(first.reason).toContain('vitest: FALLA');
    expect(stop(1, true).reason).toContain('intento 2/3');
    expect(stop(1, true).reason).toContain('intento 3/3');

    const gaveUp = stop(1, true);
    expect(gaveUp.decision).toBeUndefined();
    expect(gaveUp.systemMessage).toContain('Sigue en rojo');

    // Un turno nuevo con el mismo árbol no vuelve a bloquear por lo que ya se avisó…
    expect(stop(1)).toEqual({});
    expect(gateRuns()).toBe(4);
    // …pero si el árbol cambia, el contador empieza de cero.
    writeFileSync(path.join(repo, 'a.ts'), 'export const a = 3;\n');
    expect(stop(1).reason).toContain('intento 1/3');
  });

  it('tras 2 o más fallos que acaban en verde pide una vez valorar la lección para Gotchas', () => {
    writeFileSync(path.join(repo, 'a.ts'), 'export const a = 2;\n');
    expect(stop(1).decision).toBe('block');
    expect(stop(1, true).decision).toBe('block');

    const lesson = stop(0, true);
    expect(lesson.decision).toBe('block');
    expect(lesson.reason).toContain('Gotchas');
    expect(stop(0, true)).toEqual({});
    expect(gateRuns()).toBe(3);
  });

  it('con un solo fallo antes del verde no pregunta por lecciones', () => {
    writeFileSync(path.join(repo, 'a.ts'), 'export const a = 2;\n');
    expect(stop(1).decision).toBe('block');
    expect(stop(0, true)).toEqual({});
  });

  it('no repite el gate si desde el último verde solo cambia documentación', () => {
    writeFileSync(path.join(repo, 'a.ts'), 'export const a = 2;\n');
    expect(stop(0)).toEqual({});
    writeFileSync(path.join(repo, 'NOTES.md'), '# notas\n');
    expect(stop(1)).toEqual({});
    expect(gateRuns()).toBe(1);

    writeFileSync(path.join(repo, 'NOTES.md'), '# notas\n\nmás\n');
    writeFileSync(path.join(repo, 'a.ts'), 'export const a = 3;\n');
    expect(stop(1).decision).toBe('block');
    expect(gateRuns()).toBe(2);
  });

  it('si desde el último verde solo cambian CLAUDE.md o .claude/rules/, solo mide su presupuesto', () => {
    writeFileSync(path.join(repo, 'a.ts'), 'export const a = 2;\n');
    expect(stop(0)).toEqual({});
    expect(gateRuns()).toBe(1);

    writeFileSync(path.join(repo, 'CLAUDE.md'), '# instrucciones\n');
    const red = stop(1);
    expect(red.decision).toBe('block');
    expect(red.reason).toContain('check-instructions.mjs');
    expect(runs('instructions')).toBe(1);

    mkdirSync(path.join(repo, '.claude/rules'), { recursive: true });
    writeFileSync(path.join(repo, '.claude/rules/testing.md'), '# tests\n');
    writeFileSync(path.join(repo, 'NOTES.md'), '# notas\n');
    expect(stop(0, true)).toEqual({});
    expect(runs('instructions')).toBe(2);
    expect(gateRuns()).toBe(1);
  });

  it('si desde el último verde cambia un subagente o un SKILL.md, ejecuta el gate rápido', () => {
    writeFileSync(path.join(repo, 'a.ts'), 'export const a = 2;\n');
    expect(stop(0)).toEqual({});
    expect(gateRuns()).toBe(1);

    mkdirSync(path.join(repo, '.claude/agents'), { recursive: true });
    writeFileSync(path.join(repo, '.claude/agents/revisor.md'), '---\nname: revisor\n---\n');
    expect(stop(1).reason).toContain('El gate rápido');
    expect(stop(0, true)).toEqual({});
    expect(gateRuns()).toBe(3);

    mkdirSync(path.join(repo, '.claude/skills/x'), { recursive: true });
    writeFileSync(path.join(repo, '.claude/skills/x/SKILL.md'), '---\nname: x\n---\n');
    expect(stop(1).reason).toContain('El gate rápido');
    expect(stop(0, true)).toEqual({});
    expect(gateRuns()).toBe(5);

    // Otro .md de la skill sigue siendo documentación.
    writeFileSync(path.join(repo, '.claude/skills/x/referencia.md'), '# referencia\n');
    expect(stop(1)).toEqual({});
    expect(gateRuns()).toBe(5);
    expect(runs('instructions')).toBe(0);
  });

  it('con CLAUDE.md y código cambiados ejecuta el gate rápido completo', () => {
    writeFileSync(path.join(repo, 'a.ts'), 'export const a = 2;\n');
    expect(stop(0)).toEqual({});
    writeFileSync(path.join(repo, 'CLAUDE.md'), '# instrucciones\n');
    writeFileSync(path.join(repo, 'a.ts'), 'export const a = 3;\n');
    expect(stop(1).reason).toContain('El gate rápido');
    expect(gateRuns()).toBe(2);
    expect(runs('instructions')).toBe(0);
  });

  it('commitear a mitad de turno no esquiva el gate, y commitear lo ya verificado no lo repite', () => {
    const commit = () => {
      git('add', '.');
      git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'wip');
    };
    expect(stop(0)).toEqual({}); // primera ejecución: lo commiteado es el punto de partida
    writeFileSync(path.join(repo, 'a.ts'), 'export const a = 2;\n');
    commit();
    expect(stop(1).decision).toBe('block');
    expect(gateRuns()).toBe(1);

    writeFileSync(path.join(repo, 'a.ts'), 'export const a = 3;\n');
    expect(stop(0)).toEqual({});
    commit();
    expect(stop(0)).toEqual({});
    expect(gateRuns()).toBe(2);
  });

  it('avisa una vez de los ficheros basura sin trackear antes de ejecutar el gate', () => {
    writeFileSync(path.join(repo, 'package-lock.json'), '{}');
    writeFileSync(path.join(repo, 'a.ts.orig'), '');
    writeFileSync(path.join(repo, 'scratch.ts'), '');
    writeFileSync(path.join(repo, 'template.json'), '{}');

    const output = stop(0);
    expect(output.decision).toBe('block');
    expect(output.reason).toContain('package-lock.json');
    expect(output.reason).toContain('a.ts.orig');
    expect(output.reason).toContain('scratch.ts');
    expect(output.reason).not.toContain('template.json');
    expect(gateRuns()).toBe(0);

    // Si Claude decide que se quedan, el siguiente Stop pasa al gate.
    expect(stop(0, true)).toEqual({});
    expect(gateRuns()).toBe(1);
  });
});
