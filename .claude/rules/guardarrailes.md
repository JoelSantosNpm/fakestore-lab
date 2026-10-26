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
- `check.sh` funciona con el bash 3.2 de macOS: nada exclusivo de bash 4 (`mapfile`, arrays
  asociativos, `${var,,}`…), y un array que puede quedar vacío se expande como
  `${a[@]+"${a[@]}"}`, porque con `set -u` un `"${a[@]}"` vacío falla antes de bash 4.4. Ejemplo:
  `changed` en `.claude/skills/verify/scripts/check.sh`.
