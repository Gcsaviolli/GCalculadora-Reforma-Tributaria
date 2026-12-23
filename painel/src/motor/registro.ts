// Mesmo registro de motor/registro.py, com os nomes do Python.
import { dividir, r2, tributo } from './base';
import { calcularCorretor, calcularEstorno, calcularMesPessoaFisica, calcularNota, simplesNacional } from './corretor';
import { calcularCapitalizacao, calcularPrevidencia, calcularResseguradora, calcularSeguradora, creditoDeCompras } from './apuracao';
import { calcularApolice, ramoHoje, ramoNovo, simularContrato } from './companhia';

export const FUNCOES: Record<string, (entrada: never) => unknown> = {
  r2: (e: { valor: number }) => r2(e.valor),
  tributo: (e: { valor: number; aliquota: number }) => tributo(e.valor, e.aliquota),
  dividir: (e: { valor: number; partes: number }) => dividir(e.valor, e.partes),
  simples_nacional: simplesNacional,
  calcular_corretor: calcularCorretor,
  calcular_nota: calcularNota,
  calcular_estorno: calcularEstorno,
  calcular_mes_pessoa_fisica: calcularMesPessoaFisica,
  ramo_hoje: ramoHoje,
  ramo_novo: ramoNovo,
  simular_contrato: simularContrato,
  calcular_apolice: calcularApolice,
  credito_de_compras: creditoDeCompras,
  calcular_seguradora: calcularSeguradora,
  calcular_resseguradora: calcularResseguradora,
  calcular_previdencia: calcularPrevidencia,
  calcular_capitalizacao: calcularCapitalizacao,
};
