import { Outlet } from 'react-router-dom';
import { DevToolsPanel } from '@/widgets/devtools-panel';
import { Header } from '@/widgets/header';

export function RootLayout() {
  return (
    <>
      <Header />
      <Outlet />
      <DevToolsPanel />
    </>
  );
}
