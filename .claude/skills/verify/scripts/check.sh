#!/usr/bin/env bash
# Gates de calidad de FakeStore Labs.
#   check.sh        modo rápido: typecheck + eslint y vitest sobre lo que cambia respecto a main
#   check.sh full   los cinco gates de CLAUDE.md (incluye e2e, que construye el build de producción)
# Los dos modos validan además los subagentes y SKILL.md cambiados, y el presupuesto de las
# instrucciones.
# Ejecuta todos los pasos aunque alguno falle, para dar el cuadro completo, y sale con 1 si falla alguno.
# Compatible con el bash 3.2 de macOS: sin mapfile, y un array que puede estar vacío se expande
# como ${a[@]+"${a[@]}"}, porque con set -u "${a[@]}" vacío es "unbound variable" antes de bash 4.4.
set -uo pipefail

# Rutas con caracteres no ASCII tal cual: por defecto (core.quotePath) git las entrecomilla y
# escapa, y no coinciden con las expresiones de abajo, así que el fichero se saltaba el lint.
git() { command git -c core.quotePath=false "$@"; }

cd "$(git rev-parse --show-toplevel)" || exit 2
mode="${1:-fast}"
failed=()

step() {
  local name="$1"
  shift
  echo
  echo "━━━ $name: $*"
  if "$@"; then
    echo "━━━ $name: OK"
  else
    echo "━━━ $name: FALLA (exit $?)"
    failed+=("$name")
  fi
}

# Ficheros cambiados respecto al punto en que la rama sale de main, incluido lo no commiteado.
base="$(git merge-base HEAD origin/main 2>/dev/null || git merge-base HEAD main)"
changed=()
while IFS= read -r file; do
  changed+=("$file")
done < <(
  { git diff --name-only --diff-filter=d "$base"; git ls-files --others --exclude-standard; } | sort -u
)

echo "Modo: $mode · base: $(git log --oneline -1 "$base")"
echo "Ficheros cambiados (${#changed[@]}):"
printf '  %s\n' ${changed[@]+"${changed[@]}"}

# Subagentes y skills propias: su frontmatter declara hooks y herramientas. stop-gate.mjs
# (isComponent) usa los mismos patrones para no tomarlos por documentación: cambiarlos a la vez.
agents_touched=false
skills_touched=false
for file in ${changed[@]+"${changed[@]}"}; do
  [[ "$file" =~ ^\.claude/agents/.+\.md$ ]] && agents_touched=true
  [[ "$file" =~ ^\.claude/skills/[^/]+/SKILL\.md$ ]] && skills_touched=true
done
# Un frontmatter YAML mal formado hace que el subagente o la skill se omita sin aviso. Sin
# --strict en skills: los symlinks de las skills de terceros dan un aviso que lo haría fallar.
# claude plugin validate reconoce los componentes por el nombre de la carpeta (agents/, skills/):
# cualquier otra la trata como plugin y falla por falta de manifest (.claude-plugin/plugin.json).
validate_components() {
  $agents_touched || $skills_touched || return 0
  if ! command -v claude >/dev/null; then
    echo
    echo "AVISO: sin el CLI de claude en el PATH no se validan .claude/agents ni los SKILL.md"
    echo "       (claude plugin validate)."
    return 0
  fi
  if $agents_touched; then step agents claude plugin validate --strict .claude/agents; fi
  if $skills_touched; then step skills claude plugin validate .claude/skills; fi
}

