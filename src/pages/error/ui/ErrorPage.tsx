import { Button } from '@/shared/ui/button';

export function ErrorPage() {
  return (
    <main className="mx-auto flex max-w-7xl flex-col items-start gap-3 px-4 py-16">
      <h1 className="text-2xl font-bold">Algo ha fallado</h1>
      <p className="text-muted-foreground">Ha ocurrido un error inesperado al mostrar la página.</p>
      <Button onClick={() => window.location.reload()}>Recargar</Button>
    </main>
  );
}
