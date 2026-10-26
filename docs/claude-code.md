# Guardarraíles de Claude Code

Este repo se desarrolla con ayuda de [Claude Code](https://code.claude.com/docs/en/overview), un
agente que edita ficheros y ejecuta comandos. Este documento explica qué controles automáticos tiene
el proyecto sobre ese agente, por qué existen y qué hacer cuando saltan. No hace falta conocer Claude
Code para entenderlo.

## Instrucciones frente a hooks

`CLAUDE.md` y `.claude/rules/` contienen las reglas del proyecto: usar pnpm, no romper las capas
FSD, no dar nada por terminado sin pasar los tests… Claude las lee al empezar cada sesión (o al
tocar ciertos ficheros, ver "Instrucciones: CLAUDE.md y reglas por ruta"), pero son
**instrucciones**: el modelo puede olvidarlas en una sesión larga, interpretarlas mal o
saltárselas por las prisas.

Un **hook** es un script que Claude Code ejecuta automáticamente en momentos concretos (antes de un
comando, después de editar un fichero, al terminar). No depende de que el modelo se acuerde: lo
lanza el propio programa, y puede dejar pasar la acción, bloquearla o devolverle a Claude un mensaje
que tiene que atender. Es la diferencia entre poner un cartel de "no pisar el césped" y poner una
valla.

Los hooks se declaran en `.claude/settings.json` (versionado, así que aplican a cualquiera que
trabaje con Claude Code en el repo) y los scripts viven en `.claude/hooks/`. La excepción es
`reviewer-readonly`, que se declara en el frontmatter del subagente `repo-reviewer` y solo actúa
sobre él (ver "Subagentes").

Lo que no se puede versionar y cada persona configura a mano (gitleaks, `core.hooksPath`, skills
de terceros, ajustes de GitHub) está en [`docs/setup.md`](./setup.md), y `/check-setup` lo comprueba.
Cómo llevar todo esto a otro proyecto: [`docs/reutilizar.md`](./reutilizar.md).

## Instrucciones: CLAUDE.md y reglas por ruta

`CLAUDE.md` (raíz) lleva lo que hace falta en cualquier tarea: contexto, stack, FSD, tipos,
alcance de testing, gates, flujo, Gotchas y commits. Lo que solo importa al tocar ciertos
ficheros va en `.claude/rules/<tema>.md`, con una lista de globs en `paths` en el frontmatter:

```markdown
---
paths:
  - 'src/**/model/**'
---
```

Según la [documentación de memoria](https://code.claude.com/docs/en/memory), una regla con
`paths` se carga cuando Claude lee, escribe o edita (Read, Write, Edit, o un `cat`/`head` de un
fichero) algo que coincide con un glob, relativo a la raíz del repo; Glob y Grep no la cargan. Una
regla sin `paths` se carga siempre, como `CLAUDE.md`. Por eso `CLAUDE.md` tiene un índice
("Reglas por ruta") que dice qué regla leer al planificar, antes de abrir ningún fichero, y el
`repo-reviewer` y `/verify` leen las que coinciden con el diff en vez de suponer que están en su
contexto.

**Presupuesto.** `check.sh` ejecuta `.claude/skills/verify/scripts/check-instructions.mjs` en sus
dos modos, y falla si:

- lo que se carga siempre (`CLAUDE.md` y las reglas sin `paths`) pasa de 200 líneas, la longitud
  que recomienda la documentación por fichero;
- una regla con `paths` pasa de 60 líneas (Claude Code corta las de más de 40.000 caracteres;
  60 líneas es para que sigan siendo una lista de convenciones, no un manual);
- un glob no coincide con ningún fichero versionado o nuevo sin ignorar: tras un renombrado, la
  regla dejaría de cargarse sin que nadie lo note;
- una regla no aparece en la sección "Reglas por ruta" de `CLAUDE.md`, o esa sección nombra una
  regla que no existe.

Su test de caja negra es `test/check-instructions.test.ts`. El matcher de globs del script cubre
lo que documenta Claude Code (`**`, `*`, `?`, `[…]` y llaves): comprueba que el glob sigue
mordiendo, no replica el de Claude Code.

**Cambios en las instrucciones.** `CLAUDE.md` y `.claude/rules/` no piden confirmación al
editarse (el flujo los toca a menudo). En su lugar, el `repo-reviewer` lista en "Preguntas para el
usuario" cada regla que el diff añade, quita, cambia o mueve: revisa con las reglas de la propia
rama, y una regla suavizada en el mismo cambio pasaría sin que la vieras. Para que eso no pare el
flujo en cada ronda, cuando apruebas esos cambios Claude se los pasa literalmente al relanzarlo
como "Cambios de instrucciones aprobados"; el revisor los mueve a una línea propia que no detiene
el flujo, y solo un cambio nuevo o distinto de lo aprobado vuelve a "Preguntas".

## Dónde actúa cada uno en un turno

Un "turno" es lo que hace Claude desde que le pides algo hasta que te responde:

```
 tú pides algo ─────────────────────► stop-gate    (foto del repo al empezar el turno)
      │
      ▼
 Claude decide ejecutar un comando ──► bash-guard   (antes: ¿es peligroso o va contra las reglas?)
      │
 Claude edita un fichero ───────────► post-edit    (después: formatear y lintar ese fichero)
      │
   … repite …
      │
 Claude quiere terminar ────────────► stop-gate    (¿siguen pasando typecheck, lint y tests?)
      │
      ▼
 te responde
```

Además, unas reglas de `permissions` (no son hooks, pero también van en `.claude/settings.json`)
impiden tocar ciertos ficheros.

## bash-guard — antes de cada comando de shell

**Qué hace.** Lee el comando que Claude va a ejecutar (en Bash o PowerShell) y decide si lo deniega,
te pide confirmación o lo deja pasar:

| Deniega                                                                      | Pide confirmación                                                                          |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `npm`, `npx`, `yarn` (el repo usa pnpm)                                      | `git push` a `main` desde cualquier rama, o sin destino (o a `HEAD`) estando en `main`     |
| Force push a `main` (también con `--force-with-lease`) o borrarla del remoto | `git commit` estando en `main`                                                             |
| Force push a otra rama sin `--force-with-lease`                              | `git reset --hard`, `git clean -f`, `git checkout/restore <ruta>`, `git switch -f`         |
| `--no-verify`, `--no-gpg-sign` y similares                                   | `git branch -D`, `git stash drop/clear`                                                    |
| `rm -rf` de `.`, `*`, `.*`, `src`, `.git` o fuera del repo (`/`, `~`…)       | Otro borrado recursivo, también en el temporal del sistema (salvo `node_modules`, `dist`…) |

Donde dice `main`, vale igual para `master`. Analiza también lo que va encadenado (`cd x && npm i`)
o envuelto (`bash -c "…"`), y no se confunde con lo que va dentro de un mensaje de commit.

**Por qué existe.** Un agente con acceso a la terminal puede borrar trabajo sin commitear, reescribir
la historia de `main` o generar un `package-lock.json` que desincroniza las dependencias. Son errores
caros y, a veces, irreversibles. La regla de pnpm ya estaba en `CLAUDE.md` y aquí se hace cumplir;
la de no saltarse hooks solo existe aquí.

**Qué verás.** Si deniega, Claude recibe el motivo y, si la hay, la alternativa (por ejemplo, "usa
`pnpm dlx <paquete>` en lugar de npx") y normalmente se corrige solo. Si pide confirmación, te sale
el diálogo de permisos con el motivo.

**Cuando está justificado.** Lo que "pide confirmación" se aprueba en ese diálogo. Casi todo lo
denegado tiene alternativa: `--force-with-lease` en vez de `--force`, `pnpm` en vez de `npm`. El
force push o el borrado de `main` y el `rm -rf` de una ruta crítica no la tienen, a propósito. Si de
verdad necesitas lo denegado, ejecútalo tú en tu terminal.

## post-edit — después de cada edición

**Qué hace.** Cada vez que Claude escribe o edita un fichero del repo, le pasa Prettier (formato) si
es `.ts`, `.tsx`, `.css` o `.md`, y ESLint si es código (`.ts`, `.tsx`, `.js`, `.mjs`, `.cjs`). Si
ESLint encuentra un error, o un aviso (corre con `--max-warnings 0`), se lo devuelve a Claude en ese
mismo momento.

**Por qué existe.** ESLint incluye el enforcement de las capas de Feature-Sliced Design: un import a
una capa superior o a la ruta interna de otro slice es un error. Sin este hook, ese error aparecería
al final, en `pnpm lint`, cuando el código ya se ha construido encima de él. Formatear al vuelo evita
además que el diff se llene de cambios de formato.

**Qué verás.** Normalmente nada: el fichero queda formateado. Si hay un error de lint, Claude lo
recibe con la salida de ESLint y lo corrige en el siguiente paso. Tarda unos 3 segundos por edición.

**Cuando está justificado.** No bloquea la edición, solo informa. No se debe "arreglar" con
`eslint-disable`: si la regla no encaja, se discute la regla.

## stop-gate — al terminar el turno

**Qué hace.** Cuando Claude va a dar el turno por terminado, ejecuta el modo rápido de los quality
gates (`bash .claude/skills/verify/scripts/check.sh`: typecheck, más ESLint y los tests de lo que ha
cambiado respecto a `main`). Si fallan, no le deja terminar y le devuelve el error para que lo
arregle. Antes, si hay ficheros basura sin trackear (`package-lock.json`, `*.orig`, `scratch.ts`…),
bloquea una vez para que Claude los borre o explique por qué se quedan.

**Por qué existe.** Es el fallo más habitual de un agente: decir "listo" con los tests en rojo, o
con un error de tipos en un fichero que no ha vuelto a mirar. La skill `verify` ya lo comprobaba,
pero había que acordarse de invocarla.

**Para que no salga caro:**

- Solo se ejecuta si Claude ha cambiado algo en este turno (compara con una foto del repo tomada al
  recibir tu mensaje) y el código no es el mismo que ya pasó. Un turno de solo preguntas no ejecuta
  nada, aunque tengas trabajo tuyo a medias en rojo. Si desde la última vez que pasó solo ha
  cambiado documentación (`.md`), tampoco; pero si hay código sin verificar (también el tuyo), un
  turno que solo toque `.md` sí lo ejecuta. Si entre esa documentación están `CLAUDE.md` o
  `.claude/rules/`, ejecuta solo `check-instructions.mjs` (el presupuesto de las instrucciones), en
  menos de un segundo. Los subagentes (`.claude/agents/*.md`) y los `SKILL.md` no cuentan como
  documentación: su frontmatter declara hooks y herramientas, así que ejecuta el modo rápido, que
  los valida (ver "Añadir o cambiar un subagente").
- Bloquea como mucho 3 veces por turno, contando el aviso de ficheros basura. Si sigue en rojo, deja
  terminar y te avisa con un mensaje, para no entrar en un bucle con un fallo que necesita tu
  decisión.
- Si el gate falló 2 o más veces en el turno antes de pasar, le pide a Claude una sola vez (con un
  bloqueo más, fuera de esos 3) que valore anotar la causa en "Gotchas" de `CLAUDE.md`. Es el
  momento en que mejor la conoce; después, al compactar la conversación, ese detalle se pierde.

**Qué verás.** Si todo pasa, nada (la primera vez tarda unos 35 s). Si falla, verás que Claude
sigue trabajando tras un mensaje `[stop-gate · intento 1/3]`.

**Cuando está justificado.** Si quieres parar con el código en rojo a propósito, díselo a Claude.
Tras 3 intentos el hook le deja parar. El gate no se repite sobre un árbol que ya pasó o con el que
ya se rindió, aunque haya cambiado algo que git no ve (como `node_modules`); para comprobarlo de
nuevo, ejecuta `bash .claude/skills/verify/scripts/check.sh` o pide `/verify`. Borrar
`node_modules/.cache/claude-hooks/stop-gate.json` no basta: tu siguiente mensaje vuelve a tomar la
foto y, si Claude no cambia nada en el turno, el gate no corre.

## permissions — ficheros protegidos

- **Denegado:** leer o editar cualquier `.env` o `.env.*` del repo, en cualquier carpeta (secretos;
  también un futuro `.env.example`), o un fichero de claves o certificados (`*.pem`, `*.key`,
  `*.p12`, `*.pfx`, las mismas extensiones que ignora `.gitignore`); leer las credenciales de tu
  carpeta personal (`~/.ssh`, `~/.aws`, `~/.npmrc`, `~/.git-credentials` y la configuración de
  GitHub CLI, que en Windows está en `~/AppData/Roaming/GitHub CLI`); y editar `pnpm-lock.yaml` a
  mano (solo lo cambia `pnpm`).
- **Pide confirmación:** editar los propios guardarraíles: `eslint.config.js`,
  `test/fsd-boundaries.test.ts`, `test/claude-hooks.test.ts`, `test/claude-agents.test.ts`,
  `test/git-hooks.test.ts`, `test/check-setup.test.ts`, `test/check-instructions.test.ts`,
  `.claude/settings.json`,
  `.claude/hooks/`, las skills `verify` y
  `check-setup`, los subagentes de `.claude/agents/`, los hooks de git de `.githooks/` y
  `.github/workflows/`. También lo que sostiene la seguridad sin ser código: `.gitignore` (qué
  secretos quedan fuera de git), `.gitattributes` (LF en scripts y hooks), `pnpm-workspace.yaml`
  (la política de la cadena de suministro), `docs/setup.md` (lo que `check-setup` lee) y
  `.claude/settings.local.json`, que tiene prioridad sobre el del proyecto: con él se podrían
  desactivar los hooks (`disableAllHooks`) o aprobar de antemano comandos sin que lo veas.

**Por qué.** Cuando algo no pasa, el atajo tentador es aflojar la regla en vez de arreglar el código.
Así no puede hacerse sin que lo veas.

**Cómo se escriben.** En el `settings.json` del proyecto, una `/` inicial ancla la regla al
directorio donde arranca la sesión (no a `.claude/`), y `**` baja a cualquier nivel: abriendo
Claude Code en la raíz, `Read(/**/.env)` cubre `.env` y `e2e/.env`, y `Read(/.env)` solo el de la
raíz. `~/` es tu carpeta personal también en el `settings.json` del proyecto: así las reglas de
credenciales viajan con el repo y protegen a cualquiera que trabaje en él sin configurar nada
(comprobado en Claude Code 2.1.309 con un fichero de prueba bajo `~`; `docs/setup.md`,
"Credenciales fuera del repo"). Basta con `Read`: un `Read` denegado bloquea también `Edit` y
`Write` en esa ruta. En una sesión abierta en un subdirectorio o en un worktree, la regla `/` parte
de ese directorio y el `.env` de la raíz del repo no queda cubierto. Las reglas `Edit` cubren también
`Write`, y las `Read`, `Grep` y `Glob` (que dejan el fichero fuera de los resultados). La
referencia es la [documentación de permisos](https://code.claude.com/docs/en/permissions).

**Hasta dónde llegan.** Además de las herramientas de ficheros, bloquean los comandos de shell que
Claude Code reconoce y que nombran el fichero (`cat .env`, una redirección `> .env`). No bloquean un comando que lee sin nombrarlo (`grep -r PATRÓN .` devuelve el contenido
de los `.env`) ni un proceso que abre el fichero por su cuenta (`node -e "…readFileSync('.env')"`,
un script). Para eso hace falta el [sandbox](https://code.claude.com/docs/en/sandboxing) de Claude
Code, que el repo no activa.

## Qué no hacen

- No sustituyen a `/verify full` antes de commitear: el stop-gate no ejecuta `lint:react` ni los E2E
  (tardan demasiado para cada turno).
- No sustituyen a CI: solo actúan cuando se trabaja con Claude Code.
- No son seguridad frente a alguien malintencionado: son una red contra errores, no un sandbox.
  `bash-guard` cubre las formas habituales de escribir un comando (encadenado, en varias líneas,
  dentro de `bash -c`, `$(…)` o un heredoc a una shell), pero no es un intérprete de shell completo:
  quien quiera esquivarlo, puede.
- Si tienes trabajo a medias en rojo y Claude toca algo en el mismo turno, el gate falla también por
  lo tuyo. Díselo, o deja que tras 3 intentos pare y te avise.

## gitleaks — secretos, antes de cada commit y en CI

No es un hook de Claude Code sino de git: actúa en cualquier commit, lo haga Claude o una persona.

**Qué hace.** `.githooks/pre-commit` pasa [gitleaks](https://github.com/gitleaks/gitleaks) por lo
que está en stage y, si encuentra algo con pinta de secreto (un token, una clave privada…), cancela
el commit. En CI, el job `secrets` escanea el historial completo en cada push y PR. Siempre con
`--redact`: la salida dice fichero, línea y regla, pero no el secreto.

**Por qué existe.** Un secreto que llega a un commit hay que revocarlo aunque se borre después:
queda en el historial y en cada clon. Las `permissions` no lo evitan (ver "Hasta dónde llegan"), y
el secret scanning de GitHub no está disponible en todos los repos (`docs/setup.md`).

**Por qué gitleaks.** Licencia MIT, un solo binario para Windows, macOS y Linux sin Docker, y
escanea tanto el stage como el historial. Descartados: `gitleaks-action` (desde v2 tiene licencia
propia que exige clave en repos de organización; CI descarga el binario), TruffleHog (AGPL y más
pesado) y secretlint (no mira el historial). La versión está fijada en `docs/setup.md` y en
`ci.yml`, este con el SHA-256 del binario: se suben a la vez.

**Qué verás.** Con un hallazgo, el commit falla con la lista. Si gitleaks no está instalado,
también falla, con un enlace a `docs/setup.md`: sin escáner no hay commit, para que el control no
desaparezca sin que nadie lo note.

**Cuando está justificado.** Si es un secreto real, no se commitea: va a una variable de entorno o
a un fichero ignorado y, si ya salió de tu equipo, se revoca. Si es un falso positivo (un dato de
prueba), se marca con un comentario `gitleaks:allow` en esa línea o con su huella en
`.gitleaksignore`. Nunca con `--no-verify`: `bash-guard` lo deniega y CI lo detectaría igual.

**Instalación.** Cada persona activa los hooks una vez con `git config core.hooksPath .githooks`
(`docs/setup.md`). Claude no puede hacerlo: `bash-guard` deniega cualquier cambio de
`core.hooksPath`.

## Problemas conocidos

- **Por qué Node y no bash + `jq`.** `jq` no viene con Git Bash en Windows, y Node ya es requisito
  del proyecto.
- **`check.sh` con el bash 3.2 de macOS.** Nada exclusivo de bash 4: sin `mapfile`, y un array que
  puede estar vacío se expande como `${a[@]+"${a[@]}"}`, porque con `set -u` un `"${a[@]}"` vacío
  es "unbound variable" antes de bash 4.4 (sin ficheros cambiados respecto a `main`, el script se
  paraba). Se comprueba con la imagen `bash:3.2` de Docker. Desde Git Bash, con
  `MSYS_NO_PATHCONV=1` delante de `docker run`: si no, convierte las rutas del contenedor
  (`/s/x.sh` → `S:/x.sh`).
- **Rutas no ASCII en `check.sh`.** git entrecomilla y escapa las rutas con caracteres no ASCII
  (`core.quotePath`), y así no coincidían con las expresiones del script: un `añadir.ts` se saltaba
  el lint del modo rápido. Por eso `check.sh` envuelve git con `-c core.quotePath=false`.
- **Probar un hook a mano en Windows.** Las rutas del JSON de entrada van en formato Windows
  (`cygpath -m`). Con `/c/...`, `post-edit` cree que el fichero está fuera del repo y no hace nada.
- **`--end-of-line auto` en `post-edit`.** Con `core.autocrlf=true`, pasar los CRLF de la copia de
  trabajo a LF no cambia `git diff`, pero deja el fichero como modificado en `git status`.
- **Cómo detecta cambios el stop-gate.** Usa el árbol git de la copia de trabajo (`git add -A` +
  `git write-tree` con un índice temporal), no `git diff HEAD`. Con el diff, un commit a mitad de
  turno dejaba el árbol limpio y el gate no se ejecutaba.
- **El índice temporal sale de `git read-tree HEAD`, no de copiar `.git/index`.** La copia es más
  nueva que sus entradas, así que git se fía de su caché de tamaño y fecha. Un fichero reescrito con
  el mismo tamaño en el mismo segundo pasaba por no modificado ("racy git"). Fallaba de forma
  intermitente en CI (Linux) y no se reproduce en Windows.

## Skills

- **De terceros** (FSD, Vercel…): viven en `.agents/skills/`, donde las instala skills.sh, y
  `.claude/skills/<x>` son symlinks a ellas, porque Claude Code solo lee `.claude/skills/`. Ambas
  rutas están en `.gitignore` y la lista está en `skills-lock.json`. Ojo: restaurar desde el lock
  (`skills install`) solo rellena `.agents/skills/`; los symlinks de `.claude/skills/` hay que
  recrearlos (`docs/setup.md`, "Skills de terceros").
- **Propias** (`verify`, `check-setup`): carpeta real en `.claude/skills/<nombre>/`, versionada
  añadiendo `!.claude/skills/<nombre>/` al `.gitignore`. No en `.agents/` con symlink: está ignorada
  y, con `core.symlinks=false` (Windows), git guardaría el symlink como un fichero de texto.
- **`check-setup`** comprueba la configuración manual de `docs/setup.md` (gitleaks, hooks de git,
  skills y GitHub) y que `.gitignore` siga ignorando los secretos, y marca cada punto como `ok`,
  `falla`, `no verificable` o `no aplica`. Es de solo lectura: no cambia configuración, no imprime
  nada que devuelva `gh` ni el contenido de tus ficheros, y a GitHub solo le hace peticiones GET. Va aparte
  de `/verify` porque no depende del cambio sino del equipo, y el stop-gate no la ejecuta.

### Añadir una skill con script

1. `SKILL.md` en `.claude/skills/<nombre>/` y el script en `scripts/`, en Node `.mjs` como los
   hooks. Con `allowed-tools` limitado al script. Cuando cambia un `SKILL.md`, `check.sh` (en
   los dos modos) lo valida con `claude plugin validate .claude/skills`.
2. `!.claude/skills/<nombre>/` en `.gitignore`, y en `eslint.config.js` sacarla de los ignorados
   (`!.claude/skills/<nombre>`): el bloque de scripts de skills ya la lintea.
3. Test de caja negra en `test/<nombre>.test.ts`, con las herramientas externas sustituidas por
   variables de entorno (ver `CHECK_SETUP_BIN_DIR` en `check-setup`), y su línea en el modo rápido
   de `check.sh`: `vitest related` no ve un script que se lanza como proceso.
4. Skill y test en la lista `ask` de `.claude/settings.json`, como el resto de guardarraíles.

## Subagentes

Un **subagente** es otra instancia de Claude con su propio prompt, herramientas y modelo, a la que la
sesión principal le encarga una tarea y de la que solo recibe el resultado. Se declara en un
Markdown de `.claude/agents/` y carga `CLAUDE.md` igual que la sesión principal.

### repo-reviewer — revisión de las reglas propias del repo

**Qué hace.** Primero comprueba la **conformidad**: convierte los requisitos (plan, issue o
sección de `docs/SPEC.md`) en una checklist antes de mirar el código, y marca cada punto como
cumplido, parcial, ausente o no verificable leyendo código. Lista también lo que el diff cambia
sin que ningún requisito lo pida. Después revisa lo que solo sabe este proyecto: si cada pieza
está en la capa y el segmento FSD correctos, si se ha reutilizado lo que ya existe en `shared/`,
si se siguen los ejemplos canónicos de "Convenciones" y de las reglas de `.claude/rules/` (lee
las que coinciden con el diff, porque las de `paths` no tienen por qué estar en su contexto) y si
los tests están en el nivel que pide "Alcance de testing". Cada cambio del diff en `CLAUDE.md` o
`.claude/rules/` lo lista en "Preguntas para el usuario" ("Cambios en las instrucciones", más
arriba). Devuelve un informe con bloqueantes, cosas a corregir, sugerencias,
preguntas y lo que no puede verificar leyendo código (comportamiento visual o en ejecución), que
es informativo y no bloquea. "Bloqueantes" y "A corregir" son la lista completa de lo que hay que tocar: un
requisito ausente o parcial y una contradicción con la spec se repiten ahí como una línea que
remite a su sección. Solo da OK si las dos están vacías; las sugerencias no cuentan.

**Qué hay que pasarle.** El objetivo (rango de commits o rutas; de un PR, el rango de su rama,
porque no accede a GitHub) y los requisitos: la ruta del plan o la sección de SPEC, más la copia
literal de lo acordado en la conversación que no esté en ningún fichero. Si la tarea solo cubre
parte de una sección de SPEC, hay que decir qué parte. Si ya aprobaste cambios de instrucciones
de una ronda anterior, también esas líneas, copiadas tal cual. Lo pide su `description`, porque el
subagente no ve la conversación.

**Solo lo que es de esta tarea.** Si la única fuente es una sección de SPEC, lo que el diff no
aborda en absoluto no cuenta como ausente: sale en "No abordado en este cambio", informativo y sin
bloquear, porque puede ser trabajo de otra tarea. Con un plan o criterios explícitos, lo que falta
sí es ausente.

**Sin requisitos** no evalúa si falta algo (no hay contra qué) y lo dice en el informe. Lo que sí
revisa siempre es la **consistencia con la spec**: si lo que implementa el diff (copy, estados,
flujos) contradice lo que describe `docs/SPEC.md`. Lo que la spec describe y el diff no toca no
es contradicción. Una contradicción impide el OK. Si no está claro si falla el código o la spec
está desactualizada, pregunta cuál manda.

**Skill FSD.** Lleva precargada `feature-sliced-design` para juzgar ubicaciones que `CLAUDE.md`
no resuelve. Si discrepan, manda `CLAUDE.md`: la skill desaconseja la capa `widgets` y la UI en
entities, y aquí las dos son decisión del proyecto. Lo que solo sale de la skill nunca es
bloqueante.

**Por qué existe.** `/verify` ejecuta los gates y comprueba reglas mecánicas; `/code-review` busca
bugs. Ninguno juzga si una pieza está bien ubicada o duplica algo que ya existía, que es lo que más
refactors posteriores provoca. Corre aparte para revisar con contexto limpio, sin el sesgo de quien
acaba de escribir el código.

**Cómo se usa.** Es un paso del flujo (`/verify` → `repo-reviewer` → `/code-review` →
`/verify full`) y Claude lo lanza solo al terminar una feature. También a mano:
con `@` y `repo-reviewer (agent)` en el autocompletado, o "usa el repo-reviewer sobre …". Corre con Opus y esfuerzo alto, así que
tarda más que `/verify` rápido.

**Solo lectura de verdad.** No tiene `Write` ni `Edit`, y su Bash pasa por su propio hook,
`reviewer-readonly` (declarado en el frontmatter del agente, así que solo actúa sobre él). Aprueba
sin diálogo los git de consulta (`diff`, `log`, `show`, `status`…) y deniega todo lo demás. Así
no depende de que el modelo respete el prompt y no interrumpe con permisos en mitad de una
revisión. `bash-guard` sigue actuando por encima. El mismo hook le deniega `Read`, `Grep` y `Glob`
sobre el catálogo de casos sembrados (ver "Casos sembrados"): leer dentro de él, por ruta
absoluta, `~`, `..` o un enlace, o buscar desde una carpeta que lo contiene (`~`, `..`, un `..` tras
un comodín o una alternativa de llaves). El resto de rutas de fuera del repo, como un plan en
`~/.claude/plans/`, sí las lee.

Como su "sí" se ejecuta sin preguntar, es estricto. Solo acepta caracteres que la shell no
reinterpreta: nada de comillas, `\`, llaves (salvo las de reflog, `@{u}` o `HEAD@{1}`, que bash no
expande), comodines, `$`, tuberías ni redirecciones. Así, lo que analiza es exactamente lo que
recibe git; con comillas, `git diff "--output=x"` escribiría un fichero. Además deniega:

- `--output`, y `symbolic-ref` salvo para leer: una sola referencia y, como opciones, solo `-q`,
  `--quiet`, `--short` o `--no-recurse` (`-d`, `-m` o un segundo argumento escriben);
- rutas absolutas, `..`, `~` y `--no-index`: con una ruta fuera del repo, `git diff` lee cualquier
  fichero del disco y se salta el deny de `Read(/**/.env)`;
- las opciones que abren el fichero que reciben (`-O`/`--orderfile`, `-X`/`--exclude-from`,
  `--exclude-per-directory`, `--resolve-git-dir`): con uno de fuera, o con `.env`, su contenido se
  filtra en el orden, la lista o el error de la salida. Cualquier grupo de opciones cortas con `O` o
  `X` se deniega (`-RO…`, `-uoiX…`), porque qué letra toma valor depende del subcomando: un valor
  con esas letras va aparte (`-S Orden`) y el dirstat, como `--dirstat`;
- cualquier opción antes del subcomando salvo `--no-pager`: con `-c`, otra config (`core.pager`
  ejecuta programas); con `-C`, `--git-dir` o `--work-tree`, otro repo, cuya config también puede
  ejecutar comandos (`core.fsmonitor`).

Si amplías la lista de subcomandos u opciones, añade al test el caso de escritura o lectura
correspondiente.

**Qué hace Claude con el informe** ("Flujo de trabajo" en `CLAUDE.md`). Si "Preguntas para el
usuario" no está vacía o hay una contradicción marcada "alinear uno de los dos", para y te
pregunta antes de corregir: esas decisiones (p. ej. si algo es widget o feature, o si manda el
código o la spec) son tuyas. Lo que el revisor no puede verificar leyendo código no detiene el
flujo, pero al cerrar la feature Claude te lista los ítems de "No verificable leyendo código" para
que los compruebes a mano. Si no hay nada que decidir, corrige todo "Bloqueantes" y "A corregir", pasa `/verify` y vuelve a lanzar el
revisor hasta que dé OK. Si tras dos rondas sigue en CAMBIOS, o Claude discrepa de un hallazgo, para
y te consulta en vez de seguir iterando. Si un hallazgo no te convence, la regla se discute en
`CLAUDE.md`, no se ignora en silencio.

**Casos sembrados.** Un caso sembrado es un defecto que se introduce a propósito en un diff de
prueba para comprobar que el revisor lo encuentra.

- **Cuándo:** al cambiar el prompt del revisor, su hook o las reglas que aplica, y cuando un
  informe haga dudar de que sigue viendo lo que debe.
- **Cómo:** se siembra el defecto en la copia de trabajo, se lanza el revisor como en el flujo
  (objetivo y requisitos) sin decirle qué hay sembrado, y se deshace el sembrado después.
- **Qué comprobar:** que el informe señala el defecto en la sección que toca y con la severidad
  esperada, y que no lo descarta como conocido. Si no lo encuentra, el fallo es del prompt: se
  corrige y se repite el caso.

El catálogo, con el texto exacto de cada sembrado y el resultado esperado, vive fuera del repo,
en `~/.claude-seeded-cases/fakestore-lab/`: si estuviera en el repo, el revisor podría leerlo y
reconocer el sembrado. `reviewer-readonly` le deniega leerlo.

## Añadir o cambiar un subagente

1. Markdown en `.claude/agents/<nombre>.md` con frontmatter (`name`, `description`, `tools`…). La
   referencia de campos está en la [documentación de subagentes](https://code.claude.com/docs/en/sub-agents).
2. Referenciar las secciones de `CLAUDE.md` en vez de copiarlas: el subagente ya las carga, y una
   copia se desincroniza. Las reglas de `.claude/rules/` con `paths` no tienen por qué estar
   cargadas en el subagente: si las necesita, que las lea él, como hace `repo-reviewer`.
   Un hook que solo debe afectar al subagente se declara en su frontmatter (`hooks`), con el
   script en `.claude/hooks/` y su test como cualquier otro (ver "Añadir o cambiar un hook").
   Que el matcher cubra las herramientas y que el script exista se comprueba en
   `test/claude-agents.test.ts`. Cuando cambia un subagente, `check.sh` (en los dos modos) ejecuta
   ese test y, si el CLI de `claude` está en el `PATH`, `claude plugin validate --strict .claude/agents`.
3. Abrir una sesión nueva (los subagentes se cargan al arrancar) y comprobar que carga:
   - al escribir `@` y parte del nombre, el autocompletado muestra `<nombre> (agent)`. Escrito a
     mano, `@agent-<nombre>` solo sugiere ficheros, y `/agents` ya no abre el asistente (desde la
     v2.1.198);
   - `claude plugin validate .claude/agents` pasa: detecta un frontmatter YAML mal formado, que
     hace que el subagente se omita sin aviso. No detecta un campo mal escrito ni un matcher roto.
4. Actualizar este documento y, si es un paso del flujo, "Flujo de trabajo" en `CLAUDE.md`.

## Añadir o cambiar un hook

1. Script Node `.mjs` en `.claude/hooks/` que lea el JSON del evento por stdin. El contrato de
   entrada y salida de cada evento está en la
   [referencia de hooks](https://code.claude.com/docs/en/hooks).
2. Test de caja negra en `test/claude-hooks.test.ts`: lanzar el script con un payload y comprobar su
   salida. El modo rápido de `check.sh` los ejecuta en cuanto cambia algo en `.claude/hooks/` (con
   `test/claude-agents.test.ts`, que comprueba que exista el hook del frontmatter de `repo-reviewer`), y
   ESLint lintea los scripts (bloque `.claude/hooks/**/*.mjs` de `eslint.config.js`).
3. Registrarlo en `.claude/settings.json`. Si solo debe afectar a un subagente, en el `hooks` de
   su frontmatter: en `settings.json` actuaría sobre todas las sesiones.
4. Abrir una sesión nueva de Claude Code (los hooks se cargan al arrancar) y comprobar con `/hooks`
   que aparece.
5. Actualizar este documento.

Un hook de **git** (no de Claude Code) va en `.githooks/`, en `sh` y sin extensión, con modo
ejecutable (`git update-index --chmod=+x`; `.gitattributes` lo deja en LF). Su test, en
`test/git-hooks.test.ts`, hace que git lo ejecute en un repo temporal con las herramientas
externas falseadas en el `PATH`.