case "$mode" in
  full)
    step typecheck pnpm typecheck
    step lint pnpm lint
    step lint:react pnpm lint:react
    step test pnpm test
    step e2e pnpm e2e
    validate_components
    ;;
  fast)
    lintable=()
    testable=()
    e2e_touched=false
    config_touched=()
    for file in ${changed[@]+"${changed[@]}"}; do
      [[ "$file" =~ \.(ts|tsx|js|mjs|cjs)$ ]] && lintable+=("$file")
      [[ "$file" =~ ^(src|test)/.*\.(ts|tsx)$ ]] && testable+=("$file")
      # Los tests de los hooks los lanzan como proceso, sin importarlos: vitest related no los ve.
      # El de los subagentes comprueba que el hook de su frontmatter exista.
      [[ "$file" =~ ^\.claude/hooks/ ]] && testable+=("test/claude-hooks.test.ts" "test/claude-agents.test.ts")
      [[ "$file" =~ ^\.claude/agents/.+\.md$ ]] && testable+=("test/claude-agents.test.ts")
      [[ "$file" =~ ^\.githooks/ ]] && testable+=("test/git-hooks.test.ts")
      [[ "$file" =~ ^\.claude/skills/verify/scripts/check-instructions\.mjs$ ]] &&
        testable+=("test/check-instructions.test.ts")
      # check-setup lee además las secciones de setup.md, el .gitignore y la versión de ci.yml.
      [[ "$file" =~ ^(\.claude/skills/check-setup/|docs/setup\.md$|\.gitignore$|\.github/workflows/ci\.yml$) ]] &&
        testable+=("test/check-setup.test.ts")
      [[ "$file" =~ ^e2e/|^playwright\.config\.ts$ ]] && e2e_touched=true
      # Afectan a todo el repo: lint y tests sobre lo cambiado no bastan (el setup de Vitest no se
      # importa desde ningún test, así que vitest related tampoco lo ve).
      [[ "$file" =~ ^(eslint\.config\.js|tsconfig.*\.json|vite\.config\.ts|package\.json|pnpm-lock\.yaml|pnpm-workspace\.yaml|src/shared/lib/testing/setup\.ts)$ ]] &&
        config_touched+=("$file")
    done

    step typecheck pnpm typecheck
    if ((${#lintable[@]})); then
      step eslint pnpm exec eslint --max-warnings 0 --no-warn-ignored "${lintable[@]}"
    fi
    if ((${#testable[@]})); then
      step vitest pnpm exec vitest related --run "${testable[@]}"
    fi
    validate_components
    if $e2e_touched; then
      echo
      echo "AVISO: el diff toca e2e/ o playwright.config.ts; el modo rápido no ejecuta Playwright."
      echo "       Ejecuta 'pnpm e2e' o el modo full antes de dar el cambio por bueno."
    fi
    if ((${#config_touched[@]})); then
      echo
      echo "AVISO: el diff toca configuración que afecta a todo el repo (${config_touched[*]});"
      echo "       el modo rápido no basta. Ejecuta el modo full antes de dar el cambio por bueno."
    fi
    ;;
  *)
    echo "Modo desconocido: $mode (usa 'fast' o 'full')" >&2
    exit 2
    ;;
esac

echo
echo "━━━ Señales en el diff (líneas de código añadidas respecto a main)"
code=(-- '*.ts' '*.tsx' '*.js' ':!.claude/')
added="$(
  git diff "$base" -U0 "${code[@]}" |
    awk '/^\+\+\+ b\//{file=substr($0,7)} /^\+[^+]/{print file ": " substr($0,2)}'
  # Los ficheros nuevos sin añadir a git no salen en git diff: se leen enteros.
  git ls-files --others --exclude-standard "${code[@]}" |
    while read -r file; do awk -v file="$file" '{print file ": " $0}' "$file"; done
)"
signal() {
  local label="$1" pattern="$2" hits
  hits="$(grep -E -- "$pattern" <<<"$added" || true)"
  if [[ -n "$hits" ]]; then
    echo "$label:"
    sed 's/^/  /' <<<"$hits"
  fi
}
only="$(grep -E '\b(it|test|describe)\.only\(' <<<"$added" || true)"
if [[ -n "$only" ]]; then
  echo "FALLA — .only deja fuera al resto de la suite:"
  sed 's/^/  /' <<<"$only"
  failed+=(".only")
fi
signal "Tests desactivados o pendientes" '\b(it|test|describe)\.(skip|todo|fixme)\(|\bx(it|describe)\('
signal "Supresiones de lint o tipos" 'eslint-disable|@ts-ignore|@ts-expect-error|@ts-nocheck'
signal "Condición de entorno (¿oculta el DevToolsPanel?)" 'import\.meta\.env\.(PROD|DEV|MODE)|NODE_ENV'
signal "Librería de toasts que no es Sileo" "from ['\"](sonner|react-hot-toast|react-toastify|notistack)['\"]"
added_expects="$(grep -cE '^[^:]*\.(test|spec)\.tsx?: .*\bexpect\(' <<<"$added" || true)"
removed_expects="$(
  git diff "$base" -U0 -- '*.test.ts' '*.test.tsx' '*.spec.ts' | grep -cE '^-[^-].*\bexpect\(' || true
)"
echo "expect() en tests: +$added_expects / -$removed_expects (si se quitan más de los que se añaden, revisar por qué)"

# Presupuesto de CLAUDE.md y .claude/rules/ (lo que Claude carga siempre o por ruta).
echo
echo "━━━ Instrucciones (CLAUDE.md y .claude/rules/)"
node .claude/skills/verify/scripts/check-instructions.mjs || failed+=("instrucciones")

echo
if ((${#failed[@]})); then
  echo "RESULTADO: FALLA (${failed[*]})"
  exit 1
fi
echo "RESULTADO: OK"
