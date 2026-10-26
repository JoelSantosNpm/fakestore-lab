// @vitest-environment node
// Tests de caja negra de check-instructions.mjs (skill verify): el script corre sobre un repo
// temporal con su CLAUDE.md, sus reglas de .claude/rules/ y los ficheros que deben cubrir sus globs.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const root = path.resolve(import.meta.dirname, '..');
const script = path.join(root, '.claude/skills/verify/scripts/check-instructions.mjs');

const lines = (count: number) => 'línea\n'.repeat(count);
const rule = (paths: string[], bodyLines: number) =>
  `---\npaths:\n${paths.map((glob) => `  - '${glob}'\n`).join('')}---\n` +
  lines(bodyLines - paths.length - 3);

describe('check-instructions', { timeout: 20_000 }, () => {
  let repo: string;

  const write = (file: string, content: string) => {
    mkdirSync(path.dirname(path.join(repo, file)), { recursive: true });
    writeFileSync(path.join(repo, file), content);
  };
  const run = (cwd = repo) => {
    const result = spawnSync(process.execPath, [script], { cwd, encoding: 'utf8' });
    return { status: result.status, output: `${result.stdout}${result.stderr}` };
  };
  // Un CLAUDE.md de n líneas cuya sección "Reglas por ruta" nombra las reglas dadas.
  const claudeMd = (count: number, rules: string[]) =>
    write(
      'CLAUDE.md',
      '**Reglas por ruta**\n' +
        rules.map((r) => `- \`${r}\`\n`).join('') +
        lines(count - rules.length - 1),
    );

  beforeEach(() => {
    repo = mkdtempSync(path.join(tmpdir(), 'check-instructions-'));
    execFileSync('git', ['init', '-q'], { cwd: repo });
    write('src/entities/cart/model/store.ts', '');
    write('src/shared/api/fetch-json.ts', '');
    write('src/widgets/grid/ui/Grid.tsx', '');
  });
  afterEach(() => rmSync(repo, { recursive: true, force: true }));

  it('pasa con lo que se carga siempre en 200 líneas y una regla con paths de 60', () => {
    claudeMd(200, ['.claude/rules/estado.md']);
    write('.claude/rules/estado.md', rule(['src/**/model/**'], 60));
    const { status, output } = run();
    expect(output).toContain('Se carga siempre: 200/200 líneas');
    expect(output).toContain('.claude/rules/estado.md: 60/60 líneas, 1 globs');
    expect(status).toBe(0);
  });

  it('suma a CLAUDE.md las reglas sin paths y falla si pasan de 200', () => {
    claudeMd(150, ['.claude/rules/siempre.md']);
    write('.claude/rules/siempre.md', lines(51));
    const { status, output } = run();
    expect(output).toContain(
      'Se carga siempre: 201/200 líneas (CLAUDE.md 150 + .claude/rules/siempre.md 51)',
    );
    expect(output).toMatch(/FALLA — Lo que se carga siempre suma 201 líneas/);
    expect(status).toBe(1);
  });

  it('falla si una regla con paths pasa de 60 líneas', () => {
    claudeMd(10, ['.claude/rules/estado.md']);
    write('.claude/rules/estado.md', rule(['src/**/model/**'], 61));
    const { status, output } = run();
    expect(output).toContain('FALLA — .claude/rules/estado.md tiene 61 líneas (máximo 60');
    expect(status).toBe(1);
  });

  it('falla si un glob no coincide con ningún fichero, aunque los demás sí', () => {
    claudeMd(10, ['.claude/rules/estado.md']);
    write('.claude/rules/estado.md', rule(['src/**/model/**', 'src/features/**'], 20));
    const { status, output } = run();
    expect(output).toContain('el glob src/features/** no coincide con ningún fichero del repo');
    expect(output).not.toContain('el glob src/**/model/**');
    expect(status).toBe(1);
  });

  it('entiende llaves, ** sin directorios intermedios y la forma separada por comas', () => {
    claudeMd(10, ['.claude/rules/a.md', '.claude/rules/b.md']);
    write('.claude/rules/a.md', rule(['src/**/*.{ts,tsx}', 'src/**/api/**'], 20));
    write(
      '.claude/rules/b.md',
      "---\npaths: 'src/widgets/*/ui/*.{tsx,jsx}, src/**/store.ts'\n---\n# b\n",
    );
    const { status, output } = run();
    expect(output).toContain('.claude/rules/b.md: 4/60 líneas, 2 globs');
    expect(output).not.toContain('FALLA');
    expect(status).toBe(0);
  });

  it('no cuenta un fichero ignorado por git como coincidencia', () => {
    write('.gitignore', 'secret/\n');
    write('secret/notes.md', '');
    claudeMd(10, ['.claude/rules/secretos.md']);
    write('.claude/rules/secretos.md', rule(['secret/**'], 10));
    const { status, output } = run();
    expect(output).toContain('el glob secret/** no coincide');
    expect(status).toBe(1);
  });

  it('falla si una regla, también en un subdirectorio, no está en el índice de CLAUDE.md', () => {
    claudeMd(10, []);
    write('.claude/rules/front/ui.md', rule(['src/widgets/**'], 10));
    const { status, output } = run();
    expect(output).toContain('.claude/rules/front/ui.md no está en el índice "Reglas por ruta"');
    expect(status).toBe(1);
  });

  it('falla con un frontmatter sin cerrar, paths vacío o un glob no válido', () => {
    claudeMd(10, ['.claude/rules/a.md', '.claude/rules/b.md', '.claude/rules/c.md']);
    write('.claude/rules/a.md', "---\npaths:\n  - 'src/**'\n# sin cierre\n");
    write('.claude/rules/b.md', '---\npaths:\n---\n# vacía\n');
    write('.claude/rules/c.md', rule(['src/[model/**'], 10));
    const { status, output } = run();
    expect(output).toContain('.claude/rules/a.md: frontmatter sin cerrar');
    expect(output).toContain('.claude/rules/b.md: `paths` sin ningún glob');
    expect(output).toContain('.claude/rules/c.md: glob no válido: src/[model/**');
    expect(status).toBe(1);
  });

  it('da el mismo resultado ejecutado desde un subdirectorio', () => {
    claudeMd(10, ['.claude/rules/estado.md']);
    write('.claude/rules/estado.md', rule(['src/**/model/**'], 10));
    const { status, output } = run(path.join(repo, 'src'));
    expect(output).not.toContain('FALLA');
    expect(status).toBe(0);
  });

  it('casa globs con rutas no ASCII', () => {
    write('src/x/café.ts', '');
    claudeMd(10, ['.claude/rules/x.md']);
    write('.claude/rules/x.md', rule(['src/x/caf*.ts'], 10));
    const { status, output } = run();
    expect(output).not.toContain('FALLA');
    expect(status).toBe(0);
  });

  it('acepta una lista sin sangría, comentarios y un BOM al principio', () => {
    claudeMd(10, ['.claude/rules/a.md', '.claude/rules/b.md']);
    write('.claude/rules/a.md', "\uFEFF---\npaths: # dónde aplica\n- 'src/**/model/**' # estado\n---\n");
    write('.claude/rules/b.md', "---\npaths: ['src/**/api/**', 'src/widgets/**'] # dos\n---\n");
    const { status, output } = run();
    expect(output).toContain('.claude/rules/a.md: 4/60 líneas, 1 globs');
    expect(output).toContain('.claude/rules/b.md: 3/60 líneas, 2 globs');
    expect(output).not.toContain('FALLA');
    expect(status).toBe(0);
  });

  it('solo cuenta como indexada una regla nombrada en la sección "Reglas por ruta"', () => {
    write(
      'CLAUDE.md',
      '# CLAUDE.md\n\nLa tabla está en `.claude/rules/estado.md`.\n\n**Reglas por ruta**\n\n- nada\n',
    );
    write('.claude/rules/estado.md', rule(['src/**/model/**'], 10));
    const { status, output } = run();
    expect(output).toContain('.claude/rules/estado.md no está en el índice');
    expect(status).toBe(1);
  });

  it('falla si el índice nombra una regla que no existe', () => {
    claudeMd(10, ['.claude/rules/estado.md', '.claude/rules/borrada.md']);
    write('.claude/rules/estado.md', rule(['src/**/model/**'], 10));
    const { status, output } = run();
    expect(output).toContain('nombra .claude/rules/borrada.md, que no existe');
    expect(status).toBe(1);
  });

  it('falla si no hay CLAUDE.md', () => {
    const { status, output } = run();
    expect(output).toContain('FALLA — no existe CLAUDE.md');
    expect(status).toBe(1);
  });
});
