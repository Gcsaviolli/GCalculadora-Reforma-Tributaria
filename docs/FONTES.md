# Fontes e pontos em aberto

Este documento diz o que foi lido, quando, e o que ainda não tem resposta. Situação em 23/12/2026.

## O que foi lido no texto da lei

Lido palavra por palavra em 23/12/2026, no Planalto, na Câmara e em normas.leg.br, já com a redação da LC 227/2026.

| Norma | O que define aqui |
|---|---|
| [LC 214, art. 233](https://normas.leg.br/?urn=urn:lex:br:federal:lei.complementar:2025-01-16;214!art233) e § 10 | A soma de IBS e CBS de 2027 a 2033 e a redução para a corretagem |
| [LC 214, art. 223](https://normas.leg.br/?urn=urn:lex:br:federal:lei.complementar:2025-01-16;214!art223) | A base do seguro e a alíquota zero do resseguro (§ 4º) |
| [LC 214, art. 224](https://normas.leg.br/?urn=urn:lex:br:federal:lei.complementar:2025-01-16;214!art224) | A base da previdência complementar |
| [LC 214, art. 225](https://normas.leg.br/?urn=urn:lex:br:federal:lei.complementar:2025-01-16;214!art225) | A base da capitalização |
| [LC 214, art. 228](https://normas.leg.br/?urn=urn:lex:br:federal:lei.complementar:2025-01-16;214!art228) | O crédito de quem contrata |

## O que foi conferido por pesquisa

| Assunto | Fonte |
|---|---|
| Crédito das compras e manutenção na alíquota zero | LC 214, arts. 39, 47, 49, 51 e 52 |
| Bases, deduções e créditos em detalhe | [Decreto 12.955/2026](https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/decreto/d12955.htm) |
| Alíquota geral de 2027 | Resolução do Senado 61 |
| Simples Nacional a partir de 2027 | LC 123, Anexo III |
| Imposto de renda e INSS de 2026 | Receita Federal, INSS e Lei 15.270 |
| PIS e Cofins de 4,65% da companhia | Leis 9.701, 9.718 e 10.684 |
| ISS fora da base de PIS e Cofins | STF, Tema 118 |
| Início em 1º/03/2027 | AGU, 21/12/2026 |
| Registro contábil de IBS e CBS | CFC, orientações técnicas 3 e 4 de 2026 |
| Arredondamento e códigos | Calculadora de código aberto da Receita, licença MIT |

A lista completa, com link para cada regra, está em [`regras/fundamentos.json`](../regras/fundamentos.json) e na aba *Regras e fontes* de cada visão.

## O que não foi localizado

- Divisão entre CBS e IBS no regime financeiro de 2029 em diante. A página mostra só a soma.
- Tabelas de imposto de renda e de INSS para 2027. A página repete as de 2026 e avisa.
- Alíquota geral de 2028 em diante. A página repete a de 2027 e marca como estimativa.

## O que depende de decisão

**Data de início.** O STF homologou em 21/12/2026 o acordo que leva a cobrança para 1º de março de 2027. A decisão já vale. A confirmação foi ao plenário presencial, sem data marcada.

## Leituras nossas, à espera de norma ou de avaliação

São os pontos em que a lei não responde de forma expressa. Na página, todos levam selo dourado. Se você trabalha com algum deles, o seu apontamento vale muito.

1. **Reparo contratado pela companhia para segurado que toma crédito.** Se o gasto pode gerar crédito para a companhia.
2. **Assistência, guincho e carro reserva.** Sinistro que deduz ou compra que gera crédito.
3. **Salvados e recuperação de resseguro** quando a indenização não deduz.
4. **Garantia e apólice coletiva.** De quem é o crédito quando quem paga não é o segurado.
5. **Vida em grupo.** Se é uso pessoal do empregado.
6. **Código da corretagem na nota.** Duas tabelas oficiais dão códigos diferentes.
7. **Tributo somado ou contido na comissão.** A lei não diz o que vale para contrato antigo.
8. **Parcela emitida antes da virada** e recebida depois.
9. **Resseguro.** O alcance do crédito em despesa ligada só a operação com alíquota zero.
10. **Previdência.** A fronteira entre encargo do fundo e taxa de gestão.
11. **Capitalização.** Como identificar a empresa que compra título de garantia e quer o crédito.

## Números de exemplo

GCS Seguradora, GCS Corretora e as demais entidades GCS não existem. Todo valor de empresa, apólice, plano, título ou carteira foi inventado. As premissas estão em [`dados/gcs/premissas.json`](../dados/gcs/premissas.json) e o [gerador](../ferramentas/gerar_exemplos.py) monta tudo por partidas dobradas.

Os sinais por ramo, como automóvel cair e habitacional subir, dependem desses índices. Para avaliar, olhe o mecanismo e não o valor.
