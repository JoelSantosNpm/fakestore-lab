import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <main className="mx-auto flex max-w-7xl flex-col items-start gap-3 px-4 py-16">
      <p className="font-mono text-sm text-muted-foreground">404</p>
      <h1 className="text-2xl font-bold">Página no encontrada</h1>
      <Link to="/" className="text-primary underline underline-offset-4">
        Volver al catálogo
      </Link>
    </main>
  );
}
