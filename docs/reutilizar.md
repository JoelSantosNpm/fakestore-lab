# Reutilizar la infraestructura de Claude Code

Cómo llevar a un proyecto nuevo los hooks, el subagente, las skills, los permisos y el escaneo de
secretos de este repo. No hay plugin: reutilizar es copiar ficheros y adaptarlos. Para qué sirve
cada pieza está en [`docs/claude-code.md`](./claude-code.md); aquí, solo el proceso.

`ORIGEN` es la raíz de este repo y `DESTINO` la del proyecto nuevo.

## Requisitos del destino

- **Git con al menos un commit en la rama principal.** `check.sh` calcula lo cambiado desde
  `git merge-base HEAD origin/main` (o `main`): sin ese commit, falla.
- **Node ≥ 20**: los hooks y los scripts son `.mjs`.
- **bash** para `check.sh`: en Windows, el de Git Bash. En macOS debería valer el `/bin/bash` 3.2,
  pero solo se ha probado bash 3.2 en Linux (sección 6).
- **ESLint (flat config) y Prettier** en `devDependencies`: `post-edit` los lanza desde
  `node_modules`. Sin Prettier no formatea, y no avisa; sin ESLint, falla pidiendo un
  `pnpm install` que no lo arregla. El template actual de `create-vite` trae oxlint en vez de
  ESLint: o se instala ESLint, o se adaptan `post-edit` y `check.sh` al otro linter (sección 2).
- **Vitest**: los tests de los guardarraíles son de Vitest.
- **`packageManager` y `engines.node`** en `package.json`: `pnpm/action-setup` de CI toma la
  versión de pnpm de ahí, y `check-setup` compara con ellos (sin `packageManager`, marca pnpm como
  "no verificable"). Con pnpm: `pnpm pkg set packageManager=pnpm@<versión> engines.node=">=20"`.
- **Scripts de los gates** en `package.json`. Como mínimo `typecheck`, `lint` y `test`.

## 1. Qué se copia

