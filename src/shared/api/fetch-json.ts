import type { z } from 'zod';
import { API_BASE_URL } from '../config/api';

export class HttpError extends Error {
  readonly status: number;

  constructor(status: number, url: string) {
    super(`HTTP ${status} en ${url}`);
    this.name = 'HttpError';
    this.status = status;
  }
}

/** GET a la API validando la respuesta contra un schema Zod: lo que no encaja, lanza. */
export async function fetchJson<Schema extends z.ZodType>(
  path: string,
  schema: Schema,
  signal?: AbortSignal,
): Promise<z.infer<Schema>> {
  const url = `${API_BASE_URL}${path}`;
  const response = await fetch(url, { signal });
  if (!response.ok) throw new HttpError(response.status, url);
  return schema.parse(await response.json());
}
