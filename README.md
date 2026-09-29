# FakeStore Labs

SPA de e-commerce (React 19 + TypeScript + Vite) que consume [fakestoreapi.com](https://fakestoreapi.com/products),
con panel interno de DevTools/Feature Flags, experimentos A/B y analytics en tiempo real.

- **Arquitectura, stack y quality gates:** [`AGENTS.md`](./AGENTS.md)
- **Especificación funcional y UI/UX:** [`docs/SPEC.md`](./docs/SPEC.md)

## Puesta en marcha

```bash
npm install
npm run dev          # http://localhost:5173
```

## Scripts

| Script | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo de Vite |
| `npm run build` | Typecheck + build de producción |
| `npm run preview` | Sirve el build de producción |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint, incluido el enforcement de capas FSD |
| `npm run lint:react` | React Doctor |
| `npm test` | Tests unitarios y de integración (Vitest) |
| `npm run test:coverage` | Tests con informe de cobertura |
| `npm run e2e` | Tests E2E (Playwright; levanta Vite solo) |
| `npm run format` | Prettier |

Antes de pedir review deben pasar en local `typecheck`, `lint`, `lint:react`, `test` y `e2e`.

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
npx shadcn@latest add <componente>
```

Se instalan en `src/shared/ui/` y se importan como `@/shared/ui/<componente>`.
