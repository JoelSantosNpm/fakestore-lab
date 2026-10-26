---
paths:
  - 'src/app/router.tsx'
  - 'src/features/**'
  - 'src/widgets/**'
  - 'src/entities/analytics/**'
---

# Analytics

`useAnalyticsStore.getState().track(type, payload)`.

| Evento                | Emisor                 | Payload                           |
| --------------------- | ---------------------- | --------------------------------- |
| `page_view`           | `app/router.tsx`       | `{ path }`                        |
| `product_clicked`     | `widgets/product-grid` | `{ productId, title }`            |
| `add_to_cart`         | `features/add-to-cart` | `{ productId, title, price }`     |
| `experiment_exposure` | `features/add-to-cart` | `{ experiment, variant, source }` |
| `remove_from_cart`    | `features/edit-cart`   | `{ productId, title, quantity }`  |
| `checkout_started`    | `features/checkout`    | `{ flow, itemCount, total }`      |
| `checkout_completed`  | `features/checkout`    | `{ flow, itemCount, total }`      |
| `flag_changed`        | `features/toggle-flag` | `{ flag, value }` ¹               |

¹ `value`: `boolean` al cambiar un flag; nombre de la variante (`string`) al forzar o reasignar `cta_button_color`.
