import { SquareTerminal } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { useDevToolsStore } from '../model/store';

export function DevToolsToggle() {
  const isOpen = useDevToolsStore((state) => state.isOpen);
  const toggle = useDevToolsStore((state) => state.toggle);

  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={isOpen ? 'Cerrar DevTools' : 'Abrir DevTools'}
      aria-expanded={isOpen}
      onClick={toggle}
    >
      <SquareTerminal />
    </Button>
  );
}
