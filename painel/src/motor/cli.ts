// Lê casos em JSON pela entrada padrão e devolve os resultados, na mesma ordem. Entrada recusada também é resposta.
import { readFileSync } from 'node:fs';
import { FUNCOES } from './registro';

function responder({ funcao, entrada }: { funcao: string; entrada: unknown }): unknown {
  try {
    return FUNCOES[funcao](entrada as never);
  } catch {
    return { recusado: true };
  }
}
process.stdout.write(JSON.stringify((JSON.parse(readFileSync(0, 'utf-8')) as Parameters<typeof responder>[0][]).map(responder)));
