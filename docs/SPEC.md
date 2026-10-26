# 📋 Especificación Funcional & UI/UX (SPEC.md) — FakeStore Labs

## 1. Visión General del Proyecto

Aplicación SPA de E-Commerce desarrollada en React 19, TypeScript y Vite, estructurada estrictamente bajo **Feature-Sliced Design (FSD)**. Simula una tienda real conectada a `https://fakestoreapi.com/products`, con panel flotante de **DevTools / Feature Flags**, **Experimentos A/B** y **Analytics en tiempo real**.

---

> El stack tecnológico, arquitectura FSD, CI y testing viven en `CLAUDE.md` (raíz del repo) y en `.claude/rules/` — no se duplican aquí.

## 2. Especificación Detallada de UI/UX & Layouts

### 🟢 Header (`widgets/header` → `Header`)

- **Logotipo:** Texto "FakeStore Labs" con badge estilizado `DEV / LABS`.
- **Buscador Global:** Input con debounce que filtra productos por título.
- **Contador del Carrito:** Botón con icono de bolsa/carrito y badge con recuento dinámico. Abre `widgets/cart-sheet`.
- **Selector de Tema:** Botón Sol/Luna para alternar modo Claro/Oscuro (`.dark` en `<html>`).
- **Acceso DevTools:** Botón con icono de terminal que abre/cierra `widgets/devtools-panel`.

### 🟢 Controls Bar del Catálogo (`features/catalog-filters` → `CatalogControls`, en `pages/catalog`)

Barra de herramientas superior del catálogo con:

- **Selector de Categorías:** Filter Pills (`electronics`, `jewelery`, `men's clothing`, `women's clothing`, `Todas`).
- **Ordenación:** Desplegable (`Destacados` —orden de la API, por defecto—, `Precio: Menor a Mayor`, `Precio: Mayor a Menor`, `Mejor Valorados`).
- **Paginación:** Dropdown de ítems por página (`8`, `12`, `Todos`) y controles de página anterior/siguiente. (La API solo tiene 20 productos.)
- **Toggle de Layout (Grid / List):** Dos botones juntos con iconos de `lucide-react` (`LayoutGrid` vs `List`).
  - Cambia el estado global/local del layout a `'grid'` o `'list'`.

### 🟢 Renderizado del Catálogo (`widgets/product-grid` → `ProductGrid`)

#### A. Modo Grid (`viewMode === 'grid'`)

- Layout responsive (`grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6`).
- **Tarjeta Vertical (`entities/product` → `ProductCardGrid`):**
  - Card contenedora con borde sutil y hover elevation.
  - Imagen en contenedor cuadrado de altura fija (`h-48 w-full object-contain p-4`).
  - Tag de categoría en letra pequeña arriba.
  - Título con `line-clamp-2` (máximo 2 líneas) y font-semibold.
  - Rating de estrellas con nota numérica (`rating.rate`) y recuento (`rating.count`).
  - Precio grande formateado en USD.
  - Botón "Añadir al carrito" abajo del todo ocupando el 100% del ancho del card.

#### B. Modo Lista (`viewMode === 'list'`)

- Layout en columna única vertical (`flex flex-col gap-4`).
- **Tarjeta Horizontal (`entities/product` → `ProductCardList`):**
  - Card horizontal en layout flex de 3 columnas (`flex flex-col sm:flex-row items-center gap-4 p-4`).
  - **Columna 1 (Izquierda):** Imagen en contenedor de tamaño fijo (`w-32 h-32 object-contain flex-shrink-0`).
  - **Columna 2 (Centro):** Título completo en negrita, badge de categoría, estrellas de valoración y extracto de la descripción (`line-clamp-3`).
  - **Columna 3 (Derecha):** Precio destacado, disponibilidad (texto fijo "En stock": la API no da stock) y Botón "Añadir al carrito" con ancho adaptativo a la derecha.

#### C. Estilos Dinámicos del Botón CTA (Experimento A/B)

En ambos tipos de tarjetas, el botón "Añadir al carrito" aplica dinámicamente la variante de color dictada por la flag `cta_button_color`:

- `'blue'`: `bg-blue-600 hover:bg-blue-700 text-white`
- `'green'`: `bg-emerald-700 hover:bg-emerald-800 text-white` (emerald-600 con texto blanco no alcanza el contraste AA)
- `'violet'`: `bg-violet-600 hover:bg-violet-700 text-white`

