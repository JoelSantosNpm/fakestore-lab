import { Link } from 'react-router-dom';
import { DevToolsToggle } from '@/features/toggle-devtools';
import { ThemeToggle } from '@/features/toggle-theme';
import { Badge } from '@/shared/ui/badge';

export function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-4 px-4">
        <Link to="/" className="flex items-center gap-2 font-semibold">
          FakeStore Labs
          <Badge variant="secondary" className="font-mono text-[0.65rem]">
            DEV / LABS
          </Badge>
        </Link>

        <div className="ml-auto flex items-center gap-1">
          <ThemeToggle />
          <DevToolsToggle />
        </div>
      </div>
    </header>
  );
}
