import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { mergeValidated } from './persist';

const merge = mergeValidated(z.object({ count: z.number() }));
const current = { count: 0, increment: () => {} };

describe('mergeValidated', () => {
  it('aplica lo persistido si encaja con el schema, conservando las acciones', () => {
    expect(merge({ count: 3 }, current)).toEqual({ count: 3, increment: current.increment });
  });

  it.each([
    ['shape inválido', { count: 'tres' }],
    ['nada persistido', undefined],
    ['basura', 'not-json'],
  ])('descarta %s y conserva el estado actual', (_case, persisted) => {
    expect(merge(persisted, current)).toBe(current);
  });
});
