import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sileo';
import 'sileo/styles.css';
import { useThemeStore } from '@/features/toggle-theme';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 5 * 60 * 1000, retry: 2 },
  },
});

export function Providers({ children }: { children: ReactNode }) {
  const theme = useThemeStore((state) => state.theme);

  return (
    <QueryClientProvider client={queryClient}>
      {children}
      <Toaster position="top-center" theme={theme} />
    </QueryClientProvider>
  );
}
