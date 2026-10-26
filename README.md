# FakeStore Labs

SPA de e-commerce (React 19 + TypeScript + Vite) que consume [fakestoreapi.com](https://fakestoreapi.com/products),
con panel interno de DevTools/Feature Flags, experimentos A/B y analytics en tiempo real.

- **Arquitectura, stack, convenciones del proyecto y quality gates:** [`CLAUDE.md`](./CLAUDE.md), y
  las convenciones que solo aplican a ciertas rutas (datos y estado, analytics, tests,
  guardarraíles) en [`.claude/rules/`](./.claude/rules/)
- **Especificación funcional y UI/UX:** [`docs/SPEC.md`](./docs/SPEC.md)

## Puesta en marcha

```bash
pnpm install
pnpm exec playwright install chromium  # navegador de los tests E2E (una vez)
pnpm dev                              # http://localhost:5173
```

Requiere pnpm 10.29.3 (fijado en `packageManager`; con Corepack: `corepack enable`).

Al clonar, sigue [`docs/setup.md`](./docs/setup.md): lo que el repo no puede dejar configurado solo
(gitleaks y el hook de pre-commit, skills de terceros y ajustes de GitHub). `/check-setup` en
Claude Code comprueba qué falta sin cambiar nada.

`pnpm-workspace.yaml` endurece la instalación: rechaza versiones con menos de 7 días o peor
firmadas que las anteriores. Si `pnpm install` bloquea un paquete, ver
[`docs/SPEC.md` § 5](./docs/SPEC.md#5-cadena-de-suministro-dependencias) antes de tocar nada.

## Scripts

| Script               | Qué hace                                                         |
| -------------------- | ---------------------------------------------------------------- |
| `pnpm dev`           | Servidor de desarrollo de Vite                                   |
| `pnpm build`         | Typecheck + build de producción                                  |
| `pnpm preview`       | Sirve el build de producción                                     |
| `pnpm typecheck`     | `tsc -b --noEmit` (sigue las project references)                 |
| `pnpm lint`          | ESLint, incluido el enforcement de capas FSD                     |
| `pnpm lint:react`    | React Doctor                                                     |
| `pnpm test`          | Tests unitarios y de integración (Vitest)                        |
| `pnpm test:coverage` | Tests con informe de cobertura                                   |
| `pnpm e2e`           | Tests E2E (Playwright; construye y sirve el build de producción) |
| `pnpm format`        | Prettier                                                         |

Antes de pedir review deben pasar en local `typecheck`, `lint`, `lint:react`, `test` y `e2e`.
`bash .claude/skills/verify/scripts/check.sh full` los ejecuta todos y resume el resultado (sin
`full`, solo typecheck, ESLint y los tests de lo que cambia respecto a `main`). Los dos modos miden
además el presupuesto de `CLAUDE.md` y `.claude/rules/` y, si cambian, validan los subagentes y los
`SKILL.md` con `claude plugin validate`. Es el script de la skill `verify` de Claude Code.

Al trabajar con Claude Code, los hooks de `.claude/settings.json` aplican estas reglas
automáticamente:

- formatean y lintan cada fichero editado;
- bloquean comandos destructivos y npm/npx/yarn;
- impiden cerrar un turno con cambios mientras el modo rápido de `check.sh` esté en rojo.

Además, el subagente `repo-reviewer` (`.claude/agents/`) revisa cada feature: primero que cumpla
los requisitos que se le pasan (plan o sección de `docs/SPEC.md`) y después las reglas propias del
repo (capas FSD, reutilización, convenciones y nivel de los tests). Comprueba siempre, también sin
requisitos, que lo implementado no contradiga `docs/SPEC.md`: una contradicción impide el OK. Es
de solo lectura: su propio
hook solo le deja ejecutar git de consulta.

Qué hace cada uno, por qué existe y qué hacer cuando salta: [`docs/claude-code.md`](./docs/claude-code.md).
Para llevar esta infraestructura a otro proyecto: [`docs/reutilizar.md`](./docs/reutilizar.md).

## Despliegue

Pensado para Vercel: `vercel.json` reescribe todas las rutas a `index.html` para que el enrutado
del cliente funcione al recargar. Build: `pnpm build`; salida: `dist/`.

## Estructura

Feature-Sliced Design. Una capa solo puede importar de capas inferiores, y solo a través de la API
pública (`index.ts`) de cada slice — ESLint lo verifica.

```
src/
├── app/       providers, router, estilos globales
├── pages/
├── widgets/
├── features/
├── entities/  schemas Zod: fuente de verdad de los tipos de dominio
└── shared/    ui/ (primitivas Shadcn), lib/, api/, config/
```

## Añadir componentes de Shadcn

```bash
pnpm dlx shadcn@latest add <componente>
```

Se instalan en `src/shared/ui/` y se importan como `@/shared/ui/<componente>`.
