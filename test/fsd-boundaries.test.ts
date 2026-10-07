// @vitest-environment node
import path from 'node:path';
import { ESLint } from 'eslint';
import { beforeAll, describe, expect, it } from 'vitest';

const root = path.resolve(import.meta.dirname, '..');
const eslint = new ESLint({ cwd: root });

async function boundaryErrors(file: string, source: string) {
  const [result] = await eslint.lintText(`import '${source}';\n`, {
    filePath: path.join(root, file),
  });
  return result.messages.filter((message) => message.ruleId === 'no-restricted-imports');
}

describe('límites de capas FSD (eslint.config.js)', () => {
  // La primera pasada carga la config y los plugins de ESLint: que no cuente contra el timeout de un caso.
  beforeAll(async () => {
    await boundaryErrors('src/app/App.tsx', 'react');
  }, 60_000);

  it.each([
    // Capa superior
    ['src/entities/cart/model/store.ts', '@/features/add-to-cart'],
    ['src/entities/cart/model/store.ts', '../../../features/add-to-cart'],
    ['src/shared/lib/utils.ts', '@/entities/product'],
    ['src/shared/lib/utils.ts', '../../entities/product'],
    ['src/features/add-to-cart/ui/Button.tsx', '@/widgets/header'],
    // Otro slice de la misma capa: barrel pelado o ruta interna, con alias o relativa
    ['src/entities/cart/model/store.ts', '@/entities/product'],
    ['src/entities/cart/model/store.ts', '@/entities/product/model/schema'],
    ['src/entities/cart/model/store.ts', '../../product'],
    ['src/entities/cart/model/store.ts', '../../product/model/schema'],
    ['src/features/add-to-cart/index.ts', '../toggle-flag'],
    ['src/pages/catalog/ui/CatalogPage.tsx', '@/pages/checkout'],
    // Ruta interna de un slice de una capa inferior
    ['src/features/add-to-cart/ui/Button.tsx', '@/entities/product/model/schema'],
    ['src/app/App.tsx', '@/pages/catalog/ui/CatalogPage'],
    ['src/app/App.tsx', '../pages/catalog'],
    // @x solo es para slices de la misma capa
    ['src/widgets/header/ui/Header.tsx', '@/entities/product/@x/cart'],
  ])('%s no puede importar %s', async (file, source) => {
    expect(await boundaryErrors(file, source)).toHaveLength(1);
  });

  it.each([
    ['src/entities/cart/model/store.ts', '@/entities/product/@x/cart'],
    ['src/entities/cart/model/store.ts', './schema'],
    ['src/entities/cart/model/store.ts', '../lib/totals'],
    ['src/entities/cart/model/store.ts', '@/shared/lib/utils'],
    ['src/entities/cart/model/store.ts', 'zod'],
    ['src/features/add-to-cart/ui/Button.tsx', '@/entities/product'],
    ['src/features/add-to-cart/ui/Button.tsx', '@/shared/ui/button'],
    ['src/pages/catalog/ui/CatalogPage.tsx', '@/widgets/header'],
    ['src/app/App.tsx', '@/pages/catalog'],
    ['src/app/App.tsx', './providers'],
    ['src/shared/ui/button.tsx', '@/shared/lib/utils'],
    ['src/shared/ui/button.tsx', '../lib/utils'],
  ])('%s puede importar %s', async (file, source) => {
    expect(await boundaryErrors(file, source)).toHaveLength(0);
  });
});
