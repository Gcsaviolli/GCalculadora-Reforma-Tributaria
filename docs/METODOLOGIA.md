# Metodologia

> Este arquivo é escrito pelo próprio código, com as mesmas funções que a página usa. A conferência falha se o texto e a conta se separarem. Para atualizar: `npm --prefix painel run metodologia`.

Cada conta desta plataforma cabe em poucos passos. Eles estão aqui com números de exemplo, nenhum de empresa real, e com a fonte de cada regra. Na página, os mesmos passos aparecem com os números de quem consulta, em *Contratos, Calcular um mês*. O balancete e os eventos de cada mês estão em *DeRE*.

## A ideia central

- **Da competência para o caixa.** Hoje, PIS e Cofins contam o prêmio à medida que o risco corre. Na regra nova, IBS e CBS contam o que foi recebido e pago no mês.
- **Base.** No seguro, IBS e CBS incidem sobre a margem: o que entrou menos o que a lei deixa deduzir. Não incidem sobre o prêmio inteiro.
- **Tributo dentro do prêmio.** O cliente paga um total, com o tributo dentro. A soma é dividida por 1 mais a alíquota para achar a base. O tributo não é receita nem despesa e passa só pelo balanço.
- **Duas bases.** Quem toma crédito fica em uma, sem deduzir a indenização. Quem não toma fica na outra. Uma não desconta a outra.
- **IOF.** É do segurado. Ele aparece no preço do cliente e nunca no tributo da companhia.
- **Dedução ou crédito.** O mesmo gasto nunca faz as duas coisas.
- **Vida do contrato.** Cada exemplo soma as etapas, da contratação ao encerramento, com a alíquota do ano em que o dinheiro entra ou sai. Etapa que reduz a base aparece com sinal negativo, porque abate o tributo de outros contratos no total do mês.

## Alíquotas

| Ano | Seguro | Redução da corretagem | Corretagem | ISS que resta |
| --- | --- | --- | --- | --- |
| 2027 | 10,85% | 2 p.p. | 8,85% | 100% |
| 2028 | 10,85% | 2 p.p. | 8,85% | 100% |
| 2029 | 11% | 1,8 p.p. | 9,2% | 90% |
| 2030 | 11,15% | 1,6 p.p. | 9,55% | 80% |
| 2031 | 11,3% | 1,4 p.p. | 9,9% | 70% |
| 2032 | 11,5% | 1,2 p.p. | 10,3% | 60% |
| 2033 | 12,5% | 0 p.p. | 12,5% | 0% |

Fonte: LC 214, art. 233 e § 10, na redação da LC 227. A divisão de 2027 é a do Ato Conjunto RFB/CGIBS 29, art. 5º: 10,746% de CBS e 0,104% de IBS no seguro, 8,766% e 0,084% na corretagem. A de 2028 ainda depende de ato, e a conta repete a de 2027. De 2029 em diante só existe a soma. Compras comuns seguem a alíquota geral de 10,5%, sendo 10,4% de CBS e 0,1% de IBS.

Os valores ficam em [`regras/aliquotas.json`](../regras/aliquotas.json). Nenhum deles está escrito dentro do código.

## Seguro e resseguro

### Automóvel, do início ao fim

Uma motorista segura o carro de passeio por um ano. A motorista deixa de pagar IOF. O tributo da companhia sobe, e a batida só reduz a base no mês em que o conserto é pago.

| Quando | Movimento | Valor | PIS e Cofins hoje | IBS e CBS na regra nova |
| --- | --- | --- | --- | --- |
| Abril de 2027 | Prêmio recebido | R$ 3.200,00 | R$ 0,00 | R$ 313,22 |
| Abril de 2027 | Compra de fornecedor | R$ 110,50 | R$ 0,00 | − R$ 10,50 |
| Maio de 2027 | Prêmio ganho com o passar do tempo | R$ 266,67 | R$ 12,40 | R$ 0,00 |
| Maio de 2027 | Comissão ao corretor | R$ 640,00 | R$ 0,00 | − R$ 62,64 |
| Agosto de 2027 | Prêmio ganho com o passar do tempo | R$ 800,00 | R$ 37,20 | R$ 0,00 |
| Agosto de 2027 | Indenização paga | R$ 1.920,00 | − R$ 89,28 | − R$ 187,93 |
| Setembro de 2027 | Prêmio ganho com o passar do tempo | R$ 266,67 | R$ 12,40 | R$ 0,00 |
| Setembro de 2027 | Venda do salvado | R$ 120,00 | R$ 5,58 | R$ 11,75 |
| Março de 2028 | Prêmio ganho com o passar do tempo | R$ 1.599,99 | R$ 74,40 | R$ 0,00 |
| Março de 2028 | Rendimento das reservas | R$ 190,00 | R$ 0,00 | R$ 18,60 |
| Abril de 2028 | Prêmio ganho com o passar do tempo | R$ 266,67 | R$ 12,40 | R$ 0,00 |
| **Fim** | **Vida inteira** |  | **R$ 65,10** | **R$ 82,50** |

No fim do contrato, o prêmio inteiro já foi ganho. A conta de hoje é 4,65% do prêmio menos a indenização, já sem o salvado. O IOF de R$ 236,16 fica fora da tabela, porque quem paga é o segurado. Para a companhia terminar com o mesmo resultado, o prêmio subiria 0,75%, com a comissão na mesma proporção.

### O mesmo contrato em um mês só

A tela de cálculo apura um mês. Aqui, a soma do contrato entra inteira em 2027, com o risco já corrido.

**Pela regra nova**

