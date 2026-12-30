import { AUTONOMO, CAMINHOS, compararAutonomo, salarioMinimo, viradaAutonomo, type Caminho, type ResultadoAutonomo } from '../motor/autonomo';
import { r2 } from '../motor/base';
import type { Modo } from '../motor/corretor';
import { SERVICOS, type Servico } from '../motor/regras';
import type { Limites } from './cenario';

export const NOMES_CAMINHO: Record<Caminho, string> = { pf: 'Pessoa física', simples: 'Simples', hibrido: 'Simples híbrido', presumido: 'Lucro presumido' };
export const NOMES_SERVICO: Record<Servico, string> = { corretagem: 'Corretagem', comum: 'Vistoria, regulação ou outro', com_conselho: 'Profissão com conselho' };
export const ESTIMADO_EM_2027 = AUTONOMO.estimado_em_2027;

/** Hipóteses do mês, em números, para caberem no endereço. */
export const MES = { comissao: 8000, como: 0, dentro: 0, iss: 5, contador: 300, retirada: 1700, servico: 0 };
export type Mes = typeof MES;
export const LIMITES_MES: Limites<Mes> = { comissao: [500, 60_000], como: [0, CAMINHOS.length - 1, 1], dentro: [0, 1, 1], iss: [2, 5], contador: [0, 1500], retirada: [1700, 8500], servico: [0, SERVICOS.length - 1, 1] };
export const caminhoDe = (m: Mes) => CAMINHOS[m.como];
/** Só a conta da pessoa física troca de serviço. A da empresa é a da corretora. */
export const servicoDe = (m: Mes): Servico => (caminhoDe(m) === 'pf' ? SERVICOS[m.servico] : 'corretagem');
const modoDe = (m: Mes): Modo => (m.dentro ? 'dentro' : 'fora');
/** O começo da régua do pró-labore é o salário mínimo do ano, e não um valor redondo. */
export const usaMinimo = (m: Mes) => m.retirada <= salarioMinimo(2027);
const custos = (m: Mes) => ({ aliquota_iss: m.iss / 100, pro_labore: usaMinimo(m) ? null : m.retirada, contador: m.contador });

export const compararMes = (m: Mes, ano: 2026 | 2027 = 2027, modo = modoDe(m)) => compararAutonomo({ ...custos(m), comissao: m.comissao, ano, modo, servico: servicoDe(m) });
/** O Simples híbrido não existe hoje. A comparação dele é com o Simples de hoje. */
export const hojeDe = (m: Mes, caminho: Caminho) => compararMes(m, 2026)[caminho === 'hibrido' ? 'simples' : caminho]!;
/** Quanto o INSS do pró-labore mínimo sobe com o salário mínimo do ano. Não é efeito da reforma, e a tela diz isso. */
export const altaDoInss = (m: Mes, caminho: Caminho) => (caminho !== 'pf' && usaMinimo(m) ? r2(compararMes(m)[caminho]!.inss - hojeDe(m, caminho).inss) : 0);
export const viradaDoMes = (m: Mes, modo = modoDe(m)) => viradaAutonomo({ ...custos(m), modo });

export interface LinhaDoMes {
  id: string;
  nome: string;
  valor: number;
}
/** A conta de um mês, do que foi combinado ao que sobra. A soma das linhas é o total. */
export function linhasDoMes(r: ResultadoAutonomo, dentro: boolean, combinado = 'Comissão combinada'): LinhaDoMes[] {
  return [
    { id: 'comissao', nome: combinado, valor: r.comissao },
    { id: 'somado', nome: 'CBS e IBS que a companhia soma', valor: r2(r.pago_pela_companhia - r.comissao) },
    { id: 'cbs', nome: 'CBS e IBS a pagar', valor: -r.ibs_cbs },
    { id: 'guia', nome: r.caminho === 'presumido' ? 'PIS e Cofins' : 'DAS', valor: -r2(r.da_nota - (dentro ? r.ibs_cbs : 0)) },
    { id: 'iss', nome: 'ISS da cidade', valor: -r.iss },
    { id: 'inss', nome: r.caminho === 'presumido' ? 'INSS do dono e da empresa' : 'INSS', valor: -r.inss },
    { id: 'ir', nome: r.caminho === 'presumido' ? 'IR e CSLL' : 'IR', valor: -r.ir },
    { id: 'contador', nome: 'Contador', valor: -r.contador },
  ];
}
