# CLAUDE.md — FakeStore Labs

## Contexto del proyecto

SPA de e-commerce (React 19 + TypeScript + Vite) que consume `https://fakestoreapi.com/products`,
con panel interno de DevTools/Feature Flags, experimentos A/B y analytics en tiempo real.
La especificación funcional completa (pantallas, estados, copy) vive en `docs/SPEC.md`.
Consúltalo al planificar una feature, no lo dupliques aquí.

Es un proyecto de **portfolio**: el `DevToolsPanel` debe estar siempre visible, también en build de producción — es la prueba de que el sistema de flags/experimentos/analytics funciona de verdad. No añadir lógica que lo oculte o lo condicione por `NODE_ENV`.

## Stack (fijo — no proponer alternativas sin justificar)

- Core: React 19 + TypeScript strict (`"strict": true`) + Vite
- UI: Tailwind CSS v4 + Shadcn UI (Base UI)
- Notificaciones/toasts: Sileo — exclusivamente, no usar otra librería de toasts
- Iconos/animación: lucide-react + framer-motion
- Enrutado: react-router-dom v7
- Estado remoto: TanStack Query v5 (caché, retries, isLoading/isError)
- Estado local/global: Zustand + middleware `persist` (localStorage) — carrito, tema, flags, experimentos, analytics
- Formularios: react-hook-form + Zod (resolver)
- Testing: Vitest + Testing Library (jsdom), MSW para la red en tests, Playwright para E2E
- Lint: ESLint + React Doctor

## Arquitectura — Feature-Sliced Design

El repo es una **SPA única** (sin monorepo): un solo `package.json` en la raíz y todo el código en `src/`.

Capas estrictas, de arriba a abajo: `app → pages → widgets → features → entities → shared`.

```
src/
├── app/       providers, router, estilos globales
├── pages/
├── widgets/
├── features/
├── entities/  schemas Zod (fuente de verdad de los tipos)
└── shared/    ui/ (primitivas Shadcn), lib/, api/, config/
```

Las primitivas de Shadcn se instalan en `src/shared/ui/` (ver `components.json`) y se importan como
`@/shared/ui/<componente>`. El alias `@/` apunta a `src/`.

Reglas no negociables:

- Una capa solo puede importar de capas inferiores, nunca de superiores ni de su misma capa entre slices distintos.
- Cada slice expone su API pública solo vía `index.ts`; prohibido importar de rutas internas de otro slice.
- Antes de crear un componente, hook, función o constante nuevos, comprobar si ya existe en `shared` o en la capa correspondiente — no duplicar.
- Los eventos de analytics solo los emiten los emisores de la tabla de `.claude/rules/analytics.md`; las entities nunca emiten.
- Si no está claro en qué capa encaja algo nuevo (p. ej. si DevTools/Analytics es `feature` o `widget`), preguntar antes de asumir en vez de decidir y seguir — evita refactors posteriores por una mala ubicación inicial.
- Si un slice necesita de verdad otro slice de **su misma capa**, exponerlo con la notación `@x` de FSD
  (`entities/product/@x/cart.ts`) e importarlo como `@/entities/product/@x/cart`. Nunca con un import normal.
- Las reglas de capas, `index.ts`, `@x` y rutas relativas están **enforzadas por ESLint** (`no-restricted-imports`
  en `eslint.config.js`): `pnpm lint` falla con alias `@/` o ruta relativa, a ruta interna o a barrel. Su test es
  `test/fsd-boundaries.test.ts` (si tocas `LAYERS`, `SLICED_LAYERS` o los patrones, dice si la regla sigue
  mordiendo). ESLint **no** comprueba que `@x/<nombre>` lo consuma solo el slice `<nombre>`: eso es convención.
- Dentro de un slice se importa con rutas relativas; el alias `@/` es para cruzar de capa.

Qué hace cada capa (los slices concretos, con `ls src/<capa>`):

- `entities/`: schema Zod + store/API + UI de la entidad. Cruces `@x` existentes: `product/@x/cart`, `feature-flags/@x/analytics`.
- `features/`: orquestan entidades y emiten casi todos los eventos de analytics.

Segmentos de un slice: `model/` (schema, store, acciones), `lib/` (funciones puras), `api/` (queries),
`ui/`, `@x/`. Los tests van junto al fichero que prueban (`*.test.ts(x)`).

## Tipos y validación

