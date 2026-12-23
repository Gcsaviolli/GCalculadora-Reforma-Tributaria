import { diario, lancamento, r2, type Lancamento } from './base';
import { simplesNacional } from './corretor';
import { ALIQUOTAS, aliquotaCorretagem, aliquotaFinanceira, fracaoIss } from './regras';

/** [sinistro, aquisição, cessão, recuperação, reserva], em fração do prêmio ganho. */
export type Indices = number[];

const pos = (x: number) => Math.max(0, x);

export interface RamoHoje {
  iof: number;
  pis_cofins: number;
  corretor: number;
  total: number;
}

/** Regra atual, em fração do prêmio. */
export function ramoHoje({ indices, iof, com_corretor = false }: { indices: Indices; iof: number; com_corretor?: boolean }): RamoHoje {
  const [sinistro, aquisicao, cessao, recuperacao] = indices;
  const atual = ALIQUOTAS.regra_atual;
  const pis_cofins = pos(1 - cessao - (sinistro - recuperacao)) * atual.pis_cofins_companhia;
  const iss = atual.iss_padrao;
  const corretor = com_corretor ? pos(aquisicao) * (iss + (1 - iss) * atual.pis_cofins_presumido) : 0;
  return { iof, pis_cofins, corretor, total: iof + pis_cofins + corretor };
}

export interface RamoNovo {
  rendimento: number;
  sinistro: number;
  comissao: number;
  margem: number;
  base: number;
  tributo: number;
  corretor: number;
  total: number;
}

/** Regra nova, em fração do prêmio. credito indica segurado que recupera o tributo. */
export function ramoNovo({ indices, ano = 2027, credito = false, reserva = true, com_corretor = false }: { indices: Indices; ano?: number; credito?: boolean; reserva?: boolean; com_corretor?: boolean }): RamoNovo {
  const [sinistroBruto, aquisicao, cessao, , provisao] = indices;
  const sinistro = credito ? 0 : pos(sinistroBruto);
  const comissao = pos(aquisicao);
  const rendimento = credito || !reserva ? 0 : provisao * pos(1 - cessao) * ALIQUOTAS.estimativas.rendimento_anual_das_reservas;
  const margem = 1 + rendimento - sinistro - comissao;
  const base = pos(margem);
  const tributo = base * aliquotaFinanceira(ano).total;
  const iss = ALIQUOTAS.regra_atual.iss_padrao * fracaoIss(ano);
  const corretor = com_corretor ? comissao * (iss + (1 - iss) * aliquotaCorretagem(ano)) : 0;
  return { rendimento, sinistro, comissao, margem, base, tributo, corretor, total: tributo + corretor };
}

export interface EntradaContrato {
  premio: number;
  sinistro: number;
  comissao: number;
  segurado_com_credito?: boolean;
  identificado?: boolean;
  corretor_regular?: boolean;
  reparo?: boolean;
}

/** Quem deduz e quem credita em um contrato de 2027. Comissão e sinistro entram pelo total pago. */
export function simularContrato({ premio, sinistro, comissao, segurado_com_credito = false, identificado = true, corretor_regular = true, reparo = false }: EntradaContrato) {
  const iss = ALIQUOTAS.regra_atual.iss_padrao;
  const porDentro = aliquotaCorretagem(2027) * (1 - iss);
  const doSimples = simplesNacional({ receita_anual: ALIQUOTAS.estimativas.receita_anual_corretora_simples, ano: 2027 })!;
  const tributo_comissao = r2(corretor_regular ? (comissao * porDentro) / (1 + porDentro) : comissao * doSimples.aliquota_ibs_cbs);
  const deduzSinistro = segurado_com_credito ? 0 : sinistro;
  const deduzComissao = !segurado_com_credito || identificado ? comissao : 0;
  const margem = r2(premio - deduzSinistro - deduzComissao);
  const base = pos(margem);
  const debito = r2(base * aliquotaFinanceira(2027).total);
  const credito_companhia = deduzComissao || !segurado_com_credito || identificado ? 0 : tributo_comissao;
  const geral = ALIQUOTAS.aliquota_geral.total;
  const volta = segurado_com_credito ? r2(debito + (identificado ? tributo_comissao : 0)) : 0;
  return {
    deduz_sinistro: r2(deduzSinistro),
    deduz_comissao: r2(deduzComissao),
    margem,
    base: r2(base),
    debito,
    tributo_comissao,
    credito_companhia,
    credito_reparo_em_discussao: segurado_com_credito && reparo ? r2((sinistro * geral) / (1 + geral)) : 0,
    a_recolher: r2(debito - credito_companhia),
    sobra: r2(premio - sinistro - comissao + credito_companhia),
    segurado_paga: r2(premio + debito),
    segurado_credita: volta,
    custo_segurado: r2(premio + debito - volta),
  };
}

/** Apólice de exemplo com os índices médios do ramo, da emissão ao recolhimento. */
export function calcularApolice({ premio, indices, iof, credito = false }: { premio: number; indices: Indices; iof: number; credito?: boolean }) {
  const h = ramoHoje({ indices, iof });
  const n = ramoNovo({ indices, credito });
  const tributo = r2(n.tributo * premio);
  const sinistro = r2(pos(indices[0]) * premio);
  const comissao = r2(pos(indices[1]) * premio);
  const resseguro_liquido = r2((indices[2] - indices[3]) * premio);
  const pis_cofins = r2(h.pis_cofins * premio);
  const sobra = r2(premio - sinistro - comissao - resseguro_liquido);
  const cobrado = r2(premio + tributo);
  const pago = r2(sinistro + comissao);
  const lancamentos: Lancamento[] = diario([
    lancamento('Emissão', 'Tributo destacado fica no passivo, fora da receita. A conta 21167 é proposta da SUSEP.', [['113111', cobrado]], [['3111111', premio], ['21167', tributo]]),
    lancamento('Constituição da PPNG', 'Pelo prêmio sem tributo.', [['3118111', premio]], [['2161111', premio]]),
    lancamento('Comissão', 'Pelo valor sem o tributo do corretor.', [['3141111', comissao]], [['2125111', comissao]]),
    lancamento('Recebimento', 'É aqui que o tributo passa a ser devido.', [['11131', cobrado]], [['113111', cobrado]]),
    lancamento('Vigência decorrida', 'O prêmio vira receita ganha.', [['2161111', premio]], [['3118111', premio]]),
    lancamento('Sinistro avisado', 'Sinistro médio do ramo.', [['3131111', sinistro]], [['2161511', sinistro]]),
    lancamento('Pagamento de sinistro e comissão', credito ? 'Reduz a base de IBS e CBS só na parte da comissão.' : 'Reduz a base de IBS e CBS.', [['2161511', sinistro], ['2125111', comissao]], [['11131', pago]]),
    lancamento('Apuração', 'Aferido igual ao estimado, para simplificar.', [['21167', tributo]], [['21127', tributo]]),
    lancamento('Recolhimento', 'No mês seguinte.', [['21127', tributo]], [['11131', tributo]]),
  ]);
  return {
    premio: r2(premio),
    tributo,
    iof: r2(h.iof * premio),
    pis_cofins,
    sinistro,
    comissao,
    resseguro_liquido,
    rendimento: r2(n.rendimento * premio),
    base: r2(n.base * premio),
    sobra_hoje: r2(sobra - pis_cofins),
    sobra_nova: sobra,
    lancamentos,
  };
}
