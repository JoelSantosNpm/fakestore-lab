import js from '@eslint/js';
import pluginQuery from '@tanstack/eslint-plugin-query';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// Feature-Sliced Design: capas de arriba a abajo. Una capa solo importa de las que tiene debajo.
const LAYERS = ['app', 'pages', 'widgets', 'features', 'entities', 'shared'];
// Capas divididas en slices (`src/<capa>/<slice>/...`), cada uno con su API pública en `index.ts`.
const SLICED_LAYERS = ['pages', 'widgets', 'features', 'entities'];
// Niveles de carpeta dentro de un slice para los que se controla el `../` que se sale del slice.
const MAX_SLICE_DEPTH = 6;

const alt = (names) => names.join('|');
const layersAbove = (layer) => LAYERS.slice(0, LAYERS.indexOf(layer));
const layersBelow = (layer) => LAYERS.slice(LAYERS.indexOf(layer) + 1);

const upperLayers = (layer) => ({
  regex: `^@/(?:${alt(layersAbove(layer))})(?:/|$)`,
  message: `FSD: "${layer}" no puede importar de una capa superior.`,
});

const slicePrivatePaths = (layer) => ({
  regex: `^@/(?:${alt(layersBelow(layer).filter((l) => SLICED_LAYERS.includes(l)))})/[^/]+/.+`,
  message: 'FSD: importa el slice por su API pública (index.ts), no por una ruta interna.',
});

const sameLayerSlices = (layer) => ({
  regex: `^@/${layer}(?!/[^/]+/@x/[^/]+$)(?:/|$)`,
  message: `FSD: un slice de "${layer}" no importa de otro slice de su capa salvo vía @x; dentro del propio slice usa rutas relativas.`,
});

const relativeToOtherLayer = (layer) => ({
  regex: `^(?:\\.\\./)+(?:${alt(LAYERS.filter((l) => l !== layer))})(?:/|$)`,
  message: 'FSD: para importar de otra capa usa el alias "@/".',
});

const relativeOutOfSlice = (depth) => ({
  regex: `^\\.\\.(?:/\\.\\.){${depth}}(?:/|$)`,
  message: 'FSD: una ruta relativa no puede salir del slice; usa el alias "@/".',
});

const restrict = (files, patterns) => ({
  files,
  rules: { 'no-restricted-imports': ['error', { patterns }] },
});

// Cada fichero recibe una única configuración de `no-restricted-imports` (la última que le aplica),
// así que cada bloque lleva el juego completo de patrones para su capa.
const fsdBoundaries = [
  restrict(['src/app/**/*.{ts,tsx}'], [slicePrivatePaths('app'), relativeToOtherLayer('app')]),
  restrict(['src/shared/**/*.{ts,tsx}'], [upperLayers('shared'), relativeToOtherLayer('shared')]),
  ...SLICED_LAYERS.flatMap((layer) => {
    const base = [
      ...(layersAbove(layer).length ? [upperLayers(layer)] : []),
      sameLayerSlices(layer),
      ...(layersBelow(layer).some((l) => SLICED_LAYERS.includes(l))
        ? [slicePrivatePaths(layer)]
        : []),
    ];
    return [
      restrict([`src/${layer}/**/*.{ts,tsx}`], [...base, relativeToOtherLayer(layer)]),
      ...Array.from({ length: MAX_SLICE_DEPTH + 1 }, (_, depth) =>
        restrict(
          [`src/${layer}/*/${'*/'.repeat(depth)}*.{ts,tsx}`],
          [...base, relativeOutOfSlice(depth)],
        ),
      ),
    ];
  }),
];

export default defineConfig([
  globalIgnores([
    'dist',
    'coverage',
    'playwright-report',
    'test-results',
    '.agents',
    // Las de terceros son symlinks a .agents; las propias con script se lintan.
    '.claude/skills/*',
    '!.claude/skills/check-setup',
    '!.claude/skills/verify',
  ]),
  {
    // Hooks de Claude Code y scripts de skills propias: scripts Node sueltos, sin TypeScript.
    files: ['.claude/hooks/**/*.mjs', '.claude/skills/*/scripts/**/*.mjs'],
    extends: [js.configs.recommended],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
      jsxA11y.flatConfigs.recommended,
      pluginQuery.configs['flat/recommended'],
    ],
    languageOptions: {
      globals: globals.browser,
    },
  },
  {
    files: ['*.config.{ts,js}', 'test/**/*.ts', 'e2e/**/*.ts'],
    languageOptions: {
      globals: globals.node,
    },
  },
  {
    // Primitivas generadas por Shadcn: exportan variantes (cva) junto al componente, y el Label
    // genérico recibe su `htmlFor` de quien lo usa.
    files: ['src/shared/ui/**/*.tsx'],
    rules: {
      'react-refresh/only-export-components': 'off',
      'jsx-a11y/label-has-associated-control': 'off',
    },
  },
  {
    // Utilidades de test: nunca pasan por Fast Refresh.
    files: ['src/shared/lib/testing/**/*.tsx', 'src/**/*.test.tsx'],
    rules: { 'react-refresh/only-export-components': 'off' },
  },
  ...fsdBoundaries,
]);
