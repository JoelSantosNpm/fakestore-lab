import { Link } from 'react-router-dom';
import { SearchInput } from '@/features/catalog-filters';
import { CartButton } from '@/features/toggle-cart';
import { DevToolsToggle } from '@/features/toggle-devtools';
import { ThemeToggle } from '@/features/toggle-theme';
import { Badge } from '@/shared/ui/badge';
import { ShippingBanner } from './ShippingBanner';

export function Header() {
  return (
    <>
      <ShippingBanner />
      <header className="sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-4 px-4">
          <Link to="/" className="flex shrink-0 items-center gap-2 font-semibold">
            FakeStore Labs
            <Badge variant="secondary" className="hidden font-mono text-[0.65rem] sm:inline-flex">
              DEV / LABS
            </Badge>
          </Link>

          <SearchInput className="mx-auto w-full max-w-md" />

          <div className="flex shrink-0 items-center gap-1">
            <CartButton />
            <ThemeToggle />
            <DevToolsToggle />
          </div>
        </div>
      </header>
    </>
  );
}
