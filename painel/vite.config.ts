import { readFileSync } from 'node:fs';
import path from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

const raiz = path.resolve(import.meta.dirname, '..');
const { atualizado_em } = JSON.parse(readFileSync(path.join(raiz, 'dados/noticias.json'), 'utf-8')) as { atualizado_em: string };

export default defineConfig({
  // Caminhos relativos: a mesma pasta funciona no GitHub Pages, em outro servidor ou em subpasta.
  base: './',
  plugins: [react()],
  define: { __ATUALIZADO_EM__: JSON.stringify(atualizado_em.split('-').reverse().join('/')) },
  resolve: {
    alias: {
      '@regras': path.join(raiz, 'regras'),
      '@dados': path.join(raiz, 'dados'),
      '@casos': path.join(raiz, 'testes'),
    },
  },
  server: { fs: { allow: [raiz] } },
});
