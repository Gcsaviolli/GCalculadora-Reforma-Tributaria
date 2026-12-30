import { readFileSync } from 'node:fs';
import path from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';
import { arrumar } from './src/comum/tipografia';

const raiz = path.resolve(import.meta.dirname, '..');
const ler = <T,>(arquivo: string) => JSON.parse(readFileSync(path.join(raiz, arquivo), 'utf-8')) as T;
const { atualizado_em } = ler<{ atualizado_em: string }>('dados/noticias.json');
/** A primeira tela só precisa do total. Assim ela não carrega o texto das áreas. */
const areas = Object.values(ler<Record<string, unknown[]>>('dados/colaborador.json')).reduce((s, x) => s + x.length, 0);

/** Texto de dados/ e regras/ sai pronto para a tela: código, valor e data não se partem em duas linhas. Nas telas, o cifrão fica preso ao número. */
const tipografia: Plugin = {
  name: 'tipografia-dos-textos',
  enforce: 'pre',
  transform: (codigo, id) => {
    if (/[\\/](dados|regras)[\\/].*\.json$/.test(id)) return JSON.stringify(arrumar(JSON.parse(codigo)));
    return /[\\/]painel[\\/]src[\\/].*(?<!\.test)\.tsx?$/.test(id) ? { code: codigo.replace(/R\$ (?=[\d$m])/g, 'R$\u00a0'), map: null } : null;
  },
};

export default defineConfig({
  // Caminhos relativos: a mesma pasta funciona no GitHub Pages, em outro servidor ou em subpasta.
  base: './',
  plugins: [tipografia, react()],
  define: { __ATUALIZADO_EM__: JSON.stringify(atualizado_em.split('-').reverse().join('/')), __AREAS__: String(areas) },
  resolve: {
    alias: {
      '@regras': path.join(raiz, 'regras'),
      '@dados': path.join(raiz, 'dados'),
      '@casos': path.join(raiz, 'testes'),
    },
  },
  server: { fs: { allow: [raiz] } },
});
