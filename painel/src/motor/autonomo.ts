// Espelho de motor/autonomo.py. Põe IR, INSS e contador por cima de calcularCorretor.
import dados from '@regras/autonomo.json';
import { r2 } from './base';
import { calcularCorretor, type Modo } from './corretor';
import type { Servico } from './regras';

export const AUTONOMO = dados;
export const CAMINHOS = ['pf', 'simples', 'hibrido', 'presumido'] as const;
export type Caminho = (typeof CAMINHOS)[number];
const ATE_ONDE_PROCURA = 60_000;

export interface ImpostoDoMes {
  imposto: number;
  base: number;
  deducao: number;
  reducao: number;
  simplificado: boolean;
}

/** Tabela do mês. Desconta o maior entre INSS mais despesas e o desconto simplificado, e depois aplica a redução. */
export function irDoMes({ rendimento, inss = 0, despesas = 0 }: { rendimento: number; inss?: number; despesas?: number }): ImpostoDoMes {
  const p = dados.irpf;
  const reais = inss + despesas;
  const deducao = Math.max(reais, p.desconto_simplificado);
  const base = Math.max(0, rendimento - deducao);
  const faixa = p.faixas.find((f) => f.ate === null || base <= f.ate)!;
  const cheio = Math.max(0, base * faixa.aliquota - faixa.deduzir);
  const red = p.reducao;
  let reducao = 0;
  if (rendimento <= red.ate) reducao = Math.min(cheio, red.maximo);
  else if (rendimento <= red.fim) reducao = Math.min(cheio, Math.max(0, red.fixo - red.fator * rendimento));
  return { imposto: r2(cheio - reducao), base: r2(base), deducao: r2(deducao), reducao: r2(reducao), simplificado: deducao > reais };
}

export interface ResultadoAutonomo {
  caminho: Caminho;
  comissao: number;
  valor_da_nota: number;
  ibs_cbs: number;
  pago_pela_companhia: number;
  iss: number;
  da_nota: number;
  ir: number;
  inss: number;
  contador: number;
  sobra: number;
  base_do_inss: number;
  ir_da_pessoa: number;
  /** O que o ISS no livro-caixa devolve na declaração do ano. */
  ir_que_volta: number;
  irpj: number;
  csll: number;
  ir_do_lucro: number;
  inss_da_empresa: number;
  lucro: number;
  desconto_simplificado: boolean;
  aliquota_efetiva: number;
}

export interface EntradaAutonomo {
  comissao: number;
  ano?: number;
  aliquota_iss?: number;
  modo?: Modo;
  pro_labore?: number | null;
  contador?: number;
  credito_compras?: number;
  servico?: Servico;
}

