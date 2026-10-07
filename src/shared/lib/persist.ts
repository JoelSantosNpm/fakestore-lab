import type { z } from 'zod';

/**
 * `merge` para el middleware `persist` de Zustand: solo acepta lo rehidratado de localStorage si
 * encaja con el schema; si no, se queda con el estado inicial.
 */
export function mergeValidated<Schema extends z.ZodType<object>>(schema: Schema) {
  return <State extends z.infer<Schema>>(persisted: unknown, current: State): State => {
    const result = schema.safeParse(persisted);
    return result.success ? { ...current, ...result.data } : current;
  };
}