- Todo tipo de dominio se infiere de un schema Zod con `z.infer<typeof XSchema>`. Nunca escribir una interface a mano que duplique un schema existente.
- Los schemas viven en `entities/<entidad>` y son la fuente de verdad — si cambia el shape de un dato, se cambia el schema primero.

## Convenciones del proyecto

Cómo se hacen aquí las cosas que se repiten (lo genérico de FSD, React o las librerías vive en sus
skills y en Context7). Cada línea apunta a un ejemplo canónico: seguirlo en vez de inventar una variante.

**Reglas por ruta** — viven en `.claude/rules/` y Claude Code las carga al leer o editar un fichero
que coincide con sus `paths`. Al planificar, lee las que vaya a tocar el cambio:

- `.claude/rules/datos-y-estado.md` — queries, stores persistidos, acciones con efectos y toasts (`api/`, `model/`).
- `.claude/rules/analytics.md` — `track()` y la tabla de eventos con su emisor y payload.
- `.claude/rules/testing.md` — cómo se escriben los tests: render, MSW, stores, mocks y helpers de E2E.
- `.claude/rules/guardarrailes.md` — hooks, skills, subagentes, hooks de git, workflows y ESLint.
  Se lee antes de crear un hook, una skill, un subagente o una regla.

**Mantenimiento (obligatorio al implementar)**

- Al introducir un patrón que otro código deberá repetir, o al cambiar uno, se actualiza en el mismo
  commit la regla de `.claude/rules/` cuyos `paths` lo cubren (o este fichero, si es transversal). Lo
  mismo con un evento de analytics nuevo o modificado, y con `docs/SPEC.md` y `README.md` si el cambio les afecta.
- Si has tenido que leer código para averiguar cómo se hace algo que no estaba aquí ni en `.claude/rules/`, añádelo.
- Una línea por convención con su fichero de ejemplo; nunca código copiado. Lo que deja de usarse se borra.
- Presupuesto, que comprueba `check.sh`: lo que se carga siempre (este fichero y las reglas sin `paths`)
  no pasa de 200 líneas, cada regla con `paths` no pasa de 60, cada glob coincide con algún fichero y
  cada regla está en "Reglas por ruta". Lo que solo importa en un caso concreto va a `docs/`, con un
  enlace aquí que diga cuándo leerlo.

## Gotchas

Trampas y decisiones reales que costó resolver, para no redescubrirlas. Se añade una al cerrar una
tarea en la que apareció una; una línea con la causa y dónde se ve, no un resumen del diff.

- Windows con `core.autocrlf=true`: `prettier --check` marca todos los ficheros por los CRLF de la
  copia de trabajo, pero el repo está en LF y CI no pasa Prettier. Se comprueba quitando los `\r`:
  `tr -d '\r' < f | pnpm exec prettier --stdin-filepath f --check`.
- `pnpm lint:react` imprime avisos y sale con 0: cuenta el exit code, no que haya avisos.
- axe a media animación mide contrastes falsos: `expectNoA11yViolations` espera a que acaben (`e2e/a11y.ts`).
- Al escribir `\uFEFF` con las herramientas de edición, quedó en el fichero el carácter invisible en vez
  de la secuencia de escape. ESLint lo detecta (`no-irregular-whitespace`), y el script
  (`.claude/skills/verify/scripts/check-instructions.mjs`) lo resuelve con `charCodeAt(0) === 0xfeff`.

## Alcance de testing (obligatorio para toda feature nueva)

- **`entities/` (schemas Zod):** test unitario por schema — casos válidos e inválidos (parse/safeParse).
- **`features/` (lógica de negocio, stores de Zustand, hooks):** test unitario de la lógica aislada de la UI.
- **`widgets/` con lógica de estado propia (p. ej. ProductGrid, CartSheet, DevToolsPanel):** test de integración con Testing Library — interacción de usuario y estado resultante, no snapshots vacíos.
- **Flujos críticos completos:** test E2E con Playwright — como mínimo: filtrar/ordenar catálogo → añadir al carrito → completar checkout tradicional, y el flujo de checkout express (`express_checkout_flow === true`).
- No se considera "hecho" un PR que añade lógica nueva sin su test correspondiente en el nivel que le toca, aunque `vitest run` pase en verde (un pase en verde sin tests nuevos no cuenta como cobertura).

## Quality gates (deben pasar en local antes de pedir review)

