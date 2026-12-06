import { defineConfig } from 'tsup'

/**
 * Host half: Node ESM for the Cordis loader.
 * Browser half: the DSH client module format — a classic script that hands a
 * CommonJS factory to `window.__ModuleLoader__`, with React and other client
 * packages resolved by the loader at runtime.
 */
export default defineConfig([
  {
    entry: { index: 'src/index.ts' },
    outDir: 'lib',
    format: ['esm'],
    target: 'node22',
    platform: 'node',
    dts: true,
    splitting: false,
    sourcemap: true,
    clean: true,
    external: [/^@deepseek-ai\//],
  },
  {
    entry: { client: 'src/client/index.tsx' },
    outDir: 'lib',
    format: ['cjs'],
    outExtension: () => ({ js: '.js' }),
    target: 'es2022',
    platform: 'browser',
    dts: true,
    splitting: false,
    sourcemap: true,
    clean: false,
    external: [/^@deepseek-ai\//, 'react', 'react-dom', 'react/jsx-runtime'],
    banner: {
      js: 'window.__ModuleLoader__.load({id:`dsh-split-mind`,factory:require=>{var module={exports:{}};var exports=module.exports;Object.defineProperty(exports,Symbol.toStringTag,{value:`Module`});',
    },
    footer: {
      js: 'return module.exports}})',
    },
  },
])