function umCaminho(caminho: Caminho, comissao: number, ano: number, aliquota_iss: number, modo: Modo, proLabore: number, contador: number, credito_compras: number, servico: Servico = 'corretagem'): ResultadoAutonomo | null {
  if (caminho === 'hibrido' && ano < 2027) return null;
  if (servico !== 'corretagem' && (caminho === 'simples' || caminho === 'hibrido')) return null;
  const x = calcularCorretor({ comissao, regime: caminho, ano, aliquota_iss, modo, credito_compras, servico });
  if (!x) return null;
  const { inss } = dados;
  const { valor, destaque } = x;
  // Somado, o tributo entra e sai. Por dentro, ele já saiu do valor da nota.
  const daNota = r2(x.guia + (modo === 'dentro' ? destaque : 0) - x.credito_usado);
  let irpj = 0;
  let csll = 0;
  let daEmpresa = 0;
  let doLucro = 0;
  let lucro = 0;
  let custo = 0;
  const pf = caminho === 'pf';
  const baseDoInss = Math.min(pf ? valor : proLabore, inss.teto);
  const doDono = r2(inss.pessoa * baseDoInss);
  const ir = irDoMes({ rendimento: pf ? valor : proLabore, inss: doDono });
  // A companhia não tira o ISS antes de descontar o IR. Ele entra na declaração do ano, pelo livro-caixa.
  const queVolta = pf ? r2(ir.imposto - irDoMes({ rendimento: valor, inss: doDono, despesas: x.iss }).imposto) : 0;
  if (!pf) {
    custo = r2(contador);
    if (caminho === 'presumido') {
      const pr = dados.presumido;
      const presumido = pr.presuncao * valor;
      irpj = r2(pr.irpj * presumido + pr.adicional * Math.max(0, presumido - pr.adicional_acima_de));
      csll = r2(pr.csll * presumido);
      daEmpresa = r2(inss.empresa * proLabore);
    }
    lucro = r2(valor - x.iss - x.guia + x.credito_usado - irpj - csll - daEmpresa - custo - proLabore);
    if (lucro > dados.lucro.isento_ate) doLucro = r2(dados.lucro.retencao * lucro);
  }
  const irTotal = r2(ir.imposto + irpj + csll + doLucro);
  const inssTotal = r2(doDono + daEmpresa);
  return {
    caminho,
    comissao: r2(comissao),
    valor_da_nota: valor,
    ibs_cbs: destaque,
    pago_pela_companhia: x.total_pago,
    iss: x.iss,
    da_nota: daNota,
    ir: irTotal,
    inss: inssTotal,
    contador: custo,
    sobra: r2(comissao - x.iss - daNota - irTotal - inssTotal - custo),
    base_do_inss: r2(baseDoInss),
    ir_da_pessoa: ir.imposto,
    ir_que_volta: queVolta,
    irpj,
    csll,
    ir_do_lucro: doLucro,
    inss_da_empresa: daEmpresa,
    lucro,
    desconto_simplificado: ir.simplificado,
    aliquota_efetiva: x.aliquota_efetiva,
  };
}

export const salarioMinimo = (ano: number) => dados.salario_minimo[ano < 2027 ? '2026' : '2027'];

/**
 * Um mês comum nos quatro caminhos. ano=2026 é a regra de hoje. Sem pró-labore informado, usa um salário mínimo.
 * Fora da corretagem, o Simples fica de fora, porque o anexo depende do serviço e da folha.
 */
export function compararAutonomo({ comissao, ano = 2027, aliquota_iss = 0.05, modo = 'fora', pro_labore = null, contador = 0, credito_compras = 0, servico = 'corretagem' }: EntradaAutonomo): Record<Caminho, ResultadoAutonomo | null> {
  if (ano !== 2026 && ano !== 2027) throw new Error('A comparação só existe para a regra de hoje e para 2027');
  const retirada = pro_labore ?? salarioMinimo(ano);
  if (retirada < 0 || contador < 0) throw new Error('Pró-labore e contador não podem ser negativos');
  const um = (c: Caminho) => umCaminho(c, comissao, ano, aliquota_iss, modo, retirada, contador, credito_compras, servico);
  return { pf: um('pf'), simples: um('simples'), hibrido: um('hibrido'), presumido: um('presumido') };
}

export interface EntradaVirada {
  ano?: number;
  aliquota_iss?: number;
  modo?: Modo;
  pro_labore?: number | null;
  contador?: number;
  de?: Caminho;
  para?: Caminho;
}

/** Primeira comissão, em reais inteiros, em que `para` deixa mais que `de`. Procura de 100 em 100 e depois de 1 em 1. */
export function viradaAutonomo({ ano = 2027, aliquota_iss = 0.05, modo = 'fora', pro_labore = null, contador = 0, de = 'pf', para = 'simples' }: EntradaVirada = {}): number | null {
  const retirada = pro_labore ?? salarioMinimo(ano);
  const ganha = (comissao: number) => {
    const a = umCaminho(de, comissao, ano, aliquota_iss, modo, retirada, contador, 0);
    const b = umCaminho(para, comissao, ano, aliquota_iss, modo, retirada, contador, 0);
    return a !== null && b !== null && b.sobra > a.sobra;
  };
  for (let teto = 100; teto <= ATE_ONDE_PROCURA; teto += 100) {
    if (!ganha(teto)) continue;
    for (let v = teto - 99; v <= teto; v++) if (ganha(v)) return v;
  }
  return null;
}
