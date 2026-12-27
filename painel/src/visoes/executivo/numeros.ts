import { useCenario } from '../../comum/cenario';
import { CENARIOS } from '../../comum/executivo';
import type { FrenteId } from '../../comum/rotas';

/** O cenário que a pessoa deixou em Impacto. A tela precisa ter a frente na chave, porque cada frente guarda o seu. */
export const useCenarioDaFrente = (frente: FrenteId, aba: string) => useCenario(frente, { visao: 'executivo', aba }, ...CENARIOS[frente]);
