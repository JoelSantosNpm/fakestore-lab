import { createBrowserRouter } from 'react-router-dom';
import { useAnalyticsStore } from '@/entities/analytics';
import { CatalogPage } from '@/pages/catalog';
import { CheckoutPage } from '@/pages/checkout';
import { ErrorPage } from '@/pages/error';
import { NotFoundPage } from '@/pages/not-found';
import { ProductPage } from '@/pages/product';
import { RootLayout } from './layouts/RootLayout';

export function createAppRouter() {
  const router = createBrowserRouter([
    {
      element: <RootLayout />,
      errorElement: <ErrorPage />,
      children: [
        { path: '/', element: <CatalogPage /> },
        { path: '/products/:id', element: <ProductPage /> },
        { path: '/checkout', element: <CheckoutPage /> },
        { path: '*', element: <NotFoundPage /> },
      ],
    },
  ]);

  // page_view por navegación, fuera de React: un efecto lo duplicaría bajo StrictMode.
  let lastKey: string | undefined;
  const trackPageView = ({ location, navigation }: typeof router.state) => {
    if (navigation.state !== 'idle' || location.key === lastKey) return;
    lastKey = location.key;
    useAnalyticsStore.getState().track('page_view', { path: location.pathname + location.search });
  };
  trackPageView(router.state);
  router.subscribe(trackPageView);

  return router;
}
