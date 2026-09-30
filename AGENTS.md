# AGENTS.md — FakeStore Labs

## Contexto del proyecto

SPA de e-commerce (React 19 + TypeScript + Vite) que consume `https://fakestoreapi.com/products`,
con panel interno de DevTools/Feature Flags, experimentos A/B y analytics en tiempo real.
La especificación funcional completa (pantallas, estados, copy) vive en `docs/SPEC.md`.
Consúltalo al planificar una feature (`/ce-plan`), no lo dupliques aquí.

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
- Testing unitario/integración: Vitest + Testing Library (jsdom)
- Mocking de red en tests: MSW
- Testing E2E: Playwright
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
- Antes de crear un componente/hook nuevo, comprobar si ya existe en `shared` o en la capa correspondiente — no duplicar.
- Si no está claro en qué capa encaja algo nuevo (p. ej. si DevTools/Analytics es `feature` o `widget`), preguntar antes de asumir en vez de decidir y seguir — evita refactors posteriores por una mala ubicación inicial.
- Si un slice necesita de verdad otro slice de **su misma capa**, exponerlo con la notación `@x` de FSD
  (`entities/product/@x/cart.ts`) e importarlo como `@/entities/product/@x/cart`. Nunca con un import normal.
- Estas reglas están **enforzadas por ESLint** (`no-restricted-imports` en `eslint.config.js`), no son
  solo documentación: `pnpm lint` falla si se rompen — tanto si el import se escribe con el alias
  `@/` como con una ruta relativa, y tanto si apunta a una ruta interna del otro slice como a su
  barrel pelado. El propio enforcement tiene test en `test/fsd-boundaries.test.ts`: si tocas `LAYERS`,
  `SLICED_LAYERS` o los patrones, ese test es el que dice si la regla sigue mordiendo.
  Lo que ESLint **no** comprueba: que `@x/<nombre>` lo consuma solo el slice `<nombre>` — eso es convención.
- Dentro de un slice se importa con rutas relativas; el alias `@/` es para cruzar de capa.

Mapa de slices actual:

- `entities/`: `product`, `cart`, `feature-flags`, `analytics`, `order` — schema Zod + store/API + UI de la entidad.
  Cruces: `product/@x/cart`, `feature-flags/@x/analytics`.
- `features/`: `add-to-cart`, `edit-cart`, `toggle-cart`, `catalog-filters`, `checkout`, `toggle-flag`,
  `toggle-devtools`, `toggle-theme` — orquestan entidades y emiten los eventos de analytics.
- `widgets/`: `header`, `product-grid`, `cart-sheet`, `devtools-panel`.
- `pages/`: `catalog`, `product`, `checkout`, `not-found`, `error`.

## Tipos y validación

- Todo tipo de dominio se infiere de un schema Zod con `z.infer<typeof XSchema>`. Nunca escribir una interface a mano que duplique un schema existente.
- Los schemas viven en `entities/<entidad>` y son la fuente de verdad — si cambia el shape de un dato, se cambia el schema primero.

## Alcance de testing (obligatorio para toda feature nueva)

- **`entities/` (schemas Zod):** test unitario por schema — casos válidos e inválidos (parse/safeParse).
- **`features/` (lógica de negocio, stores de Zustand, hooks):** test unitario de la lógica aislada de la UI.
- **`widgets/` con lógica de estado propia (ProductGrid, CartSheet, DevToolsPanel):** test de integración con Testing Library — interacción de usuario y estado resultante, no snapshots vacíos.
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

Gestor de paquetes: **pnpm** (versión fijada en `packageManager` de `package.json`). No usar npm/yarn
ni commitear `package-lock.json`; el lockfile es `pnpm-lock.yaml`.

Los E2E corren con la API mockeada (`e2e/catalog-mock.ts`) y pasan axe (`@axe-core/playwright`) en los
flujos críticos: una violación de accesibilidad rompe `pnpm e2e`.

CI (`.github/workflows/ci.yml`) ejecuta typecheck, lint, unit/integration tests y el build de producción en cada push/PR; Playwright corre en un job aparte (más lento) antes de mergear a main. Ningún PR se considera terminado si no pasa esto en local primero — no confiar en que CI lo detecte por ti.

## Flujo de trabajo (Compound Engineering)

Loop estándar por feature: `/ce-brainstorm` → `/ce-plan` → `/ce-work` → `/ce-code-review` → `/ce-compound`.

- `/ce-brainstorm` y `/ce-plan`: usar `docs/SPEC.md` como fuente del requisito funcional.
- `/ce-work`: implementar respetando las capas FSD y los quality gates de arriba.
- `/ce-code-review`: no saltarlo aunque el cambio parezca trivial.
- `/ce-compound`: registrar decisiones o gotchas reales (p. ej. un patrón de Zustand+persist que costó resolver), no un resumen genérico del diff.

## Convenciones de commit/PR

- Un commit = una unidad de trabajo coherente con el plan de `/ce-plan`.
- El mensaje de PR debe enlazar qué parte de `docs/SPEC.md` implementa.
