import dados from '@dados/autonomo.json';
import { AUTONOMO, CAMINHOS, compararAutonomo, salarioMinimo, viradaAutonomo, type Caminho, type ResultadoAutonomo } from '../motor/autonomo';
import { r2 } from '../motor/base';
import type { Modo } from '../motor/corretor';
import type { Limites } from './cenario';
import type { Pergunta, Tarefa } from './colaborador';
import { LINKS } from './rotas';
import type { Compromisso } from './levar';

interface Afirmacao {
  texto: string;
  regras: string[];
}
export interface Perfil {
  id: string;
  nome: string;
  /** Em que situação a pessoa se reconhece. */
  se: string;
  resposta: string;
  muda: Afirmacao[];
  nao_muda: Afirmacao[];
  fazer: Tarefa[];
}
export interface Mensagem {
  id: string;
  para: 'cliente pessoa física' | 'cliente empresa' | 'companhia';
  situacao: string;
  texto: string;
  regras: string[];
}
export const CONTEUDO = dados as unknown as {
  perfis: Perfil[];
  decidir: { se: string; entao: string; por_que: string; regras: string[] }[];
  nota: { campo: string; por: string; por_que: string; regras: string[] }[];
  mensagens: Mensagem[];
  enganos: { engano: string; verdade: string; regras: string[] }[];
  perguntas: Pergunta[];
};
export const perfilDe = (id?: string) => CONTEUDO.perfis.find((p) => p.id === id);
export const agendaDoPerfil = (p: Perfil): Compromisso[] =>
  p.fazer.flatMap((t) => (t.quando ? [{ id: `autonomo-${t.id}`, data: t.quando, titulo: `Prazo: ${t.fazer}`, texto: `${t.marco}. ${t.como}\n${LINKS.pagina}#autonomo/caso/${p.id}` }] : []));

/** Caminho que o caso usa quando a pessoa abre a conta a partir dele. */
export const CAMINHO_DO_PERFIL: Record<string, Caminho> = { 'corretor-pf': 'pf', 'corretora-simples': 'simples', preposto: 'pf', prestador: 'pf' };

export const NOMES_CAMINHO: Record<Caminho, string> = { pf: 'Pessoa física', simples: 'Simples', hibrido: 'Simples híbrido', presumido: 'Lucro presumido' };
export const ESTIMADO_EM_2027 = AUTONOMO.estimado_em_2027;

/** Hipóteses do mês, em números, para caberem no endereço. */
export const MES = { comissao: 8000, como: 0, dentro: 0, iss: 5, contador: 300, retirada: 1700 };
export type Mes = typeof MES;
export const LIMITES_MES: Limites<Mes> = { comissao: [500, 60_000], como: [0, 3], dentro: [0, 1], iss: [2, 5], contador: [0, 1500], retirada: [1700, 8500] };
export const caminhoDe = (m: Mes) => CAMINHOS[m.como];
const modoDe = (m: Mes): Modo => (m.dentro ? 'dentro' : 'fora');
/** O começo da régua do pró-labore é o salário mínimo do ano, e não um valor redondo. */
export const usaMinimo = (m: Mes) => m.retirada <= salarioMinimo(2027);
const custos = (m: Mes) => ({ aliquota_iss: m.iss / 100, pro_labore: usaMinimo(m) ? null : m.retirada, contador: m.contador });

export const compararMes = (m: Mes, ano: 2026 | 2027 = 2027, modo = modoDe(m)) => compararAutonomo({ ...custos(m), comissao: m.comissao, ano, modo });
/** O Simples híbrido não existe hoje. A comparação dele é com o Simples de hoje. */
export const hojeDe = (m: Mes, caminho: Caminho) => compararMes(m, 2026)[caminho === 'hibrido' ? 'simples' : caminho]!;
export const viradaDoMes = (m: Mes, modo = modoDe(m)) => viradaAutonomo({ ...custos(m), modo });

export interface LinhaDoMes {
  id: string;
  nome: string;
  valor: number;
}
/** A conta de um mês, do que foi combinado ao que sobra. A soma das linhas é o total. */
export function linhasDoMes(r: ResultadoAutonomo, dentro: boolean): LinhaDoMes[] {
  return [
    { id: 'comissao', nome: 'Comissão combinada', valor: r.comissao },
    { id: 'somado', nome: 'CBS e IBS que a companhia soma', valor: r2(r.pago_pela_companhia - r.comissao) },
    { id: 'cbs', nome: 'CBS e IBS a pagar', valor: -r.ibs_cbs },
    { id: 'guia', nome: r.caminho === 'presumido' ? 'PIS e Cofins' : 'DAS', valor: -r2(r.da_nota - (dentro ? r.ibs_cbs : 0)) },
    { id: 'iss', nome: 'ISS da cidade', valor: -r.iss },
    { id: 'inss', nome: r.caminho === 'presumido' ? 'INSS do dono e da empresa' : 'INSS', valor: -r.inss },
    { id: 'ir', nome: r.caminho === 'presumido' ? 'IR e CSLL' : 'IR', valor: -r.ir },
    { id: 'contador', nome: 'Contador', valor: -r.contador },
  ];
}
