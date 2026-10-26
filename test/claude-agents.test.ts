// @vitest-environment node
// Frontmatter de los subagentes de Claude Code (.claude/agents). `claude plugin validate` detecta
// un YAML mal formado, pero no un matcher roto ni una herramienta de más: con un matcher que no
// cubra Read, el revisor lee sin su hook de solo lectura y Claude Code no avisa.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = path.resolve(import.meta.dirname, '..');
const HOOK = '.claude/hooks/reviewer-readonly.mjs';

const indent = (line: string) => line.length - line.trimStart().length;
const isItem = (line: string) => line.trimStart().startsWith('- ');
const unquote = (value: string) => value.trim().replace(/^(['"])(.*)\1$/, '$2');

// Basta para el frontmatter de estos ficheros (claves de primer nivel y el bloque `hooks`, por
// sangría); no es un parser de YAML. Cada entrada de PreToolUse con su matcher y sus comandos, para
// no emparejar el matcher de una entrada con el comando de otra.
function frontmatter(agent: string) {
  const text = readFileSync(path.join(root, '.claude/agents', `${agent}.md`), 'utf8');
  const lines = (/^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(text)?.[1] ?? '').split(/\r?\n/);
  const tools = lines.find((line) => line.startsWith('tools:'))?.slice('tools:'.length) ?? '';

  const start = lines.findIndex((line) => /^\s+PreToolUse:\s*$/.test(line));
  const body: string[] = [];
  for (const line of start === -1 ? [] : lines.slice(start + 1)) {
    if (line.trim() && indent(line) <= indent(lines[start])) break;
    body.push(line);
  }
  const itemIndent = Math.min(...body.filter(isItem).map(indent));
  const entries: string[] = [];
  for (const line of body) {
    if (isItem(line) && indent(line) === itemIndent) entries.push('');
    if (entries.length) entries[entries.length - 1] += `${line}\n`;
  }

  return {
    tools: tools.split(',').map((tool) => tool.trim()),
    preToolUse: entries.map((entry) => ({
      matcher: /^[\s-]*matcher:[ \t]*(.*)$/m.exec(entry)?.[1],
      commands: [...entry.matchAll(/^[\s-]*command:[ \t]*(.+)$/gm)].map((m) => unquote(m[1])),
    })),
  };
}

// Como Claude Code: sin matcher, vacío o `*` cubre todo; solo letras, dígitos, `_` y `|` es una
// lista exacta; si no, una regex.
function matches(matcher: string | undefined, tool: string) {
  const value = unquote(matcher ?? '');
  if (value === '' || value === '*') return true;
  return /^[\w|]+$/.test(value) ? value.split('|').includes(tool) : new RegExp(value).test(tool);
}

describe('repo-reviewer', () => {
  const agent = frontmatter('repo-reviewer');
  const guards = agent.preToolUse.filter((entry) =>
    entry.commands.some((command) => command.includes(HOOK)),
  );

  it('declara en su PreToolUse el hook reviewer-readonly.mjs, que existe', () => {
    expect(guards).not.toHaveLength(0);
    for (const command of guards
      .flatMap((entry) => entry.commands)
      .filter((c) => c.includes(HOOK))) {
      expect(command).toContain(`$CLAUDE_PROJECT_DIR/${HOOK}`);
    }
    expect(existsSync(path.join(root, HOOK))).toBe(true);
  });

  it.each(['Bash', 'Read', 'Grep', 'Glob'])('el matcher de ese hook cubre %s', (tool) => {
    expect(guards.some((entry) => matches(entry.matcher, tool))).toBe(true);
  });

  it('no tiene herramientas de escritura', () => {
    expect(agent.tools).toEqual(expect.arrayContaining(['Read', 'Grep', 'Glob', 'Bash']));
    for (const tool of ['Write', 'Edit', 'MultiEdit', 'NotebookEdit']) {
      expect(agent.tools).not.toContain(tool);
    }
  });
});
