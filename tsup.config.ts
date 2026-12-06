import { defineConfig } from 'tsup'

export default defineConfig({
  entry: ['src/index.ts'],
  outDir: 'lib',
  format: ['esm'],
  target: 'node22',
  platform: 'node',
  dts: true,
  clean: true,
  splitting: false,
  sourcemap: true,
  external: [/^@deepseek-ai\//],
})
