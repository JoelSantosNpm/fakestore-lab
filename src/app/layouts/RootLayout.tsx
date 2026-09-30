import { Outlet } from 'react-router-dom';
import { CartSheet } from '@/widgets/cart-sheet';
import { DevToolsPanel } from '@/widgets/devtools-panel';
import { Header } from '@/widgets/header';

export function RootLayout() {
  return (
    <>
      <Header />
      <Outlet />
      <CartSheet />
      <DevToolsPanel />
    </>
  );
}