```bash
pnpm typecheck    # tsc -b --noEmit (sigue las project references)
pnpm lint         # eslint (incluye el enforcement de capas FSD)
pnpm lint:react   # react-doctor
pnpm test         # unit/integration (Vitest)
pnpm e2e          # e2e (Playwright; construye y sirve el build de producción con vite preview)
```

La skill `verify` los ejecuta con `.claude/skills/verify/scripts/check.sh`: rápido mientras se itera
(typecheck, más eslint y `vitest related` de lo cambiado respecto a main) y `full` (los cinco) al
cerrar. Los dos modos miden también el presupuesto de las instrucciones (`check-instructions.mjs`,
ver "Mantenimiento"). Además revisa el diff en busca de tests debilitados y de reglas que ESLint no
cubre.

Gestor de paquetes: **pnpm** (versión en `packageManager`); nunca npm/yarn ni commitear `package-lock.json`: el lockfile es `pnpm-lock.yaml`.

Los E2E corren con la API mockeada (`e2e/catalog-mock.ts`) y pasan axe (`@axe-core/playwright`) en los
flujos críticos: una violación de accesibilidad rompe `pnpm e2e`.

CI (`.github/workflows/ci.yml`) ejecuta typecheck, lint, lint:react, unit/integration tests y el build de producción, y gitleaks sobre todo el historial (job `secrets`), en cada push/PR; Playwright corre en un job aparte (más lento) en cada PR y en cada push a main. Ningún PR se considera terminado si no pasa esto en local primero — no confiar en que CI lo detecte por ti.

## Flujo de trabajo

Loop estándar por feature: planificar → implementar → `/verify` → `repo-reviewer` → `/code-review` → `/verify full` → commit/PR.

- Planificar: `docs/SPEC.md` es la fuente del requisito funcional; el plan concreta qué parte cubre cada
  tarea. Decidir en qué capa va cada pieza (y preguntar si no está claro) antes de escribir código.
- Implementar respetando las capas FSD y las convenciones; `/verify` rápido al iterar y tras cada corrección.
- Subagente `repo-reviewer` tras `/verify`, con el objetivo y los requisitos (plan o sección de SPEC).
  Si "Preguntas para el usuario" no está vacía o hay un "alinear uno de los dos", parar y preguntar antes
  de corregir: esas decisiones no se toman solas. Si no, corregir todo "Bloqueantes" y "A corregir", pasar
  `/verify` y relanzarlo hasta OK. Si tras dos rondas sigue en CAMBIOS, o discrepas de un hallazgo, parar y consultar.
  Cuando el usuario aprueba los cambios de instrucciones (CLAUDE.md, `.claude/rules/`) que lista en
  "Preguntas", al relanzarlo se le pasan literalmente como "Cambios de instrucciones aprobados": no
  detienen el flujo; uno nuevo o distinto vuelve a "Preguntas" y lo detiene.
- `/code-review` siempre, aunque el cambio parezca trivial, con nivel según el riesgo: `low` si solo toca
  docs, tests o config sin lógica; `high` si toca `entities/`, checkout, flags/experimentos/analytics,
  hooks o el enforcement de ESLint; `medium` el resto. Con `pnpm-lock.yaml` en el diff, pasar como
  objetivo las rutas con código. Incluye comprobar que una convención nueva o cambiada esté en su regla
  de `.claude/rules/` (o en "Convenciones").
- `/verify full` al cerrar, antes del commit o PR, y cuando `check.sh` lo pida; se repite tras corregir un fallo. Nada se da por terminado sin su informe.
- Al cerrar, listar al usuario lo "No verificable leyendo código" para que lo pruebe a mano, y anotar en "Gotchas" la trampa o decisión que costó resolver.

## Convenciones de commit/PR

- Un commit = una unidad de trabajo coherente con el plan de la feature.
- El mensaje de PR debe enlazar qué parte de `docs/SPEC.md` implementa.

# Compact instructions

Al compactar, conservar: lo que pidió el usuario y las decisiones con su porqué, ficheros tocados,
estado de los gates (último resultado de `check.sh`), fallos aún abiertos y lo pendiente. Descartar:
salidas completas de comandos y tests, contenido de ficheros leídos (se pueden releer) e intentos
fallidos ya resueltos. Un fallo resuelto que no era obvio debe estar ya en "Gotchas"; si no, una
línea en el resumen para añadirlo.
