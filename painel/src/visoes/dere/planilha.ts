import { apuracaoPorTributo, BASES, CODIGOS, CONTA, fatosNasDuas, linhasDaBase, type MesDaDere } from '../../comum/dere';
import { GRUPOS } from '../../motor/dere';

type Celula = string | number;
/** A DeRE do mês em planilha: os fatos nas duas regras, as duas bases, a apuração e o balancete completo. */
export function planilhaDaDere(m: MesDaDere, nome: string): Celula[][] {
  return [
    ['GCS Seguradora, exemplo fictício', nome],
    [],
    ['Fato do mês', 'Hoje, pela competência', 'Regra nova, pelo caixa'],
    ...fatosNasDuas(m).map((f) => [f.nome, f.hoje ?? 'não conta', f.nova ?? 'não conta']),
    ['Tributo do mês', m.hoje.tributo, m.apuracao.tributo],
    ['Crédito das compras', '', -m.apuracao.credito_usado],
    ['A pagar', m.hoje.tributo, m.apuracao.a_recolher],
    ...GRUPOS.flatMap((g): Celula[][] => [
      [],
      [`Base ${BASES[g].codigo}`, BASES[g].nome],
      ...linhasDaBase(m, g).map((l) => [l.nome, l.codTrib, l.valor]),
      ['Rendimento das reservas', '', m[g].aplicacoes],
      ['Base da CBS', '', m[g].base_cbs],
      ['Base do IBS', '', m[g].base_ibs],
      ['Base negativa usada', '', m[g].usada_cbs],
    ]),
    [],
    ['Tributo', 'Base 3020', 'Base 3010', 'Crédito das compras', 'A pagar'],
    ...apuracaoPorTributo(m).map((l) => [l.nome, l.sem, l.com, -l.credito, l.a_pagar]),
    [],
    ['Balancete (D-1101)', 'Conta', 'Código de tributação', 'Saldo inicial', 'Débito', 'Crédito', 'Saldo final', 'Ajuste', 'Valor apurado', 'Efeito'],
    ...m.balancete.map((l) => [CONTA[l.conta].nome, CONTA[l.conta].codigo, l.codTrib, l.saldo_inicial, l.debito, l.credito, l.saldo_final, l.ajuste, l.apurado, CODIGOS[l.codTrib].nome]),
  ];
}
