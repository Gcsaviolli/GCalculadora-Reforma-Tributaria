// Mesmo registro de motor/registro.py, com os nomes do Python.
import { calcularResseguradora, calcularSeguradora, creditoDeCompras, fecharBase, pisCofinsDoMes } from './apuracao';
import { compararAutonomo, irDoMes, viradaAutonomo } from './autonomo';
import { r2, tributo } from './base';
import { calcularCarteira, calcularCompanhia, calcularReajuste } from './companhia';
import { calcularCorretor, calcularNota, simplesNacional } from './corretor';
import { dereDoAno, dereDoMes, rendimentoApurado, valorApurado } from './dere';
import { calcularVida, calcularVidaCorretor } from './vida';

export const FUNCOES: Record<string, (entrada: never) => unknown> = {
  r2: (e: { valor: number }) => r2(e.valor),
  tributo: (e: { valor: number; aliquota: number }) => tributo(e.valor, e.aliquota),
  simples_nacional: simplesNacional,
  calcular_corretor: calcularCorretor,
  calcular_nota: calcularNota,
  credito_de_compras: creditoDeCompras,
  fechar_base: fecharBase,
  pis_cofins_do_mes: pisCofinsDoMes,
  valor_apurado: valorApurado,
  rendimento_apurado: rendimentoApurado,
  dere_do_mes: dereDoMes,
  dere_do_ano: dereDoAno,
  calcular_seguradora: calcularSeguradora,
  calcular_resseguradora: calcularResseguradora,
  calcular_vida: calcularVida,
  calcular_vida_corretor: calcularVidaCorretor,
  calcular_carteira: calcularCarteira,
  calcular_companhia: calcularCompanhia,
  calcular_reajuste: calcularReajuste,
  ir_do_mes: irDoMes,
  comparar_autonomo: compararAutonomo,
  virada_autonomo: viradaAutonomo,
};
