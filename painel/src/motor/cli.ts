// Lê casos em JSON pela entrada padrão e devolve os resultados, na mesma ordem.
import { readFileSync } from 'node:fs';
import { FUNCOES } from './registro';

const casos: { funcao: string; entrada: unknown }[] = JSON.parse(readFileSync(0, 'utf-8'));
process.stdout.write(JSON.stringify(casos.map((c) => FUNCOES[c.funcao](c.entrada as never))));
