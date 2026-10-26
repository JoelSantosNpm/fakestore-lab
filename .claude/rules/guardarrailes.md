---
paths:
  - '.claude/**'
  - '.githooks/**'
  - '.github/workflows/**'
  - 'eslint.config.js'
  - 'test/claude-hooks.test.ts'
  - 'test/claude-agents.test.ts'
  - 'test/git-hooks.test.ts'
  - 'test/check-setup.test.ts'
  - 'test/check-instructions.test.ts'
  - 'test/fsd-boundaries.test.ts'
---

# Guardarraíles

- Hooks de Claude Code en `.claude/settings.json` (`bash-guard`, `post-edit`, `stop-gate`) y en el
  frontmatter de `repo-reviewer` (`reviewer-readonly`); de git en `.githooks/` (gitleaks en
  pre-commit). Antes de crear o modificar uno, una skill, un subagente o una regla de
  `.claude/rules/`, lee `docs/claude-code.md`.
- La configuración manual está en `docs/setup.md` y la comprueba `/check-setup`.