1. **Some o que entrou de quem não toma crédito.** Conta o dia em que o dinheiro entra, e não o da apólice. Na DeRE, é a base de código 3020.

   R$ 3.200,00 (prêmios recebidos) + R$ 120,00 (salvados vendidos) + R$ 190,00 (rendimento das reservas) = **R$ 3.510,00**

   <sub>Lei: [LC 214/2025, art. 223](https://normas.leg.br/?urn=urn:lex:br:federal:lei.complementar:2025-01-16;214!art223), [Decreto 12.955/2026, art. 319](https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/decreto/d12955.htm)</sub>

2. **Some o que a lei deixa deduzir.** Só reduz a base o que foi pago no mês, com nota ou recibo. Aviso de sinistro, provisão e despesa administrativa ficam fora.

   R$ 1.920,00 (indenizações pagas) + R$ 640,00 (comissões) = **R$ 2.560,00**

   <sub>Lei: [Decreto 12.955, art. 319, II, a, e § 6º](https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/decreto/d12955.htm), [LC 214, art. 223](https://normas.leg.br/?urn=urn:lex:br:federal:lei.complementar:2025-01-16;214!art223)</sub>

3. **Tire o tributo que veio dentro.** O cliente pagou o prêmio com IBS e CBS dentro. Dividir por 1 mais a alíquota separa a base do tributo.

   (R$ 3.510,00 (entrou) − R$ 2.560,00 (deduções)) ÷ 1,1085 (1 mais a alíquota) = **R$ 857,01**

   <sub>Lei: [LC 214/2025, art. 223](https://normas.leg.br/?urn=urn:lex:br:federal:lei.complementar:2025-01-16;214!art223), [Decreto 12.955/2026, art. 274, §§ 1º e 2º](https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/decreto/d12955.htm), [LC 214, art. 301](https://planalto.gov.br/ccivil_03/leis/lcp/lcp214compilado.htm)</sub>

4. **Calcule a CBS.** A alíquota da CBS no seguro é de 10,746% em 2027. Vai para a União.

   R$ 857,01 (base de quem não credita) × 10,746% (CBS) = **R$ 92,09**

   <sub>Lei: [LC 214, art. 233](https://normas.leg.br/?urn=urn:lex:br:federal:lei.complementar:2025-01-16;214!art233), [Ato Conjunto RFB/CGIBS 29, art. 5º, I](https://www.cgibs.gov.br/upload/arquivos/202612/29230730-ato-conjunto-rfb-cgibs-29-29-12-dou.pdf)</sub>

5. **Calcule o IBS.** Metade vai para o estado e metade para o município do segurado. Cada metade arredonda os próprios centavos.

   R$ 857,01 (base de quem não credita) × 0,104% (IBS) = **R$ 0,90**

   <sub>Lei: [Ato Conjunto RFB/CGIBS 29, art. 5º](https://www.cgibs.gov.br/upload/arquivos/202612/29230730-ato-conjunto-rfb-cgibs-29-29-12-dou.pdf), [LC 214, art. 233, §§ 3º e 6º](https://normas.leg.br/?urn=urn:lex:br:federal:lei.complementar:2025-01-16;214!art233)</sub>

6. **Separe o crédito das compras.** O valor pago ao fornecedor já traz o tributo dentro. Por isso a conta multiplica por 10,5% e divide por 1,105. Só vale a parte comprada de fornecedor no regime regular.

   R$ 110,50 (compras pagas) × 100% (fornecedores regulares) × 10,5% (alíquota geral) ÷ 1,105 (1 mais a alíquota geral) = **R$ 10,50**

   <sub>Lei: [Resolução do Senado 61](https://legis.senado.leg.br/norma/44612226/publicacao/44616287), [Ato Conjunto RFB/CGIBS 29, arts. 2º a 4º](https://www.cgibs.gov.br/upload/arquivos/202612/29230730-ato-conjunto-rfb-cgibs-29-29-12-dou.pdf), [Cartilha da CBS](https://www.gov.br/fazenda/pt-br/assuntos/noticias/2026/dezembro/arquivo/cartilha-cbs-perguntas-e-respostas)</sub>

7. **Abata o crédito e recolha a diferença.** Crédito de CBS só abate CBS, e crédito de IBS só abate IBS. O que não couber fica como saldo para os meses seguintes.

   R$ 92,09 (CBS) + R$ 0,90 (IBS) − R$ 10,50 (crédito usado) = **R$ 82,49**

   <sub>Lei: [Decreto 12.955, art. 47, § 1º](https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/decreto/d12955.htm)</sub>

**Pela regra de hoje**

1. **Comece pelo prêmio ganho.** Conta a apólice emitida, mesmo sem receber. A parte que foi para a provisão sai da base e volta quando o risco corre.

   R$ 3.200,00 (prêmios emitidos) = **R$ 3.200,00**

   <sub>Interpretação nossa: [IN RFB 2.121/2022, art. 736](https://www.in.gov.br/web/dou/-/instrucao-normativa-rfb-n-2.121-de-15-de-dezembro-de-2022-452045866), [Cosit 229/2026, em notícia](https://atlaspublico.com.br/noticias/receita-federal-veda-exclusao-de-reversao-de-provisoes-111385)</sub>

2. **Tire o que a lei exclui.** Saem o cosseguro e o resseguro cedidos e a indenização paga, já sem salvados e sem a parte do resseguro. A comissão não reduz, pela leitura da Receita.

   R$ 3.200,00 (prêmio ganho) − R$ 1.800,00 (indenizações) = **R$ 1.400,00**

   <sub>Lei: [IN RFB 2.121/2022, art. 736](https://www.in.gov.br/web/dou/-/instrucao-normativa-rfb-n-2.121-de-15-de-dezembro-de-2022-452045866), [Lei 9.701, art. 1º, IV](https://www.planalto.gov.br/ccivil_03/leis/l9701.htm), [Lei 10.684](https://www.planalto.gov.br/ccivil_03/leis/2003/l10.684.htm)</sub>

3. **Aplique PIS e Cofins.** São 0,65% de PIS e 4% de Cofins. O IOF não entra: ele é do segurado e só passa pela companhia.

   R$ 1.400,00 (base de hoje) × 4,65% (PIS e Cofins) = **R$ 65,10**

   <sub>Lei: [IN RFB 2.121/2022, art. 736](https://www.in.gov.br/web/dou/-/instrucao-normativa-rfb-n-2.121-de-15-de-dezembro-de-2022-452045866), [Lei 9.701, art. 1º, IV](https://www.planalto.gov.br/ccivil_03/leis/l9701.htm), [Lei 10.684](https://www.planalto.gov.br/ccivil_03/leis/2003/l10.684.htm)</sub>

### Resseguro, quota-parte

A GCS Seguradora repassa 60% de toda a carteira agrícola. Soma do contrato.

**Pela regra nova**

1. **Aplique a alíquota zero.** Resseguro e retrocessão ficam sujeitos a IBS e CBS com alíquota zero, inclusive quando o prêmio vai ao exterior.

   R$ 1.080.000,00 (prêmio aceito) × 0% (alíquota zero) = **R$ 0,00**

   <sub>Lei: [LC 214, art. 223, § 4º](https://normas.leg.br/?urn=urn:lex:br:federal:lei.complementar:2025-01-16;214!art223), [Decreto 12.955, art. 322](https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/decreto/d12955.htm)</sub>

2. **Separe o crédito das compras.** Alíquota zero não é isenção: o crédito continua. O valor pago já traz o tributo dentro, e por isso a conta divide por 1,105.

   R$ 22.100,00 (compras pagas) × 100% (fornecedores regulares) × 10,5% (alíquota geral) ÷ 1,105 (1 mais a alíquota geral) = **R$ 2.100,00**

   <sub>Lei: [LC 214, art. 52](https://normas.leg.br/?urn=urn:lex:br:federal:lei.complementar:2025-01-16;214!art52), [LC 214, art. 51](https://normas.leg.br/?urn=urn:lex:br:federal:lei.complementar:2025-01-16;214!art51)</sub>

**Pela regra de hoje**

1. **Ache o que ficou com a resseguradora.** É o prêmio aceito menos o que foi repassado em retrocessão.

   R$ 1.080.000,00 (prêmio aceito) − R$ 324.000,00 (retrocessão) = **R$ 756.000,00**

   <sub>Lei: [Lei 9.701, art. 1º, IV](https://www.planalto.gov.br/ccivil_03/leis/l9701.htm), [Lei 9.718, art. 3º, §§ 5º e 6º](https://www.planalto.gov.br/ccivil_03/leis/l9718compilada.htm), [IN RFB 2.121/2022, art. 736](https://www.in.gov.br/web/dou/-/instrucao-normativa-rfb-n-2.121-de-15-de-dezembro-de-2022-452045866)</sub>

2. **Tire a provisão e os sinistros.** A parte que foi para a provisão só conta quando o risco corre. A comissão à cedente não deduz nesta leitura.

   R$ 756.000,00 (prêmio retido) − R$ 420.000,00 (indenizações) = **R$ 336.000,00**

   <sub>Interpretação nossa: [IN RFB 2.121/2022, art. 736](https://www.in.gov.br/web/dou/-/instrucao-normativa-rfb-n-2.121-de-15-de-dezembro-de-2022-452045866), [Cosit 229/2026, em notícia](https://atlaspublico.com.br/noticias/receita-federal-veda-exclusao-de-reversao-de-provisoes-111385)</sub>

3. **Aplique PIS e Cofins.** São 0,65% de PIS e 4% de Cofins, como na seguradora.

   R$ 336.000,00 (base de hoje) × 4,65% (PIS e Cofins) = **R$ 15.624,00**

   <sub>Interpretação nossa: [Lei 9.718, art. 3º, §§ 5º e 6º](https://www.planalto.gov.br/ccivil_03/leis/l9718compilada.htm), [IN RFB 2.121/2022, art. 736](https://www.in.gov.br/web/dou/-/instrucao-normativa-rfb-n-2.121-de-15-de-dezembro-de-2022-452045866)</sub>

## A DeRE da companhia

A companhia escritura pela competência. A DeRE lê o mesmo balancete pelo caixa. Cada conta do plano da SUSEP recebe um código de tributação, e o código diz se o valor soma, reduz ou fica fora. Das 60 contas usadas aqui, 19 formam a base. As demais só classificam ou ficam fora. O plano está em [`regras/dere.json`](../regras/dere.json), e o ritmo do ano, em [`dados/dere.json`](../dados/dere.json).

- **Prêmio.** Conta o crédito de Prêmios a receber, que é a baixa quando o dinheiro entra. A baixa por cancelamento é retirada pelo campo de ajuste.
- **Sinistro, comissão, cosseguro e devolução.** Conta o débito da conta de passivo, que é o pagamento.
- **Tributo de dentro do prêmio.** A conta da SUSEP guarda o prêmio sem IBS e CBS. Uma conta auxiliar leva a diferença, porque a fórmula parte do total recebido.
- **Rendimento.** Conta quando é recebido ou resgatado, pelos dias em que o ativo cobriu provisões.
- **Demonstração dos fluxos de caixa.** Não é usada. Ela junta o prêmio de quem toma crédito com o de quem não toma e não separa o ativo que cobre provisões.

<sub>Orientação oficial: [Manual da DeRE 1.4.0, D-1101, exemplo 2](https://www.cgibs.gov.br/upload/arquivos/202612/02153215-01-manual-usuario-dere-declaracao-de-regimes-especificos-v-1-4-0.pdf)</sub>

### Abril de 2027, conta por conta

**Base 3020. Segurados que não tomam crédito.** O débito nasce no evento D-1101.

| Código | O que é | Valor |
| --- | --- | --- |
| `111112101` | Prêmio recebido (LC 214, art. 223, I, a) | R$ 28.799.244,60 |
| `111112102` | Salvado vendido (LC 214, art. 223, II, a) | R$ 1.145.615,90 |
| `111112103` | Ressarcimento recebido (LC 214, art. 223, II, a) | R$ 490.978,25 |
| `111112611` | Indenização paga em dinheiro (LC 214, art. 223, II, a) | − R$ 5.438.080,55 |
| `111112612` | Conserto pago com nota (LC 214, art. 223, II, a) | − R$ 4.449.338,64 |
| `111112613` | Prêmio devolvido (LC 214, art. 223, II, b) | − R$ 425.604,60 |
| `111112614` | Comissão paga com nota (LC 214, art. 223, II, c) | − R$ 5.806.579,00 |
| D-1106 | Rendimento das reservas, na parte do prêmio de quem não toma crédito | R$ 195.788,33 |
|  | **Soma** | **R$ 14.512.024,29** |
|  | **Base, com a soma dividida por 1,1085** | **R$ 13.091.587,09** |

**Base 3010. Segurados que tomam crédito.** O débito nasce no evento D-2252.

| Código | O que é | Valor |
| --- | --- | --- |
| `111111101` | Prêmio recebido (LC 214, art. 223, I, a) | R$ 7.655.495,40 |
| `111111611` | Prêmio devolvido (LC 214, art. 223, II, b) | − R$ 113.135,40 |
| `111111612` | Comissão paga, segurado por segurado (LC 214, art. 223, II, c) | − R$ 1.347.821,00 |
|  | **Soma** | **R$ 6.194.539,00** |
|  | **Base, com a soma dividida por 1,1085** | **R$ 5.588.217,41** |

No cliente que toma crédito, a indenização de R$ 3.449.014,66 não reduz a base. Uma base negativa não reduz a outra, e só abate meses seguintes do mesmo código.

<sub>Orientação oficial: [Manual da DeRE 1.4.0, item 4.1.5.1](https://www.cgibs.gov.br/upload/arquivos/202612/02153215-01-manual-usuario-dere-declaracao-de-regimes-especificos-v-1-4-0.pdf), [DeRE, Anexo I, Tabela 12](https://cgibs.gov.br/declaracao-de-regimes-especificos-dere), [Decreto 12.955/2026, art. 278](https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/decreto/d12955.htm)</sub>

**A proporção do rendimento.** Prêmio, sinistro e comissão ficam na base do próprio segurado. Só o rendimento das reservas é dividido: o prêmio de quem não toma crédito, R$ 28.799.244,60, sobre o prêmio de todos, R$ 36.454.740,00. Dá 79% dos R$ 247.833,33 apurados no D-1106, ou R$ 195.788,33.

<sub>Lei: [LC 214/2025, art. 223, I, b](https://normas.leg.br/?urn=urn:lex:br:federal:lei.complementar:2025-01-16;214!art223), [Decreto 12.955/2026, art. 319, I, b, e § 5º](https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/decreto/d12955.htm), [DeRE, Anexo I, Tabela 12, código 3020](https://cgibs.gov.br/declaracao-de-regimes-especificos-dere), [Ato Conjunto 23](https://www.cgibs.gov.br/upload/arquivos/202612/22064510-ato-conjunto-rfb-cgibs-23-18-12-dou-1.pdf), [STF, reservas técnicas](https://noticias.stf.jus.br/postsnoticias/pis-cofins-nao-incidem-sobre-rendimentos-de-reservas-tecnicas-de-seguradoras-decide-stf/)</sub>

**A guia do mês.** CBS só abate CBS, e IBS só abate IBS.

| Tributo | Base 3020 | Base 3010 | Crédito das compras | A pagar |
| --- | --- | --- | --- | --- |
| CBS | R$ 1.406.821,95 | R$ 600.509,84 | − R$ 215.843,14 | R$ 1.791.488,65 |
| IBS | R$ 13.615,26 | R$ 5.811,74 | − R$ 2.075,41 | R$ 17.351,59 |
| Total | R$ 1.420.437,21 | R$ 606.321,58 | − R$ 217.918,55 | R$ 1.808.840,24 |

<sub>Lei: [Decreto 12.955, art. 47, § 1º](https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/decreto/d12955.htm)</sub>

**O mesmo mês nas duas regras.** Hoje o prêmio conta quando o risco corre. Na regra nova, conta quando o dinheiro entra.

| Fato do mês | Hoje, pela competência | Regra nova, pelo caixa |
| --- | --- | --- |
| Prêmio emitido | R$ 35.336.340,00 | não conta |
| Parte que vai para a provisão | − R$ 4.197.140,00 | não conta |
| Prêmio recebido | não conta | R$ 36.454.740,00 |
| Prêmio devolvido | não conta | − R$ 538.740,00 |
| Comissão paga | não conta | − R$ 7.154.400,00 |
| Sinistro pago a quem não credita | − R$ 9.887.419,19 | − R$ 9.887.419,19 |
| Sinistro pago a quem credita | − R$ 3.449.014,66 | não conta |
| Salvado e ressarcimento | R$ 2.123.940,00 | R$ 1.636.594,15 |
| Parte do resseguro no sinistro | R$ 179.166,67 | não conta |
| Prêmio cedido em resseguro | − R$ 295.833,33 | não conta |
| Rendimento das reservas | não conta | R$ 195.788,33 |
| **Soma** | **R$ 19.810.039,49** | **R$ 20.706.563,29** |
| **Tributo antes do crédito** | **R$ 921.166,84** | **R$ 2.026.758,79** |

<sub>Lei: [IN RFB 2.121/2022, art. 736](https://www.in.gov.br/web/dou/-/instrucao-normativa-rfb-n-2.121-de-15-de-dezembro-de-2022-452045866), [Lei 9.701, art. 1º, IV](https://www.planalto.gov.br/ccivil_03/leis/l9701.htm), [Lei 10.684](https://www.planalto.gov.br/ccivil_03/leis/2003/l10.684.htm)</sub>

### Março, o mês da virada

Em março entram R$ 3.307.730,00 de prêmio, na base 3020, que já pagaram PIS e Cofins pela competência. Esse valor não paga CBS, mas paga IBS. As deduções do mês são divididas na proporção dos dois tipos de prêmio. O que já pagou PIS e Cofins é dividido por 1,001, porque só traz IBS dentro, e o restante, por 1,1085. Por isso a base da CBS é R$ 11.253.495,50 e a do IBS é R$ 12.766.824,20.

<sub>Interpretação nossa: [Lei 9.701/1998, art. 1º](https://www.planalto.gov.br/ccivil_03/leis/l9701.htm), [LC 214/2025, art. 408](https://normas.leg.br/?urn=urn:lex:br:federal:lei.complementar:2025-01-16;214!art408)</sub>

### Os doze meses

| Mês | Base 3020 | Base 3010 | IBS e CBS | Crédito usado | A pagar | PIS e Cofins hoje |
| --- | --- | --- | --- | --- | --- | --- |
| Março de 2027 | R$ 11.253.495,50 | R$ 4.876.531,39 | R$ 1.752.420,95 | R$ 217.918,55 | R$ 1.534.502,40 | R$ 892.463,42 |
| Abril de 2027 | R$ 13.091.587,09 | R$ 5.588.217,41 | R$ 2.026.758,79 | R$ 217.918,55 | R$ 1.808.840,24 | R$ 921.166,84 |
| Maio de 2027 | R$ 12.728.614,48 | R$ 5.518.364,69 | R$ 1.979.797,24 | R$ 217.918,55 | R$ 1.761.878,69 | R$ 932.008,78 |
| Junho de 2027 | R$ 13.346.433,90 | R$ 5.588.217,41 | R$ 2.054.409,67 | R$ 217.918,55 | R$ 1.836.491,12 | R$ 950.446,80 |
| Julho de 2027 | R$ 17.839.531,64 | R$ 5.727.922,84 | R$ 2.557.068,82 | R$ 217.918,55 | R$ 2.339.150,27 | R$ 953.454,47 |
| Agosto de 2027 | R$ 13.963.514,61 | R$ 5.797.775,56 | R$ 2.144.099,98 | R$ 217.918,55 | R$ 1.926.181,43 | R$ 978.811,85 |
| Setembro de 2027 | R$ 13.727.596,06 | R$ 5.797.775,56 | R$ 2.118.502,81 | R$ 217.918,55 | R$ 1.900.584,26 | R$ 966.941,90 |
| Outubro de 2027 | R$ 13.618.731,55 | R$ 5.867.628,28 | R$ 2.114.270,04 | R$ 217.918,55 | R$ 1.896.351,49 | R$ 964.647,70 |
| Novembro de 2027 | − R$ 3.361.732,91 | R$ 5.937.480,99 | R$ 644.216,69 | R$ 217.918,55 | R$ 426.298,14 | R$ 91.908,95 |
| Dezembro de 2027 | R$ 18.250.032,21 | R$ 6.147.039,15 | R$ 2.282.334,23 | R$ 217.918,55 | R$ 2.064.415,68 | R$ 978.556,39 |
| Janeiro de 2028 | R$ 19.942.284,91 | R$ 6.286.744,58 | R$ 2.845.849,71 | R$ 217.918,55 | R$ 2.627.931,16 | R$ 1.054.297,79 |
| Fevereiro de 2028 | R$ 15.052.063,07 | R$ 6.077.186,43 | R$ 2.292.523,57 | R$ 217.918,55 | R$ 2.074.605,02 | R$ 1.092.135,14 |
| **Total** |  |  | **R$ 24.812.252,50** | **R$ 2.615.022,60** | **R$ 22.197.229,90** | **R$ 10.776.840,03** |

Em novembro, os sinistros pagos passam do que entrou, e a base 3020 fica negativa. Ela abate a base 3020 de dezembro. A base 3010 paga normalmente nos dois meses. Em março, a coluna mostra a base da CBS.

### Os exemplos do manual, refeitos aqui

O manual da DeRE, versão 1.4.0, traz exemplos resolvidos. Eles passam pelas mesmas funções.

| Exemplo | Onde está | Conta | No manual | Aqui |
| --- | --- | --- | --- | --- |
| Prêmio a receber, no balancete | D-1101, exemplo 2 | 600.000 de baixas, menos 50.000 cancelados, mais 10.000 lançados do outro lado | R$ 560.000,00 | R$ 560.000,00 |
| Base sem o tributo de dentro | Segregação de dedução comum, passo 3. Exemplo de previdência, com a mesma alíquota | 560.000 ÷ 1,1085 | R$ 505.187,19 | R$ 505.187,19 |
| CBS e IBS dessa base | Segregação de dedução comum, passo 4 | 54.287,42 de CBS, 262,70 para o estado e 262,70 para o município. O manual é anterior ao Ato Conjunto 29 e divide de outro jeito: 10,75% de CBS e 0,05% para cada um. Por isso os dois centavos. | R$ 54.812,80 | R$ 54.812,82 |
| Cupom de um CDB | D-1106, coeficiente da base | 5.000 × 41 ÷ 52 dias | R$ 3.942,31 | R$ 3.942,31 |
| Venda do mesmo CDB | D-1106, coeficiente da base | 40.000 × 56 ÷ 105 dias | R$ 21.333,33 | R$ 21.333,33 |
| Título que saiu da cobertura | D-1106, exemplo 4 | 13.200 × 79 ÷ 110 dias | R$ 9.480,00 | R$ 9.480,00 |

## A companhia em um ano

Um ano da GCS Seguradora. As contas partem de demonstrações publicadas, e cada uma foi alterada por um fator. A carteira é dividida por fatores: 35% do prêmio vem de PJ, e 60% desse prêmio é de quem toma crédito. Por real de prêmio, a PJ tem 1,15 vez a indenização e 0,85 vez a comissão da PF. É a soma das doze DeREs, sem a transição de março, para comparar um ano cheio com outro.

| Cliente | Prêmio recebido | Indenização que reduz | Comissão | Rendimento na base | Margem, com o tributo dentro | IBS e CBS | Crédito do cliente |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Pessoa física | R$ 291.817.500,00 | R$ 96.391.448,93 | R$ 61.350.395,78 | R$ 13.531.700,00 | R$ 147.607.355,29 | R$ 14.447.810,59 | R$ 0,00 |
| PJ sem crédito | R$ 62.853.000,00 | R$ 23.875.420,43 | R$ 11.231.841,69 | R$ 2.914.520,00 | R$ 30.660.257,88 | R$ 3.001.026,59 | R$ 0,00 |
| PJ com crédito | R$ 94.279.500,00 | R$ 0,00 | R$ 16.847.762,53 | R$ 0,00 | R$ 77.431.737,47 | R$ 7.579.019,85 | R$ 7.579.019,85 |

**Tributo da companhia.** Hoje são R$ 10.776.840,03 de PIS e Cofins. Na regra nova são R$ 25.027.857,07 de IBS e CBS, menos R$ 2.615.022,60 de crédito das compras, o que dá R$ 22.412.834,47. O IOF de R$ 33.132.510,00 não entra na comparação, porque é do segurado.

**Lucro com o mesmo prêmio.** O tributo que vem dentro do prêmio não é receita. Com IR e contribuição social em 35%, o lucro vai de R$ 41.498.053,98 para R$ 36.098.303,16.

### Quanto o prêmio precisa subir

Subir o prêmio aumenta a receita, a comissão e o tributo. O lucro anda em linha reta com o prêmio, então dois pontos da reta bastam para achar o reajuste que devolve o lucro de hoje. A última linha usa a alíquota do IOF: o cliente que não toma crédito pagaria o mesmo total de hoje.

| Reajuste do prêmio | IBS e CBS, já sem o crédito | Lucro do ano | Lucro a mais ou a menos | Economia dos clientes |
| --- | --- | --- | --- | --- |
| 0% | R$ 22.412.834 | R$ 36.098.303 | − R$ 5.399.751 | R$ 40.711.530 |
| 2,94% | R$ 23.448.556 | R$ 41.498.054 | R$ 0 | R$ 27.720.919 |
| 7,38% | R$ 25.009.843 | R$ 49.637.855 | R$ 8.139.801 | R$ 8.138.352 |

A indenização, as despesas e o volume de vendas ficam iguais. É uma conta de limite, e não uma previsão de preço.

## Corretagem

### Uma nota de comissão

Comissão de R$ 1.000,00, com ISS de 5%, fora do Simples. A nota arredonda cada tributo em separado.

| Campo | Conta | Valor |
| --- | --- | --- |
| ISS | 1.000,00 × 5% | R$ 50,00 |
| Base de CBS e IBS | 1.000,00 − 50,00 | R$ 950,00 |
| CBS | 950,00 × 8,766% | R$ 83,28 |
| IBS do estado | 950,00 × 0,042% | R$ 0,40 |
| IBS do município | 950,00 × 0,042% | R$ 0,40 |
| **Total com o tributo somado** |  | **R$ 1.084,08** |

<sub>Lei: [LC 214, art. 228](https://normas.leg.br/?urn=urn:lex:br:federal:lei.complementar:2025-01-16;214!art228), [LC 214, art. 233, § 10](https://normas.leg.br/?urn=urn:lex:br:federal:lei.complementar:2025-01-16;214!art233), [Ato Conjunto RFB/CGIBS 29, art. 5º, II](https://www.cgibs.gov.br/upload/arquivos/202612/29230730-ato-conjunto-rfb-cgibs-29-29-12-dou.pdf)</sub>

### Um mês, lucro presumido

Comissão de R$ 10.000,00, com ISS de 5%. A companhia soma o tributo.

**Pela regra nova**

1. **Calcule o IBS e a CBS da nota.** A corretagem segue a alíquota do seguro, com dois pontos a menos em 2027 e 2028 porque ainda paga ISS. O ISS sai da base.

   R$ 10.000,00 (comissão) × 95% (parte sem o ISS) × 8,85% (alíquota da corretagem) = **R$ 840,75**

   <sub>Lei: [LC 214, art. 228](https://normas.leg.br/?urn=urn:lex:br:federal:lei.complementar:2025-01-16;214!art228), [LC 214, art. 233, § 10](https://normas.leg.br/?urn=urn:lex:br:federal:lei.complementar:2025-01-16;214!art233), [Ato Conjunto RFB/CGIBS 29, art. 5º, II](https://www.cgibs.gov.br/upload/arquivos/202612/29230730-ato-conjunto-rfb-cgibs-29-29-12-dou.pdf)</sub>

2. **Calcule o ISS.** Continua igual até 2028. Cai aos poucos a partir de 2029 e acaba em 2033.

   R$ 10.000,00 (comissão) × 5% (alíquota do município) = **R$ 500,00**

   <sub>Julgado: [STF, Tema 118](https://noticias.stf.jus.br/postsnoticias/stf-decide-que-iss-nao-integra-base-de-calculo-do-pis-e-da-cofins), [LC 214, art. 233, § 9º](https://normas.leg.br/?urn=urn:lex:br:federal:lei.complementar:2025-01-16;214!art233), [LC 214, art. 12, § 2º, V](https://normas.leg.br/?urn=urn:lex:br:federal:lei.complementar:2025-01-16;214!art12)</sub>

3. **Veja quanto fica com você.** O IBS e a CBS somados à nota só passam pela conta do corretor. É o que sobra antes de IR, contribuição social e custos.

   R$ 10.000,00 (comissão) − R$ 500,00 (ISS) = **R$ 9.500,00**

   <sub>Interpretação nossa: [Fenacor, perguntas e respostas](https://www.fenacor.org.br/Servicos/ArtigosDetalhes?Slug=faq-reforma-tributaria)</sub>

**Pela regra de hoje**

1. **Calcule PIS e Cofins.** O STF tirou o ISS da base em outubro de 2026.

   R$ 10.000,00 (comissão) × 95% (parte sem o ISS) × 3,65% (PIS e Cofins) = **R$ 346,75**

   <sub>Julgado: [STJ, Tema 729](https://processo.stj.jus.br/repetitivos/temas_repetitivos/pesquisa.jsp?cod_tema_final=729&cod_tema_inicial=729&novaConsulta=true&tipo_pesquisa=T)</sub>

2. **Calcule o ISS.** Continua igual até 2028. Cai aos poucos a partir de 2029 e acaba em 2033.

   R$ 10.000,00 (comissão) × 5% (alíquota do município) = **R$ 500,00**

   <sub>Julgado: [STF, Tema 118](https://noticias.stf.jus.br/postsnoticias/stf-decide-que-iss-nao-integra-base-de-calculo-do-pis-e-da-cofins), [LC 214, art. 233, § 9º](https://normas.leg.br/?urn=urn:lex:br:federal:lei.complementar:2025-01-16;214!art233), [LC 214, art. 12, § 2º, V](https://normas.leg.br/?urn=urn:lex:br:federal:lei.complementar:2025-01-16;214!art12)</sub>

3. **Veja quanto fica com você.** É o que sobra antes de IR, contribuição social e custos.

   R$ 10.000,00 (comissão) − R$ 500,00 (ISS) − R$ 346,75 (PIS e Cofins) = **R$ 9.153,25**

   <sub>Julgado: [STJ, Tema 729](https://processo.stj.jus.br/repetitivos/temas_repetitivos/pesquisa.jsp?cod_tema_final=729&cod_tema_inicial=729&novaConsulta=true&tipo_pesquisa=T)</sub>

### O mesmo mês, com o tributo dentro do total

A companhia continua pagando R$ 10.000,00 no total.

**Pela regra nova**

1. **Separe a comissão do tributo.** O total pago não muda. Para achar a comissão, divida o total por 1 mais a alíquota efetiva.

   R$ 10.000,00 (total pago) ÷ 1,084075 (1 mais a alíquota efetiva) = **R$ 9.224,45**

   <sub>Interpretação nossa: [Fenacor, perguntas e respostas](https://www.fenacor.org.br/Servicos/ArtigosDetalhes?Slug=faq-reforma-tributaria)</sub>

2. **O que sobra é o IBS e a CBS.** O tributo está dentro do valor que a companhia já pagava.

   R$ 10.000,00 (total pago) − R$ 9.224,45 (comissão sem o tributo) = **R$ 775,55**

   <sub>Interpretação nossa: [Fenacor, perguntas e respostas](https://www.fenacor.org.br/Servicos/ArtigosDetalhes?Slug=faq-reforma-tributaria)</sub>

3. **Calcule o ISS.** Continua igual até 2028. Cai aos poucos a partir de 2029 e acaba em 2033.

   R$ 9.224,45 (comissão) × 5% (alíquota do município) = **R$ 461,22**

   <sub>Julgado: [STF, Tema 118](https://noticias.stf.jus.br/postsnoticias/stf-decide-que-iss-nao-integra-base-de-calculo-do-pis-e-da-cofins), [LC 214, art. 233, § 9º](https://normas.leg.br/?urn=urn:lex:br:federal:lei.complementar:2025-01-16;214!art233), [LC 214, art. 12, § 2º, V](https://normas.leg.br/?urn=urn:lex:br:federal:lei.complementar:2025-01-16;214!art12)</sub>

4. **Veja quanto fica com você.** O IBS e a CBS já saíram do total no começo da conta. É o que sobra antes de IR, contribuição social e custos.

   R$ 9.224,45 (comissão) − R$ 461,22 (ISS) = **R$ 8.763,23**

   <sub>Interpretação nossa: [Fenacor, perguntas e respostas](https://www.fenacor.org.br/Servicos/ArtigosDetalhes?Slug=faq-reforma-tributaria)</sub>

**Pela regra de hoje**

1. **Calcule PIS e Cofins.** O STF tirou o ISS da base em outubro de 2026.

   R$ 10.000,00 (comissão) × 95% (parte sem o ISS) × 3,65% (PIS e Cofins) = **R$ 346,75**

   <sub>Julgado: [STJ, Tema 729](https://processo.stj.jus.br/repetitivos/temas_repetitivos/pesquisa.jsp?cod_tema_final=729&cod_tema_inicial=729&novaConsulta=true&tipo_pesquisa=T)</sub>

2. **Calcule o ISS.** Continua igual até 2028. Cai aos poucos a partir de 2029 e acaba em 2033.

   R$ 10.000,00 (comissão) × 5% (alíquota do município) = **R$ 500,00**

   <sub>Julgado: [STF, Tema 118](https://noticias.stf.jus.br/postsnoticias/stf-decide-que-iss-nao-integra-base-de-calculo-do-pis-e-da-cofins), [LC 214, art. 233, § 9º](https://normas.leg.br/?urn=urn:lex:br:federal:lei.complementar:2025-01-16;214!art233), [LC 214, art. 12, § 2º, V](https://normas.leg.br/?urn=urn:lex:br:federal:lei.complementar:2025-01-16;214!art12)</sub>

3. **Veja quanto fica com você.** É o que sobra antes de IR, contribuição social e custos.

   R$ 10.000,00 (comissão) − R$ 500,00 (ISS) − R$ 346,75 (PIS e Cofins) = **R$ 9.153,25**

   <sub>Julgado: [STJ, Tema 729](https://processo.stj.jus.br/repetitivos/temas_repetitivos/pesquisa.jsp?cod_tema_final=729&cod_tema_inicial=729&novaConsulta=true&tipo_pesquisa=T)</sub>

### Um mês no Simples, tudo no DAS

Comissão de R$ 52.000,00. As companhias descontaram R$ 2.000,00 de apólices canceladas.

**Pela regra nova**

1. **Tire a comissão devolvida.** O tributo acompanha a comissão que ficou.

   R$ 52.000,00 (comissão das notas) − R$ 2.000,00 (comissão devolvida) = **R$ 50.000,00**

   <sub>Interpretação nossa: [Fenacor, perguntas e respostas](https://www.fenacor.org.br/Servicos/ArtigosDetalhes?Slug=faq-reforma-tributaria), [Decreto 12.955, arts. 18 e 57](https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/decreto/d12955.htm), [LC 214, art. 47, §§ 8º e 12](https://normas.leg.br/?urn=urn:lex:br:federal:lei.complementar:2025-01-16;214!art47)</sub>

2. **Ache a alíquota efetiva do Simples.** A receita de doze meses fica na faixa 3 do Anexo III. A parcela a deduzir evita o salto entre faixas.

   (R$ 600.000,00 (receita de 12 meses) × 13,5% (alíquota da faixa) − R$ 17.640,00 (parcela a deduzir)) ÷ R$ 600.000,00 (receita de 12 meses) = **10,56%**

   <sub>Lei: [LC 123](https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp123.htm), [Resolução CGSN 196](https://www.in.gov.br/web/dou/-/resolucao-cgsn-n-196-de-16-de-novembro-de-2026-745832719)</sub>

3. **Calcule o DAS do mês.** A guia única do Simples já reúne os tributos da empresa.

   R$ 50.000,00 (comissão) × 10,56% (alíquota da guia) = **R$ 5.280,00**

   <sub>Lei: [LC 123](https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp123.htm), [Resolução CGSN 196](https://www.in.gov.br/web/dou/-/resolucao-cgsn-n-196-de-16-de-novembro-de-2026-745832719)</sub>

4. **Veja o crédito que vai na nota.** O segurado do regime regular, identificado na nota, recupera só a fatia de IBS e CBS que está no DAS.

   R$ 50.000,00 (comissão) × 1,753% (fatia de IBS e CBS) = **R$ 876,48**

   <sub>Lei: [Fenacor, perguntas e respostas](https://www.fenacor.org.br/Servicos/ArtigosDetalhes?Slug=faq-reforma-tributaria), [Decreto 12.955, arts. 280 e 325, § 2º](https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/decreto/d12955.htm)</sub>

5. **Veja quanto fica com você.** É o que sobra antes dos custos.

   R$ 50.000,00 (comissão) − R$ 5.280,00 (DAS) = **R$ 44.720,00**

   <sub>Lei: [LC 123](https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp123.htm), [Resolução CGSN 196](https://www.in.gov.br/web/dou/-/resolucao-cgsn-n-196-de-16-de-novembro-de-2026-745832719)</sub>

**Pela regra de hoje**

1. **Tire a comissão devolvida.** O tributo acompanha a comissão que ficou.

   R$ 52.000,00 (comissão das notas) − R$ 2.000,00 (comissão devolvida) = **R$ 50.000,00**

   <sub>Interpretação nossa: [Fenacor, perguntas e respostas](https://www.fenacor.org.br/Servicos/ArtigosDetalhes?Slug=faq-reforma-tributaria), [Decreto 12.955, arts. 18 e 57](https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/decreto/d12955.htm), [LC 214, art. 47, §§ 8º e 12](https://normas.leg.br/?urn=urn:lex:br:federal:lei.complementar:2025-01-16;214!art47)</sub>

2. **Ache a alíquota efetiva do Simples.** A receita de doze meses fica na faixa 3 do Anexo III. A parcela a deduzir evita o salto entre faixas.

   (R$ 600.000,00 (receita de 12 meses) × 13,5% (alíquota da faixa) − R$ 17.640,00 (parcela a deduzir)) ÷ R$ 600.000,00 (receita de 12 meses) = **10,56%**

   <sub>Lei: [LC 123](https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp123.htm), [Resolução CGSN 196](https://www.in.gov.br/web/dou/-/resolucao-cgsn-n-196-de-16-de-novembro-de-2026-745832719)</sub>

3. **Calcule o DAS do mês.** A guia única do Simples já reúne os tributos da empresa.

   R$ 50.000,00 (comissão) × 10,56% (alíquota da guia) = **R$ 5.280,00**

   <sub>Lei: [LC 123](https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp123.htm), [Resolução CGSN 196](https://www.in.gov.br/web/dou/-/resolucao-cgsn-n-196-de-16-de-novembro-de-2026-745832719)</sub>

4. **Veja quanto fica com você.** É o que sobra antes dos custos.

   R$ 50.000,00 (comissão) − R$ 5.280,00 (DAS) = **R$ 44.720,00**

   <sub>Lei: [LC 123](https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp123.htm), [Resolução CGSN 196](https://www.in.gov.br/web/dou/-/resolucao-cgsn-n-196-de-16-de-novembro-de-2026-745832719)</sub>

### Pessoa física ou empresa

Comissão de R$ 8.000,00 no mês, ISS de 5%, contador de R$ 300,00 e pró-labore de um salário mínimo. A companhia soma o IBS e a CBS à comissão, então eles entram e saem.

| Caminho | ISS | DAS | INSS | IR e contribuição social | Contador | Sobra em março | Sobra hoje |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Pessoa física | − R$ 400,00 | R$ 0,00 | − R$ 880,00 | − R$ 1.049,27 | R$ 0,00 | **R$ 5.670,73** | R$ 5.670,73 |
| Simples | R$ 0,00 | − R$ 480,00 | − R$ 191,73 | R$ 0,00 | − R$ 300,00 | **R$ 7.028,27** | R$ 7.041,69 |
| Simples híbrido | R$ 0,00 | − R$ 405,12 | − R$ 191,73 | R$ 0,00 | − R$ 300,00 | **R$ 7.103,15** | R$ 7.041,69 |
| Lucro presumido | − R$ 400,00 | R$ 0,00 | − R$ 540,33 | − R$ 614,40 | − R$ 300,00 | **R$ 6.145,27** | R$ 5.905,69 |

- **Pessoa física.** INSS de 11% até o teto de R$ 8.475,55. O IR é o que a companhia desconta no mês: ela tira da comissão o INSS ou o desconto simplificado de R$ 607,20, o que for maior, e depois aplica a redução que zera o imposto de quem recebe até R$ 5.000,00. O ISS só entra na declaração do ano, pelo livro-caixa. Neste mês, ele faria voltar R$ 110,00, que ficam fora da comparação.

- **Empresa.** INSS de 11% e IR só sobre o pró-labore. No lucro presumido entram 20% de INSS da empresa, 15% de IRPJ e 9% de CSLL sobre 32% da comissão.

- **Lucro retirado.** Até R$ 50.000,00 por mês não paga IR. Acima disso, a conta retém 10%.

- **Outro serviço.** Vistoria, regulação e perícia usam a mesma conta com a alíquota geral de 10,5%. Profissão com conselho paga 7,35%. A tela faz essa conta só para pessoa física, porque o anexo do Simples muda com o serviço.

- **Ponto de troca.** A tela procura, de real em real, a primeira comissão em que o Simples deixa mais que a pessoa física. Neste mês, é R$ 4.918,00.

<sub>Estimativa nossa</sub>

## Arredondamento

Cada valor em reais fecha em centavos. Metade exata vai para o centavo par, como no código aberto da Receita: 2,005 vira 2,00 e 2,015 vira 2,02.

A nota fiscal arredonda CBS e IBS em separado. A apuração arredonda a soma. Por isso podem diferir em um centavo.

## O que é estimativa

- **Rendimento das reservas.** Valor inventado em cada contrato de exemplo. Na companhia inteira, sai de quatro aplicações de exemplo, cada uma com os dias em que cobriu provisões.
- **Ritmo do ano.** O mês em que cada prêmio entra, cada sinistro é pago e cada aplicação é resgatada é hipótese. A soma dos doze meses fecha com as contas do ano.
- **Companhia inteira.** A divisão dos clientes, a parte de fornecedores regulares e o IR efetivo são hipóteses. Quem consulta pode mudar os fatores dos clientes.
- **Preço dos contratos.** O prêmio é igual nas duas regras. Na regra nova, IBS e CBS estão dentro dele. A companhia pode reajustar, e a página mostra o reajuste que devolve o resultado.
- **Tributo estimado na contratação.** Parte de uma margem inventada, porque o sinistro ainda não é conhecido. O fim da história mostra os dois valores. A diferença fica na conta estimada e ajusta as estimativas seguintes, como manda o manual da SUSEP.
- **Comissão dos contratos.** Entra pelo mesmo total de hoje. Se a companhia somar o tributo do corretor, a dedução aumenta junto, porque a lei usa o total da nota.
- **Conta auxiliar do tributo.** Não foi localizado exemplo oficial que junte o manual da DeRE e o da SUSEP. A página usa a conta de natureza 7 que o manual da DeRE admite.
- **Provisão antiga.** O prêmio recebido antes de março e ainda na provisão pode não pagar nenhum dos tributos. A página não conta com esse ganho.
- **Fornecedores.** Os contratos de exemplo supõem todos no regime regular. O mês da GCS Resseguradora, em Executivo, supõe 80%.
- **Corretora no Simples.** Receita de R$ 600.000,00 por ano, usada para estimar o crédito que vem do DAS.
- **Autônomo.** IR e INSS de 2027 usam os valores de 2026, porque a tabela nova não foi localizada.
- **Alíquota geral depois de 2027.** Repete a de 2027, porque a dos anos seguintes não foi localizada.

## O que a conta não faz

- Não calcula IR nem contribuição social nos contratos e no mês. Na companhia inteira, os dois entram por uma alíquota efetiva.
- Não soma multa, juros nem obrigação acessória.
- Não soma, nos seguros e na companhia inteira, o PIS e a Cofins de importação que hoje incidem no prêmio cedido ao exterior, de 9,25% sobre 15% do valor. Eles aparecem nos contratos e no mês de resseguro, quando quem aceita o risco não paga aqui.
- Na tela de cálculo, não separa a parcela de apólice antiga recebida depois de março. Pela lei ela segue a data do recebimento, então basta digitar o que entrou no mês. O prêmio que já pagou PIS e Cofins é separado só na DeRE de exemplo.
- Não gera o arquivo da DeRE. Mostra o que cada evento leva e de que conta sai. Os contratos de quem toma crédito entram somados, e na declaração vão um a um.
- Não substitui a calculadora oficial da Receita nem o parecer de um profissional.

## Como os números são conferidos

1. **Casos feitos à mão.** [`testes/casos.json`](../testes/casos.json) traz a aritmética escrita de cada um, e todas as contas do motor têm pelo menos um.
2. **Dois motores.** A mesma regra está escrita em Python e em TypeScript, e milhares de casos são comparados campo a campo.
3. **Partidas dobradas.** Todo lançamento fecha. Na DeRE, o balancete de cada mês fecha, e o saldo de um mês é o ponto de partida do seguinte.
4. **Exemplos oficiais.** Os exemplos resolvidos do manual da DeRE passam pelas mesmas funções e dão o mesmo valor.
5. **Passo a passo.** Os passos mostrados na tela são refeitos com os números escritos neles e comparados com o motor.
6. **Textos.** Todo valor em reais e toda porcentagem escritos nas áreas, nas respostas e nos exemplos saem de uma norma ou do motor. [`testes/test_textos.py`](../testes/test_textos.py) refaz cada um.
7. **Tela.** Todas as abas são abertas em um navegador, no computador e no celular, com regras de acessibilidade.

O que foi lido na fonte e o que ainda está em aberto está em [`FONTES.md`](FONTES.md).