### 🟢 Carrito Slide-over (`widgets/cart-sheet` → `CartSheet`)

- Drawer lateral deslizante desde la derecha.
- Lista con miniatura, título, precio unitario, selector `+` / `-` y papelera de reciclaje para eliminar.
- Muestra el subtotal y total.
- **Botón Checkout:**
  - Si `express_checkout_flow === false`: Navega a `/checkout`.
  - Si `express_checkout_flow === true`: Despliega un Modal Express de Pago en 1-Clic sobre el mismo carrito (`features/checkout` → `ExpressCheckoutDialog`).

### 🟢 Página de Pago Tradicional (`pages/checkout` → `CheckoutPage`)

- Layout a 2 columnas (Formulario a la izquierda, Resumen de compra a la derecha).
- Formulario Zod + `react-hook-form` (`features/checkout` → `CheckoutForm`):
  - Datos de Envío: Nombre, Email, Dirección, Ciudad, CP.
  - Datos de Pago: Tarjeta, Expiración, CVC.
- Al confirmar la compra: Notificación festiva mediante **Sileo**, borrado del carrito en Zustand y emisión del evento `checkout_completed` en Analytics.

### 🟢 Panel DevTools (`widgets/devtools-panel` → `DevToolsPanel`)

Siempre visible, también en build de producción — es una pieza central del portfolio, no una herramienta de debug a ocultar.

Panel flotante animado con Framer Motion en la esquina inferior con 3 pestañas:

1. **Feature Flags:** Switches para `shipping_banner_enabled` y `express_checkout_flow`.
2. **Experimentos A/B:** Selector de color para `cta_button_color` (`blue` | `green` | `violet`).
3. **Analytics Dashboard:** Feed en vivo de eventos con visualizador interactivo del payload JSON y botón de reseteo.

---

## 3. Schemas Zod & Inferencia Estricta de Tipos (`entities/`)

Todos los tipos de datos TypeScript se **inferirán obligatoriamente desde Zod** mediante `z.infer`:

> Sintaxis **Zod 4**. Ojo con los cambios respecto a Zod 3: `z.record()` ya no acepta un solo
> argumento (`z.record(z.string(), z.unknown())`), y los formatos de string son funciones de nivel
> superior (`z.url()`, `z.uuid()`) en lugar de métodos encadenados. La implementación viva de estos
> schemas está en `src/entities/`.

```typescript
import { z } from 'zod';

// 1. Producto Schema & Type
export const ProductSchema = z.object({
  id: z.number(),
  title: z.string(),
  price: z.number(),
  description: z.string(),
  category: z.string(),
  image: z.url(),
  rating: z.object({
    rate: z.number(),
    count: z.number(),
  }),
});
export type Product = z.infer<typeof ProductSchema>;

// 2. Cart Item Schema & Type
export const CartItemSchema = z.object({
  product: ProductSchema,
  quantity: z.number().int().positive(),
});
export type CartItem = z.infer<typeof CartItemSchema>;

// 3. Feature Flags Schema & Type
export const CTAColorEnum = z.enum(['blue', 'green', 'violet']);
export type CTAColorVariant = z.infer<typeof CTAColorEnum>;

// 'assigned': variante sorteada al azar para el visitante; 'override': elegida a mano en DevTools.
export const ExperimentSourceEnum = z.enum(['assigned', 'override']);
export type ExperimentSource = z.infer<typeof ExperimentSourceEnum>;

export const FeatureFlagsSchema = z.object({
  flags: z.object({
    shipping_banner_enabled: z.boolean(),
    express_checkout_flow: z.boolean(),
  }),
  experiments: z.object({
    cta_button_color: z.object({
      variant: CTAColorEnum,
      source: ExperimentSourceEnum,
    }),
  }),
});
export type FeatureFlags = z.infer<typeof FeatureFlagsSchema>;

// 4. Analytics Event Schema & Type
export const AnalyticsEventTypeEnum = z.enum([
  'page_view',
  'product_clicked',
  'add_to_cart',
  'remove_from_cart',
  'checkout_started',
  'checkout_completed',
  'experiment_exposure',
  'flag_changed',
]);
export type AnalyticsEventType = z.infer<typeof AnalyticsEventTypeEnum>;

export const AnalyticsEventSchema = z.object({
  id: z.uuid(),
  type: AnalyticsEventTypeEnum,
  timestamp: z.number(),
  payload: z.record(z.string(), z.unknown()).optional(),
  activeFlags: z.record(z.string(), z.union([z.boolean(), z.string()])),
});
export type AnalyticsEvent = z.infer<typeof AnalyticsEventSchema>;
```