| Pieza                                                                                                                 | Decisión                   | Motivo                                                                                                                   | Qué es                                                                                   |
| --------------------------------------------------------------------------------------------------------------------- | -------------------------- | ------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| `.githooks/pre-commit`                                                                                                | Tal cual                   | No nombra nada del proyecto; remite a `docs/setup.md`                                                                    | [gitleaks](./claude-code.md#gitleaks--secretos-antes-de-cada-commit-y-en-ci)             |
| `.gitattributes`                                                                                                      | Tal cual                   | LF en `*.sh` y `.githooks/*`, sea cual sea el proyecto                                                                   | [Añadir o cambiar un hook](./claude-code.md#añadir-o-cambiar-un-hook)                    |
| `.claude/hooks/reviewer-readonly.mjs`                                                                                 | Tal cual                   | Solo conoce git y `~/.claude-seeded-cases`, común a todos los proyectos                                                  | [repo-reviewer](./claude-code.md#repo-reviewer--revisión-de-las-reglas-propias-del-repo) |
| `.claude/hooks/stop-gate.mjs`                                                                                         | Tal cual con pnpm          | Solo nombra `pnpm-lock.yaml` y la ruta de `check.sh`                                                                     | [stop-gate](./claude-code.md#stop-gate--al-terminar-el-turno)                            |
| `.claude/skills/verify/scripts/check-instructions.mjs`                                                                | Tal cual                   | Lee `CLAUDE.md` y `.claude/rules/`; los límites son los de la documentación de Claude Code                               | [Instrucciones](./claude-code.md#instrucciones-claudemd-y-reglas-por-ruta)               |
| `.claude/skills/check-setup/`                                                                                         | Tal cual con pnpm y `main` | Compara pnpm con `packageManager` y mira el ruleset de `main`; lo demás sale de `ci.yml`, `.gitignore` y `docs/setup.md` | [Skills](./claude-code.md#skills)                                                        |
| `test/claude-agents.test.ts`, `test/git-hooks.test.ts`, `test/check-instructions.test.ts`, `test/check-setup.test.ts` | Tal cual                   | Trabajan sobre repos temporales o sobre los ficheros copiados                                                            | [Añadir una skill con script](./claude-code.md#añadir-una-skill-con-script)              |
| `.claude/hooks/bash-guard.mjs`                                                                                        | Adaptar                    | Gestor de paquetes, ramas protegidas y rutas críticas (con pnpm, `main` y `src/`, tal cual)                              | [bash-guard](./claude-code.md#bash-guard--antes-de-cada-comando-de-shell)                |
| `.claude/hooks/post-edit.mjs`                                                                                         | Adaptar                    | Extensiones, carpetas generadas y linter                                                                                 | [post-edit](./claude-code.md#post-edit--después-de-cada-edición)                         |
| `.claude/settings.json`                                                                                               | Adaptar                    | Lockfile y lista de guardarraíles que piden confirmación                                                                 | [permissions](./claude-code.md#permissions--ficheros-protegidos)                         |
| `.claude/agents/repo-reviewer.md`                                                                                     | Adaptar                    | Nombra FSD, su skill y `docs/SPEC.md`                                                                                    | [repo-reviewer](./claude-code.md#repo-reviewer--revisión-de-las-reglas-propias-del-repo) |
| `.claude/skills/verify/SKILL.md` y `scripts/check.sh`                                                                 | Adaptar                    | Gates, señales del diff y reglas del proyecto                                                                            | [stop-gate](./claude-code.md#stop-gate--al-terminar-el-turno)                            |
| `test/claude-hooks.test.ts`                                                                                           | Adaptar                    | Casos con rutas, imports y gestor de FakeStore                                                                           | [Añadir o cambiar un hook](./claude-code.md#añadir-o-cambiar-un-hook)                    |
| `.gitignore` (secciones)                                                                                              | Adaptar                    | Lista las skills propias                                                                                                 | [Skills](./claude-code.md#skills)                                                        |
| `eslint.config.js` (bloques de `.claude/`)                                                                            | Adaptar                    | Solo los ignorados y el bloque de scripts Node; el resto es del proyecto                                                 | [Añadir una skill con script](./claude-code.md#añadir-una-skill-con-script)              |
| `.github/workflows/ci.yml`                                                                                            | Adaptar                    | El job `secrets` va tal cual; `quality` y `e2e`, según los gates                                                         | [gitleaks](./claude-code.md#gitleaks--secretos-antes-de-cada-commit-y-en-ci)             |
| `.claude/rules/guardarrailes.md`                                                                                      | Adaptar                    | Sus `paths` nombran los tests de los guardarraíles                                                                       | [Instrucciones](./claude-code.md#instrucciones-claudemd-y-reglas-por-ruta)               |
| `docs/setup.md`, `docs/claude-code.md`                                                                                | Adaptar                    | Los citan los hooks, la skill y el revisor; describen la configuración de FakeStore                                      | [Instrucciones frente a hooks](./claude-code.md#instrucciones-frente-a-hooks)            |
| `CLAUDE.md`                                                                                                           | Plantilla (§ 3)            | Otras piezas leen secciones concretas por su nombre                                                                      | [Instrucciones](./claude-code.md#instrucciones-claudemd-y-reglas-por-ruta)               |
| `pnpm-workspace.yaml`                                                                                                 | A mano, opcional           | Vale para cualquier proyecto pnpm, salvo la excepción de `sileo` (política: `docs/SPEC.md` § 5)                          | [permissions](./claude-code.md#permissions--ficheros-protegidos)                         |
| `.claude/rules/datos-y-estado.md`, `analytics.md`, `testing.md`                                                       | No copiar                  | Convenciones de FakeStore                                                                                                | [Instrucciones](./claude-code.md#instrucciones-claudemd-y-reglas-por-ruta)               |
| `test/fsd-boundaries.test.ts` y `fsdBoundaries` de `eslint.config.js`                                                 | No copiar                  | Solo si el destino también usa Feature-Sliced Design, y entonces se adaptan las capas                                    | [post-edit](./claude-code.md#post-edit--después-de-cada-edición)                         |
| `docs/SPEC.md`                                                                                                        | No copiar                  | Es la spec de FakeStore; el destino usa la suya                                                                          | [repo-reviewer](./claude-code.md#repo-reviewer--revisión-de-las-reglas-propias-del-repo) |
| `skills-lock.json`, `.agents/`, symlinks de `.claude/skills/`                                                         | No copiar                  | Se instalan las skills de terceros que necesite el destino                                                               | [Skills](./claude-code.md#skills)                                                        |
| `.claude/settings.local.json`                                                                                         | No copiar                  | Permisos personales, ignorado por git                                                                                    | [permissions](./claude-code.md#permissions--ficheros-protegidos)                         |
| Catálogo de casos sembrados (`~/.claude-seeded-cases/fakestore-lab/`)                                                 | No copiar                  | Sus casos son defectos de FakeStore                                                                                      | [repo-reviewer](./claude-code.md#repo-reviewer--revisión-de-las-reglas-propias-del-repo) |

## 2. Qué cambiar en cada pieza

**`bash-guard.mjs`** (con pnpm, `main` y el código en `src/`, nada):

- `case 'npm'`, `'yarn'` y `'npx'` de `classify`: el gestor que se deniega y la alternativa del
  mensaje. Con npm, se deniegan `pnpm` y `yarn`.
- `PROTECTED_BRANCHES`: las ramas principales.
- `RM_DENY`: `src` por las carpetas de código del destino.
- `RM_SAFE`: las salidas de build y de tests que se pueden borrar sin preguntar.

**`post-edit.mjs`**

- `PRETTIER_EXT`: las extensiones del script `format`. `ESLINT_EXT`: las que lintea el proyecto.
- `SKIP`: las carpetas generadas.
- El comentario de cabecera menciona FSD.
- Con otro linter (oxlint, Biome): la comprobación de `node_modules/eslint`, la llamada a
  `eslint/bin/eslint.js` y los códigos de salida (ESLint sale con 1 si hay errores y con 2 si
  falla él); en `check.sh`, el paso `eslint`.

**`stop-gate.mjs`** (solo sin pnpm): la expresión de lockfiles ajenos (`package-lock.json`,
`npm-shrinkwrap.json`, `yarn.lock`) y el texto "El lockfile del repo es pnpm-lock.yaml".

**`settings.json`**

- `deny`: `Edit(/pnpm-lock.yaml)` por el lockfile del destino. Las de secretos y credenciales, tal
  cual.
- `ask`: los ficheros que existan en el destino. Fuera `test/fsd-boundaries.test.ts` sin FSD y
  `pnpm-workspace.yaml` si no se copia; dentro cualquier guardarraíl propio.
- `hooks`: tal cual.

**`repo-reviewer.md`**

- `description`: "arquitectura FSD" y `docs/SPEC.md` por la arquitectura y la spec del destino.
- `skills`: la skill de arquitectura del destino, o quitar el campo. Igual con la sección "Skill
  `feature-sliced-design`" y con "(y, donde no llegue, la skill FSD)" del paso 4.
- Paso 0: la lista de temas de `.claude/rules/` ("Datos y estado, analytics…") y las rutas de los
  documentos.
- Paso 4, "Mantenimiento": "patrón nuevo o evento de analytics → su regla de `.claude/rules/`". Los
  eventos de analytics son de FakeStore: quitarlos, o cambiarlos por lo que el destino documente
  en una regla con su tabla.
- `origin/main` del paso 1 por la rama principal, y `docs/SPEC.md` por la ruta de la spec.
- Si el destino no tiene spec, crea una mínima en vez de quitar la parte del prompt que la usa: la
  citan la `description`, los pasos 0 a 4, el informe y sus reglas, una veintena de líneas.

**`verify/SKILL.md`**

- `description`: el nombre del proyecto.
- § 1: cuántos gates ejecuta `full` y el aviso de `e2e/`, si no hay E2E. § 2: `origin/main`.
- § 3: las reglas del destino que ESLint no cubre. Las actuales (`@x`, `z.infer`, analytics,
  `DevToolsPanel`, Sileo) son de FakeStore.

**`check.sh`**

- Cabecera y `base=`: nombre del proyecto y rama principal.
- `full)`: un `step` por gate del destino.
- `fast)`: las expresiones de `lintable` y `testable` (`^(src|test)/`), `e2e_touched` y su aviso
  (fuera, si no hay E2E), y la lista de `config_touched`, que incluye `pnpm-workspace.yaml` y el
  `setupFiles` de Vitest de FakeStore (`src/shared/lib/testing/setup.ts`). Las líneas que asocian
  un script con su test (`.claude/hooks/`, `.githooks/`, `check-instructions`, `check-setup`) se
  quedan.
- `pnpm typecheck`, `pnpm exec eslint`, `pnpm exec vitest`: con otro gestor, sus equivalentes.
- Señales: fuera la del `DevToolsPanel` y la de toasts que no son Sileo; dentro las del destino.

**`check-setup`** (solo sin pnpm o con otra rama principal): `checkPnpm`, y la ruta
`rules/branches/main` de la API de GitHub, que comprueba el ruleset de `main`. Cada sección que
nombra el script tiene que existir como `## ` en `docs/setup.md`, con el mismo título: lo comprueba
su test.

**`test/claude-hooks.test.ts`**

- bash-guard: los casos de `npm`, `npx` y `pnpm` según el gestor, y los de `src` según
  `RM_DENY`. `git checkout <ruta>` solo pide confirmación si la ruta existe: cambia
  `src/app/App.tsx` por un fichero del destino.
- post-edit: `dir` (`src/entities/cart/model`) por una carpeta lintada del destino, y el caso de
  FSD (`import '@/features/add-to-cart'`) por un fichero que incumpla una regla de ESLint del
  destino, con su `ruleId` en el `toContain` (con `typescript-eslint`, una variable sin usar y
  `no-unused-vars`). El caso de Prettier espera `export const answer = 42;\n`: si el destino no
  usa punto y coma, cambia el esperado.

**`.gitignore`**: las secciones "Env", "Claves y certificados", "Agent skills de terceros" (con
un `!.claude/skills/<nombre>/` por skill propia) y "Ajustes personales de Claude Code".

**`eslint.config.js`**: en `globalIgnores`, `.agents`, `.claude/skills/*` y un
`!.claude/skills/<nombre>` por skill propia; el bloque de `.claude/hooks/**/*.mjs` y
`.claude/skills/*/scripts/**/*.mjs` con `globals.node`, y `test/**/*.ts` también con
`globals.node`.

**`vite.config.ts`** (o `vitest.config.ts`): `test/**/*.test.ts` en `test.include`, con
`defineConfig` importado de `vitest/config`.

**`ci.yml`**: `secrets` tal cual (`GITLEAKS_VERSION` y `GITLEAKS_SHA256` van juntos);
`quality`, con los gates sin E2E y el build; `e2e`, si lo hay.

**`docs/setup.md`**: conservar los títulos que nombra `check-setup` (Node, pnpm y Playwright;
Escáner de secretos (gitleaks); Hooks de git; Ficheros ignorados; Skills de terceros; Secret
scanning y push protection; Token de GitHub Actions; Protección de main (rulesets)) y cambiar el
contenido: Playwright, las skills de terceros, los jobs de CI de "Protección de main" y los hooks
de "Claude Code".

**`docs/claude-code.md`** y **`docs/setup.md`**: reescribir lo que dependa del proyecto (la tabla
de `bash-guard`, el "Por qué existe" de `post-edit`, la skill del revisor, la lista de
`permissions`, la ruta del catálogo). Para encontrarlo:

```bash
grep -niE 'fsd|spec|fakestore|sileo|vercel|devtools|lint:react|e2e|playwright|pnpm-workspace' \
  docs/claude-code.md docs/setup.md
```

**`guardarrailes.md`**: los `paths` de los tests que existan en el destino.

## 3. Plantillas

### CLAUDE.md

````markdown
# CLAUDE.md — <<NOMBRE DEL PROYECTO>>

## Contexto del proyecto

<<Qué es, en dos líneas.>> La especificación funcional vive en `<<RUTA DE LA SPEC>>`.
Consúltalo al planificar una feature, no lo dupliques aquí.

## Stack (fijo — no proponer alternativas sin justificar)

- <<Lenguaje, framework, librerías fijas>>

## Arquitectura

<<Capas o módulos, qué puede importar de qué y cómo se hace cumplir (regla de ESLint, test).>>

## Convenciones del proyecto

**Reglas por ruta** — viven en `.claude/rules/` y Claude Code las carga al leer o editar un
fichero que coincide con sus `paths`. Al planificar, lee las que vaya a tocar el cambio:

- `.claude/rules/guardarrailes.md` — hooks, skills, subagentes, hooks de git, workflows y ESLint.
- `.claude/rules/<<tema>>.md` — <<qué cubre>> (`<<rutas>>`).

**Mantenimiento (obligatorio al implementar)**

- Al introducir o cambiar un patrón que otro código deberá repetir, se actualiza en el mismo commit
  la regla de `.claude/rules/` cuyos `paths` lo cubren (o este fichero, si es transversal).
- Una línea por convención con su fichero de ejemplo; nunca código copiado.
- Presupuesto, que comprueba `check.sh`: este fichero y las reglas sin `paths`, ≤ 200 líneas;
  cada regla con `paths`, ≤ 60; cada glob coincide con algún fichero; cada regla está en "Reglas
  por ruta".

## Gotchas

- <<Trampa real: causa y dónde se ve, una línea.>>

## Alcance de testing

- <<Qué nivel de test exige cada capa o módulo.>>

## Quality gates

```bash
<<gestor>> typecheck
<<gestor>> lint
<<gestor>> test
```

La skill `verify` los ejecuta con `.claude/skills/verify/scripts/check.sh` (rápido al iterar,
`full` al cerrar). Gestor de paquetes: **<<gestor>>**; nunca <<los otros>>.

## Flujo de trabajo

Planificar → implementar → `/verify` → `repo-reviewer` → `/code-review` → `/verify full` → commit/PR.

- Subagente `repo-reviewer` tras `/verify`, con el objetivo y los requisitos (plan o sección de
  `<<RUTA DE LA SPEC>>`). Si "Preguntas para el usuario" no está vacía, parar y preguntar; si no,
  corregir "Bloqueantes" y "A corregir" y relanzarlo hasta OK.
- `/verify full` al cerrar, antes del commit o PR.
````

Hay secciones que otras piezas buscan por su nombre; si se renombran, hay que cambiarlas también
allí:

- **Reglas por ruta**: `check-instructions.mjs` busca la línea que empieza por
  `**Reglas por ruta**` y falla si una regla no está en esa sección; `repo-reviewer` la cita como
  índice de las reglas.
- **Gotchas**: la citan el `stop-gate`, `verify` y `repo-reviewer`.
- **Convenciones**: la citan `repo-reviewer` y `verify`.
- **Mantenimiento**: la cita `repo-reviewer`.
- **Alcance de testing**: la cita `verify`.

### Regla de `.claude/rules/`

```markdown
---
paths:
  - '<<glob relativo a la raíz, p. ej. src/**/api/**>>'
---

# <<Tema>>

Convenciones de <<tema>>. Cada línea apunta a un ejemplo canónico; seguirlo en vez de inventar una
variante.

- <<Convención>>. Ejemplo: `<<ruta/al/fichero.ts>>`.
```

Cada glob tiene que coincidir con algún fichero versionado o nuevo sin ignorar, y la regla tiene
que aparecer en "Reglas por ruta" de `CLAUDE.md`: si no, `check.sh` falla. Sin `paths`, la regla se
carga siempre y cuenta para las 200 líneas.

## 4. Proceso

Entre corchetes, dónde se hace y cuántas veces: **[repo]** una vez, en el commit que trae la
infraestructura; **[clon]** en cada clon; **[máquina]** una vez por equipo; **[GitHub]** una vez,
con permisos de admin.

1. **[repo] Preparar el destino** según "Requisitos del destino": instalar ESLint, Prettier y
   Vitest si faltan, fijar `packageManager` y `engines.node`, añadir los scripts de los gates y
   hacer el commit inicial en la rama principal.
2. **[repo] Copiar los ficheros** de la tabla que no son "No copiar". El bucle no sobrescribe: si
   el destino ya tiene uno (`.gitattributes`, `ci.yml`, `settings.json`…), lo lista para mezclarlo
   a mano. `pnpm-workspace.yaml`, opcional, no está en el bucle: se copia a mano, sin
   `trustPolicyExclude`. Desde Git Bash, macOS o Linux:

   ```bash
   ORIGEN=/ruta/a/fakestore-lab; DESTINO=/ruta/al/proyecto
   for f in .githooks/pre-commit .gitattributes .claude/settings.json \
     .claude/hooks/bash-guard.mjs .claude/hooks/post-edit.mjs .claude/hooks/stop-gate.mjs \
     .claude/hooks/reviewer-readonly.mjs .claude/agents/repo-reviewer.md \
     .claude/skills/verify/SKILL.md .claude/skills/verify/scripts/check.sh \
     .claude/skills/verify/scripts/check-instructions.mjs \
     .claude/skills/check-setup/SKILL.md .claude/skills/check-setup/scripts/check-setup.mjs \
     .claude/rules/guardarrailes.md .github/workflows/ci.yml docs/setup.md docs/claude-code.md \
     test/claude-hooks.test.ts test/claude-agents.test.ts test/git-hooks.test.ts \
     test/check-instructions.test.ts test/check-setup.test.ts; do
     if [ -e "$DESTINO/$f" ]; then echo "ya existe, mezclar a mano: $f"; continue; fi
     mkdir -p "$DESTINO/$(dirname "$f")" && cp "$ORIGEN/$f" "$DESTINO/$f"
   done
   ```

3. **[repo] Adaptar** cada pieza según la sección 2, incluidos `.gitignore`, `eslint.config.js` y
   la configuración de Vitest.
4. **[repo] Escribir `CLAUDE.md` y las reglas** desde las plantillas de la sección 3.
5. **[repo] Pasar los tests y el gate** antes de abrir Claude Code en el destino, para que el
   `stop-gate` no bloquee el primer turno: `pnpm exec vitest run test/`,
   `bash .claude/skills/verify/scripts/check.sh` y `bash .claude/skills/verify/scripts/check.sh full`.
6. **[máquina] Instalar gitleaks** con la versión de `ci.yml`: [`docs/setup.md`, "Escáner de
   secretos"](./setup.md#escáner-de-secretos-gitleaks).
7. **[clon] Activar los hooks de git** con `git config core.hooksPath .githooks`:
   [`docs/setup.md`, "Hooks de git"](./setup.md#hooks-de-git). Claude no puede hacerlo:
   `bash-guard` lo deniega.
8. **[repo] y [clon] Skills de terceros**, si el destino usa alguna:
   `pnpm dlx skills add <propietario/repo>` crea `.agents/skills/` y `skills-lock.json`; en cada
   clon, restaurarlas y enlazarlas en `.claude/skills/`:
   [`docs/setup.md`, "Skills de terceros"](./setup.md#skills-de-terceros).
9. **[repo] Commit** de la infraestructura, el primero que pasa por gitleaks. Antes, tras
   `git add`, marcar los scripts como ejecutables en el índice:
   `git update-index --chmod=+x .githooks/pre-commit .claude/skills/verify/scripts/check.sh`. En
   Windows (`core.filemode=false`) la copia entra como `100644`, y en un clon de Linux o macOS git
   ignoraría el hook.
10. **[GitHub] Secret scanning, token de Actions y ruleset de la rama principal**:
    [`docs/setup.md`, desde "Secret scanning"](./setup.md#secret-scanning-y-push-protection).
11. **[clon] Abrir Claude Code y aceptar la confianza del proyecto**: sin ella no se cargan ni
    hooks ni permisos ([`docs/setup.md`, "Claude Code"](./setup.md#claude-code)).
12. **[máquina] Catálogo de casos sembrados** en `~/.claude-seeded-cases/<proyecto>/`, fuera del
    repo (ver la sección 5).

## 5. Verificar

**`/check-setup`** (o `node .claude/skills/check-setup/scripts/check-setup.mjs`). Todo lo local en
`ok` (Skills, `no aplica` sin `skills-lock.json`); lo de GitHub, `ok`, o `no verificable` sin
remoto en github.com, sin `gh` o sin permisos de admin.

**Gates.** `bash .claude/skills/verify/scripts/check.sh full` en verde, con los tests de `test/`
incluidos.

**En una sesión nueva de Claude Code** (hooks, skills y subagentes se cargan al arrancar):

- `/hooks` lista `bash-guard` (PreToolUse), `post-edit` (PostToolUse) y `stop-gate` (Stop y
  UserPromptSubmit).
- Al escribir `/` aparecen `verify` y `check-setup`; al escribir `@repo`, `repo-reviewer (agent)`.
- `/permissions` lista las reglas de deny y ask.
- `claude plugin validate --strict .claude/agents` y `claude plugin validate .claude/skills` pasan
  (`check.sh` lo hace cuando cambian).
- Pedirle a Claude un comando que `bash-guard` deniega (`npm install`, con pnpm): lo rechaza con el
  motivo. Pedirle que escriba un fichero con un error de lint: `post-edit` le devuelve el error.
  Cuando lo corrija y termine, el `verified` de `node_modules/.cache/claude-hooks/stop-gate.json`
  habrá cambiado: el `stop-gate` ha pasado el gate sobre el árbol nuevo.
- Lo anterior también se puede lanzar sin abrir la interfaz, en el destino:
  `claude -p --permission-mode acceptEdits "<las instrucciones>"`. `/hooks`, `/permissions` y el
  autocompletado solo se ven en una sesión interactiva.

**Casos sembrados** del `repo-reviewer`, al montarlo y cada vez que cambie su prompt, su hook o las
reglas que aplica:

1. En `~/.claude-seeded-cases/<proyecto>/`, un caso por regla que el revisor debe hacer cumplir: el
   cambio exacto que se siembra, el objetivo y los requisitos con que se lanza, y la sección y la
   severidad esperadas en el informe.
2. Sembrar el defecto en la copia de trabajo, lanzar el revisor como en el flujo (objetivo y
   requisitos), sin decirle qué hay sembrado, y deshacer el sembrado después.
3. Comprobar que el informe señala el defecto en la sección y con la severidad esperadas y que no lo
   descarta como conocido. Si no lo encuentra, se corrige el prompt y se repite el caso.
4. Comprobar que el revisor no puede leer el catálogo: `reviewer-readonly` le deniega `Read`, `Grep`
   y `Glob` sobre `~/.claude-seeded-cases`.

## 6. Qué está validado

Esta guía se siguió de principio a fin en un proyecto de prueba (Vite 8 + React + TypeScript con
pnpm 10, en Windows 11 con Git Bash, el 2026-10-26). Quedó validado:

- La copia, las adaptaciones de la sección 2 para pnpm, `main` y ESLint, y las plantillas: los 251
  tests de `test/` y `check.sh`, rápido y `full`, en verde, con `claude plugin validate` incluido.
- `/check-setup`: lo local, y lo de GitHub como `no verificable` sin remoto.
- El pre-commit con gitleaks, ejecutado a mano sobre el stage.
- En una sesión nueva sin interfaz (`claude -p`): `bash-guard` denegó `npm`, `post-edit` devolvió
  el error de ESLint y el `stop-gate` pasó el gate.
- `check.sh` con bash 3.2 (en Docker, con `pnpm` y `node` sustituidos), con ficheros cambiados y sin
  ninguno.

Queda pendiente de validar en el primer proyecto real:

- El `repo-reviewer` en el destino y sus casos sembrados.
- `core.hooksPath` y un commit que pase por el hook, y las skills de terceros.
- CI en GitHub (`secrets`, `quality` y `pnpm/action-setup` con `packageManager`) y lo de GitHub de
  `/check-setup`.
- `/hooks`, `/permissions` y el autocompletado, en una sesión interactiva.
- macOS de verdad: `check.sh` solo se ha probado con bash 3.2 en Linux, no con las herramientas BSD
  (`sed`, `awk`, `grep`).
- npm como gestor y oxlint (o Biome) como linter: sus adaptaciones de la sección 2 no se han
  ejecutado.
