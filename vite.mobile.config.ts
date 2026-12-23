import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/postcss';
import { fileURLToPath } from 'node:url';
export default defineConfig(({ mode }) => ({
  define: {
    __TMATE_HARMONY__: JSON.stringify(mode === 'harmony'),
    __TMATE_VIVO__: 'false',
  },
  root: 'mobile',
  base: './',
  publicDir: '../public',
  plugins: [react()],
  resolve: { alias: { '@': fileURLToPath(new URL('.', import.meta.url)) } },
  css: { postcss: { plugins: [tailwindcss()] } },
  build: {
    ...(mode === 'harmony' && {
      modulePreload: false,
      rolldownOptions: {
        output: { format: 'iife' as const, codeSplitting: false },
      },
    }),
    outDir:
      mode === 'harmony'
        ? '../harmony/entry/src/main/resources/rawfile/www'
        : '../www',
    emptyOutDir: true,
  },
}));
