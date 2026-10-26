---
paths:
  - 'src/**/api/**'
  - 'src/**/model/**'
  - 'src/shared/lib/persist.ts'
  - 'src/app/providers.tsx'
---

# Datos remotos, estado y efectos

Convenciones del proyecto (ver "Convenciones" en `CLAUDE.md`): cada línea apunta a un ejemplo
canónico; seguirlo en vez de inventar una variante.

**Datos remotos**

- `fetchJson(path, Schema, signal)` (`shared/api/fetch-json.ts`) valida la respuesta con Zod. Cada
  entidad expone sus queries como fábricas de `queryOptions`: `entities/product/api/products.ts`.

**Estado y efectos**

- Store persistido: `persist` con `name: 'fakestore-labs:<x>'`, `version`, `partialize` y
  `merge: mergeValidated(PersistedSchema)` (`shared/lib/persist.ts`). Ejemplo: `entities/cart/model/store.ts`.
- Una acción con efectos (store + analytics + toast) es una función plana en `features/<x>/model/`
  que usa `getState()`, no un hook. Ejemplo: `features/add-to-cart/model/actions.ts`.
- Toasts con `sileo` desde `features/*/model`; el `<Toaster>` está en `app/providers.tsx`.
