import { registerHooks } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

/**
 * Minimal zero-dependency Node v26 ESM hook for running unit tests directly
 * against Vite-style TypeScript modules in src/utils/*.ts:
 *  1. Resolves extensionless relative imports (e.g. './id', '../types/cinecore').
 *  2. Marks type-only imports from '../types/cinecore' with `import type` so
 *     Node's native type stripper omits them cleanly (tsconfig uses verbatimModuleSyntax: false).
 */
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (
      (specifier.startsWith('./') || specifier.startsWith('../')) &&
      context.parentURL &&
      !path.extname(specifier)
    ) {
      const parentDir = path.dirname(fileURLToPath(context.parentURL));
      const tsPath = path.resolve(parentDir, `${specifier}.ts`);
      if (existsSync(tsPath)) {
        return {
          url: pathToFileURL(tsPath).href,
          shortCircuit: true,
        };
      }
      const indexTsPath = path.resolve(parentDir, specifier, 'index.ts');
      if (existsSync(indexTsPath)) {
        return {
          url: pathToFileURL(indexTsPath).href,
          shortCircuit: true,
        };
      }
    }
    return nextResolve(specifier, context);
  },

  load(url, context, nextLoad) {
    if (url.endsWith('.ts') && !url.includes('/node_modules/')) {
      const filePath = fileURLToPath(url);
      const source = readFileSync(filePath, 'utf8');
      const patched = source.replace(
        /^import\s+(?!type\b)(\{[\s\S]*?\})\s+from\s+(['"]\.\.\/types\/cinecore(?:\.ts)?['"])/gm,
        'import type $1 from $2'
      );
      if (patched !== source) {
        return {
          format: 'module-typescript',
          source: patched,
          shortCircuit: true,
        };
      }
    }
    return nextLoad(url, context);
  },
});
