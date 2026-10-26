---
paths:
  - '**/*.test.ts'
  - '**/*.test.tsx'
  - 'e2e/**'
  - 'src/shared/lib/testing/**'
  - 'playwright.config.ts'
---

# Cómo se escriben los tests

Qué nivel de test exige cada capa está en "Alcance de testing" de `CLAUDE.md`; aquí, cómo se
escriben. Cada línea apunta a un ejemplo canónico.

- `renderWithProviders(ui, { route, path })` (`shared/lib/testing/render.tsx`): router en memoria y
  QueryClient sin reintentos; la URL actual se lee en `getByTestId('location')`.
- MSW con `onUnhandledRequest: 'error'`: cada test registra sus handlers con `server.use(...)`.
  Fixtures con `makeProduct(overrides)` (`shared/lib/testing/products.ts`).
- Stores en `beforeEach`: `localStorage.clear()` y `useXStore.setState(useXStore.getInitialState(), true)`.
  Sileo se mockea con `vi.mock('sileo', ...)`. Ejemplo: `widgets/cart-sheet/ui/CartSheet.test.tsx`.
- E2E: `mockCatalog(page)` (`e2e/catalog-mock.ts`) y `expectNoA11yViolations(page)` (`e2e/a11y.ts`).
  Los helpers compartidos entre specs viven en ficheros propios de `e2e/`, nunca dentro de un `*.spec.ts`.