---

## 4. Reglas de negocio

### Rutas

- `/` catálogo, `/products/:id` detalle de producto (destino de `product_clicked`), `/checkout` pago tradicional, cualquier otra → 404.

### Estado del catálogo

- Búsqueda, categoría, orden, ítems por página y página viven en los search params de la URL (enlaces compartibles). Los valores por defecto no se escriben y cambiar un filtro vuelve a la página 1.
- Estados: skeletons mientras carga; error con botón "Reintentar"; sin resultados con botón "Limpiar filtros".
- El layout `grid` / `list` es una preferencia persistida en localStorage.

### Totales y envío

- Envío: `$4.99` si el subtotal es menor de `$50`; gratis a partir de `$50`. Carrito vacío: `$0`. Sin impuestos.
- Los precios se muestran en USD con formato `en-US` (`$109.95`).
- `total = subtotal + envío`.
- Si `shipping_banner_enabled === true`, un banner sobre el Header anuncia "Envío gratis a partir de $50" y el carrito muestra cuánto falta para alcanzarlo.

### Experimento A/B `cta_button_color`

- A cada visitante se le asigna una variante al azar en su primera visita (`source: 'assigned'`), persistida en localStorage.
- El selector de DevTools fuerza una variante (`source: 'override'`); se puede volver a sortear.
- Al mostrarse el CTA se emite `experiment_exposure` una vez por sesión y variante.
- El dashboard de Analytics muestra, por variante: exposiciones, `add_to_cart` y `checkout_completed`.

### Checkout tradicional

- Schema del formulario: `CheckoutFormSchema` en `entities/order`. Nombre (≥ 2), email válido, dirección (≥ 5), ciudad (≥ 2), código postal (4–10 alfanuméricos), tarjeta de 13–19 dígitos que pasa Luhn, caducidad `MM/AA` no vencida, CVC de 3–4 dígitos.
- Los errores se muestran bajo cada campo al enviar.
- Con el carrito vacío, `/checkout` muestra un aviso y un enlace al catálogo en lugar del formulario.
- Al confirmar: toast de Sileo, carrito vacío, `checkout_completed` (`flow: 'standard'`) y vuelta al catálogo.
- Abrir el checkout desde el carrito emite `checkout_started` con el flujo (`standard` | `express`).

### Checkout express

- Modal sobre el carrito con el resumen del pedido, dirección y tarjeta de demo "guardadas" (`•••• 4242`) y un botón "Pagar ahora". Sin formulario.
- Al pagar: mismo efecto que el checkout tradicional (toast de Sileo, carrito vacío, `checkout_completed`).

### Persistencia

- Stores persistidos (carrito, flags/experimentos, analytics, tema, layout) con `version`; lo rehidratado se valida con su schema Zod y, si no encaja, se descarta.
- Analytics conserva como máximo los 200 eventos más recientes.

## 5. Cadena de suministro (dependencias)

Configurado en `pnpm-workspace.yaml`; `pnpm install` falla si una dependencia (directa o transitiva) no cumple:

- **`minimumReleaseAge: 10080`** — no se instalan versiones publicadas hace menos de 7 días.
- **`trustPolicy: no-downgrade`** — se rechaza una versión firmada con menos garantías (provenance / trusted publisher) que las anteriores del mismo paquete.
- **`trustPolicyIgnoreAfter: 43200`** — ese control solo se aplica a versiones de los últimos 30 días; evita falsos positivos en versiones antiguas (p. ej. backports como `semver@6.3.1`).
- **`trustPolicyExclude`** — excepciones revisadas a mano, siempre fijadas a una versión concreta y con el motivo en un comentario. Actual: `sileo@0.1.5`.
- Si un paquete se bloquea: revisar el diff con la versión anterior antes de añadir una excepción; nunca desactivar la política entera. Sin npm (el repo usa pnpm): `pnpm view <pkg>@<versión> dist.tarball` da la URL del tarball de cada versión; se descargan las dos, se descomprimen en carpetas distintas y se comparan con `git diff --no-index <a>/package <b>/package`.
