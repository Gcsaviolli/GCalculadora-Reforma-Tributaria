# Metodologia

> Este arquivo é escrito pelo próprio código, com as mesmas funções que a página usa. Um teste falha se o texto e a conta se separarem. Para atualizar: `npm --prefix painel run metodologia`.

Cada conta desta plataforma cabe em poucos passos. Eles estão aqui com números de exemplo, todos inventados, e com a fonte de cada regra. Na página, os mesmos passos aparecem com os números de quem consulta, em *Comece aqui*, *A conta, passo a passo*.

## A ideia central

- **Base.** No seguro, na previdência e na capitalização, IBS e CBS incidem sobre a margem: o que entrou menos o que a lei deixa deduzir. Não incidem sobre o prêmio.

- **Por fora.** O tributo se soma ao preço. Não é receita nem despesa e passa só pelo balanço.

- **Caixa.** Conta o que foi recebido e pago no mês, e não o que foi emitido.

- **Dedução ou crédito.** O mesmo gasto nunca faz as duas coisas.

## Alíquotas

| Ano | Seguro | Redução da corretagem | Corretagem | ISS que resta |
|---|---|---|---|---|
| 2027 | 10,85% | 2 p.p. | 8,85% | 100% |
| 2028 | 10,85% | 2 p.p. | 8,85% | 100% |
| 2029 | 11% | 1,8 p.p. | 9,2% | 90% |
| 2030 | 11,15% | 1,6 p.p. | 9,55% | 80% |
| 2031 | 11,3% | 1,4 p.p. | 9,9% | 70% |
| 2032 | 11,5% | 1,2 p.p. | 10,3% | 60% |
| 2033 | 12,5% | 0 p.p. | 12,5% | 0% |

Fonte: LC 214, art. 233 e § 10, na redação da LC 227. A divisão entre CBS e IBS só está definida para 2027 e 2028: 10,75% e 0,1% no seguro. Compras comuns seguem a alíquota geral de 10,5%, sendo 10,4% de CBS e 0,1% de IBS.

Os valores ficam em [`regras/aliquotas.json`](../regras/aliquotas.json). Nenhum deles está escrito dentro do código.

## As contas, com exemplo

### Seguro, automóvel, casco

Carro de passeio de uso particular, vigência de um ano. Um mês da GCS Seguradora neste ramo.

**Pela regra nova**

1. **Some o que entra na base.** Entram os prêmios recebidos no mês e a parte do rendimento das reservas ligada a quem não toma crédito.

   R$ 15.000.000,00 (prêmios recebidos) + R$ 990.000,00 (rendimento das reservas) = **R$ 15.990.000,00**

   <sub>Lei: [LC 214, art. 223](https://normas.leg.br/?urn=urn:lex:br:federal:lei.complementar:2025-01-16;214!art223), [LC 214, art. 301](https://planalto.gov.br/ccivil_03/leis/lcp/lcp214compilado.htm)</sub>

2. **Some o que a lei deixa deduzir.** O sinistro só deduz quando o segurado não toma crédito, e já sem salvados. A comissão precisa de nota do corretor.

   R$ 8.280.000,00 (sinistros dedutíveis) + R$ 3.000.000,00 (comissões) + R$ 150.000,00 (prêmios devolvidos) = **R$ 11.430.000,00**

   <sub>Lei: [LC 214, art. 223](https://normas.leg.br/?urn=urn:lex:br:federal:lei.complementar:2025-01-16;214!art223), [LC 214, art. 301](https://planalto.gov.br/ccivil_03/leis/lcp/lcp214compilado.htm)</sub>

3. **Tire as deduções e chegue à margem.** É sobre a margem que IBS e CBS incidem, conforme o art. 223 da LC 214. Despesa administrativa não entra na conta.

   R$ 15.990.000,00 (entra na base) − R$ 11.430.000,00 (deduções) = **R$ 4.560.000,00**

   <sub>Lei: [LC 214, art. 223](https://normas.leg.br/?urn=urn:lex:br:federal:lei.complementar:2025-01-16;214!art223), [LC 214, art. 301](https://planalto.gov.br/ccivil_03/leis/lcp/lcp214compilado.htm)</sub>

4. **Aplique a alíquota do ano.** A soma de IBS e CBS de 2027 está no art. 233 da LC 214. O tributo é cobrado por fora: ele se soma ao preço e não entra na receita.

   R$ 4.560.000,00 (margem) × 10,85% (alíquota de 2027) = **R$ 494.760,00**

   <sub>Lei: [LC 214, art. 233](https://normas.leg.br/?urn=urn:lex:br:federal:lei.complementar:2025-01-16;214!art233)</sub>

5. **Separe o crédito das compras.** O valor pago ao fornecedor já traz o tributo dentro. Por isso a conta multiplica por 10,5% e divide por 1,105. Só vale a parte comprada de fornecedor no regime regular.

   R$ 750.000,00 (compras pagas) × 80% (fornecedores regulares) × 10,5% (alíquota geral) ÷ 1,105 (1 mais a alíquota geral) = **R$ 57.013,57**

   <sub>Estimativa nossa: [Resolução do Senado 61](https://legis.senado.leg.br/norma/44612226/publicacao/44616287), [Cartilha da CBS](https://www.gov.br/fazenda/pt-br/assuntos/noticias/2026/dezembro/arquivo/cartilha-cbs-perguntas-e-respostas)</sub>

6. **Abata o crédito e recolha a diferença.** Crédito de CBS só abate CBS, e crédito de IBS só abate IBS. O que não couber fica como saldo para os meses seguintes.

   R$ 494.760,00 (tributo do mês) − R$ 57.013,57 (crédito usado) = **R$ 437.746,43**

   <sub>Lei: [Decreto 12.955, art. 47, § 1º](https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/decreto/d12955.htm)</sub>

**Pela regra atual**

1. **Calcule o IOF.** O IOF incide sobre o prêmio inteiro, sem dedução. Em 1º de março ele acaba para seguros.

   R$ 15.000.000,00 (prêmios recebidos) − R$ 150.000,00 (prêmios devolvidos) × 7,38% (alíquota do ramo) = **R$ 1.095.930,00**

   <sub>Lei: [Decreto 6.306, arts. 22 e 23](https://www.planalto.gov.br/ccivil_03/_ato2007-2010/2007/decreto/d6306compilado.htm), [EC 132](https://www.planalto.gov.br/ccivil_03/constituicao/emendas/emc/emc132.htm)</sub>

2. **Ache a base de PIS e Cofins.** É o prêmio que ficou com a companhia menos o sinistro que ela pagou por conta própria. A comissão não deduz, pela leitura da Receita.

   R$ 15.000.000,00 (prêmios recebidos) − R$ 150.000,00 (prêmios devolvidos) − R$ 750.000,00 (resseguro cedido) − R$ 7.830.000,00 (sinistro retido) = **R$ 6.270.000,00**

   <sub>Lei: [Lei 9.701](https://www.planalto.gov.br/ccivil_03/leis/l9701.htm), [Lei 10.684](https://www.planalto.gov.br/ccivil_03/leis/2003/l10.684.htm)</sub>

3. **Aplique PIS e Cofins.** São 0,65% de PIS e 4% de Cofins.

   R$ 6.270.000,00 (base de hoje) × 4,65% (PIS e Cofins) = **R$ 291.555,00**

   <sub>Lei: [Lei 9.701](https://www.planalto.gov.br/ccivil_03/leis/l9701.htm), [Lei 10.684](https://www.planalto.gov.br/ccivil_03/leis/2003/l10.684.htm)</sub>

4. **Some os dois.** É o tributo do mês pela regra que vale até fevereiro de 2027.

   R$ 1.095.930,00 (IOF) + R$ 291.555,00 (PIS e Cofins) = **R$ 1.387.485,00**

   <sub>Lei: [Decreto 6.306, arts. 22 e 23](https://www.planalto.gov.br/ccivil_03/_ato2007-2010/2007/decreto/d6306compilado.htm), [EC 132](https://www.planalto.gov.br/ccivil_03/constituicao/emendas/emc/emc132.htm)</sub>

### Corretagem, Lucro presumido

Comissão de R$ 10.000,00 no mês, com ISS de 5%.

**Pela regra nova**

1. **Calcule o IBS e a CBS da nota.** A corretagem segue a alíquota do seguro, com dois pontos a menos em 2027 e 2028 porque ainda paga ISS. O ISS sai da base.

   R$ 10.000,00 (comissão) × 95% (parte sem o ISS) × 8,85% (alíquota da corretagem) = **R$ 840,75**

   <sub>Lei: [LC 214, art. 228](https://normas.leg.br/?urn=urn:lex:br:federal:lei.complementar:2025-01-16;214!art228), [LC 214, art. 233, § 10](https://normas.leg.br/?urn=urn:lex:br:federal:lei.complementar:2025-01-16;214!art233)</sub>

2. **Calcule o ISS.** Continua igual até 2028. Cai aos poucos a partir de 2029 e acaba em 2033.

   R$ 10.000,00 (comissão) × 5% (alíquota do município) = **R$ 500,00**

   <sub>Lei: [STF, Tema 118](https://noticias.stf.jus.br/postsnoticias/stf-decide-que-iss-nao-integra-base-de-calculo-do-pis-e-da-cofins), [LC 214, art. 233, § 9º](https://normas.leg.br/?urn=urn:lex:br:federal:lei.complementar:2025-01-16;214!art233)</sub>

3. **Veja quanto fica com você.** O IBS e a CBS destacados só passam pela conta do corretor. O crédito usado devolve o tributo que já foi pago ao fornecedor.

   R$ 10.000,00 (comissão) − R$ 500,00 (ISS) = **R$ 9.500,00**

   <sub>Lei: [Fenacor, perguntas e respostas](https://www.fenacor.org.br/Servicos/ArtigosDetalhes?Slug=faq-reforma-tributaria)</sub>

**Pela regra atual**

1. **Calcule PIS e Cofins.** O STF tirou o ISS da base em outubro de 2026.

   R$ 10.000,00 (comissão) × 95% (parte sem o ISS) × 3,65% (PIS e Cofins) = **R$ 346,75**

   <sub>Julgado: [STJ, Tema 729](https://processo.stj.jus.br/repetitivos/temas_repetitivos/pesquisa.jsp?cod_tema_final=729&cod_tema_inicial=729&novaConsulta=true&tipo_pesquisa=T)</sub>

2. **Calcule o ISS.** Continua igual até 2028. Cai aos poucos a partir de 2029 e acaba em 2033.

   R$ 10.000,00 (comissão) × 5% (alíquota do município) = **R$ 500,00**

   <sub>Lei: [STF, Tema 118](https://noticias.stf.jus.br/postsnoticias/stf-decide-que-iss-nao-integra-base-de-calculo-do-pis-e-da-cofins), [LC 214, art. 233, § 9º](https://normas.leg.br/?urn=urn:lex:br:federal:lei.complementar:2025-01-16;214!art233)</sub>

3. **Veja quanto fica com você.** O IBS e a CBS destacados só passam pela conta do corretor. O crédito usado devolve o tributo que já foi pago ao fornecedor.

   R$ 10.000,00 (comissão) − R$ 500,00 (ISS) − R$ 346,75 (PIS e Cofins) = **R$ 9.153,25**

   <sub>Lei: [Fenacor, perguntas e respostas](https://www.fenacor.org.br/Servicos/ArtigosDetalhes?Slug=faq-reforma-tributaria)</sub>

### Corretagem, Simples, tudo no DAS

Comissão de R$ 10.000,00 no mês, com ISS de 5%.

**Pela regra nova**

1. **Ache a alíquota efetiva do Simples.** A receita de doze meses fica na faixa 1 do Anexo III. A parcela a deduzir evita o salto entre faixas.

   R$ 120.000,00 (receita de 12 meses) × 6% (alíquota da faixa) − R$ 0,00 (parcela a deduzir) ÷ R$ 120.000,00 (receita de 12 meses) = **6%**

   <sub>Lei: [LC 123](https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp123.htm), [Resolução CGSN 196](https://www.in.gov.br/web/dou/-/resolucao-cgsn-n-196-de-16-de-novembro-de-2026-745832719)</sub>

2. **Calcule o DAS do mês.** A guia única do Simples já reúne os tributos da empresa.

   R$ 10.000,00 (comissão) × 6% (alíquota da guia) = **R$ 600,00**

   <sub>Lei: [LC 123](https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp123.htm), [Resolução CGSN 196](https://www.in.gov.br/web/dou/-/resolucao-cgsn-n-196-de-16-de-novembro-de-2026-745832719)</sub>

3. **Veja o crédito que vai na nota.** Quem paga a comissão e está no regime regular recupera só a fatia de IBS e CBS do DAS.

   R$ 10.000,00 (comissão) × 0,936% (fatia de IBS e CBS) = **R$ 93,60**

   <sub>Lei: [Fenacor, perguntas e respostas](https://www.fenacor.org.br/Servicos/ArtigosDetalhes?Slug=faq-reforma-tributaria)</sub>

4. **Veja quanto fica com você.** O IBS e a CBS destacados só passam pela conta do corretor. O crédito usado devolve o tributo que já foi pago ao fornecedor.

   R$ 10.000,00 (comissão) − R$ 600,00 (DAS) = **R$ 9.400,00**

   <sub>Lei: [LC 123](https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp123.htm), [Resolução CGSN 196](https://www.in.gov.br/web/dou/-/resolucao-cgsn-n-196-de-16-de-novembro-de-2026-745832719)</sub>

**Pela regra atual**

1. **Ache a alíquota efetiva do Simples.** A receita de doze meses fica na faixa 1 do Anexo III. A parcela a deduzir evita o salto entre faixas.

   R$ 120.000,00 (receita de 12 meses) × 6% (alíquota da faixa) − R$ 0,00 (parcela a deduzir) ÷ R$ 120.000,00 (receita de 12 meses) = **6%**

   <sub>Lei: [LC 123](https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp123.htm), [Resolução CGSN 196](https://www.in.gov.br/web/dou/-/resolucao-cgsn-n-196-de-16-de-novembro-de-2026-745832719)</sub>

2. **Calcule o DAS do mês.** A guia única do Simples já reúne os tributos da empresa.

   R$ 10.000,00 (comissão) × 6% (alíquota da guia) = **R$ 600,00**

   <sub>Lei: [LC 123](https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp123.htm), [Resolução CGSN 196](https://www.in.gov.br/web/dou/-/resolucao-cgsn-n-196-de-16-de-novembro-de-2026-745832719)</sub>

3. **Veja quanto fica com você.** O IBS e a CBS destacados só passam pela conta do corretor. O crédito usado devolve o tributo que já foi pago ao fornecedor.

   R$ 10.000,00 (comissão) − R$ 600,00 (DAS) = **R$ 9.400,00**

   <sub>Lei: [LC 123](https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp123.htm), [Resolução CGSN 196](https://www.in.gov.br/web/dou/-/resolucao-cgsn-n-196-de-16-de-novembro-de-2026-745832719)</sub>

### Previdência, VGBL individual

Quem declara no modelo simplificado e aporta todo mês.

**Pela regra nova**

1. **Some o que entra na base.** Entram as contribuições, os prêmios com cobertura por sobrevivência e o encargo do fundo. O rendimento das aplicações fica fora.

   R$ 1.000.000,00 (contribuições e prêmios) + R$ 45.000,00 (encargo do fundo) = **R$ 1.045.000,00**

   <sub>Lei: [LC 214, art. 224](https://normas.leg.br/?urn=urn:lex:br:federal:lei.complementar:2025-01-16;214!art224)</sub>

2. **Some o que a lei deixa deduzir.** A parte da contribuição que vira provisão é do participante, e por isso sai da base. O benefício de risco só deduz em previdência complementar.

   R$ 980.000,00 (vai para provisão) + R$ 12.000,00 (intermediação) = **R$ 992.000,00**

   <sub>Lei: [LC 214, art. 224](https://normas.leg.br/?urn=urn:lex:br:federal:lei.complementar:2025-01-16;214!art224)</sub>

3. **Tire as deduções e chegue à margem.** É sobre a margem que IBS e CBS incidem, conforme o art. 224 da LC 214. Despesa administrativa não entra na conta.

   R$ 1.045.000,00 (entra na base) − R$ 992.000,00 (deduções) = **R$ 53.000,00**

   <sub>Lei: [LC 214, art. 224](https://normas.leg.br/?urn=urn:lex:br:federal:lei.complementar:2025-01-16;214!art224)</sub>

4. **Aplique a alíquota do ano.** A soma de IBS e CBS de 2027 está no art. 233 da LC 214. O tributo é cobrado por fora: ele se soma ao preço e não entra na receita.

   R$ 53.000,00 (margem) × 10,85% (alíquota de 2027) = **R$ 5.750,50**

   <sub>Lei: [LC 214, art. 233](https://normas.leg.br/?urn=urn:lex:br:federal:lei.complementar:2025-01-16;214!art233)</sub>

5. **Separe o crédito das compras.** O valor pago ao fornecedor já traz o tributo dentro. Por isso a conta multiplica por 10,5% e divide por 1,105. Só vale a parte comprada de fornecedor no regime regular.

   R$ 20.000,00 (compras pagas) × 80% (fornecedores regulares) × 10,5% (alíquota geral) ÷ 1,105 (1 mais a alíquota geral) = **R$ 1.520,36**

   <sub>Estimativa nossa: [Resolução do Senado 61](https://legis.senado.leg.br/norma/44612226/publicacao/44616287), [Cartilha da CBS](https://www.gov.br/fazenda/pt-br/assuntos/noticias/2026/dezembro/arquivo/cartilha-cbs-perguntas-e-respostas)</sub>

6. **Abata o crédito e recolha a diferença.** Crédito de CBS só abate CBS, e crédito de IBS só abate IBS. O que não couber fica como saldo para os meses seguintes.

   R$ 5.750,50 (tributo do mês) − R$ 1.520,36 (crédito usado) = **R$ 4.230,14**

   <sub>Lei: [Decreto 12.955, art. 47, § 1º](https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/decreto/d12955.htm)</sub>

**Pela regra atual**

1. **Ache a base de PIS e Cofins.** A parcela que vai para provisões sai da base. Intermediação não deduz nesta leitura, porque não foi localizada previsão expressa.

   R$ 1.045.000,00 (receitas) − R$ 980.000,00 (vai para provisão) = **R$ 65.000,00**

   <sub>Interpretação nossa: [Lei 9.718, art. 3º, §§ 5º e 6º](https://www.planalto.gov.br/ccivil_03/leis/l9718compilada.htm), [IN RFB 1.911, arts. 672 a 674](https://www.in.gov.br/en/web/dou/-/instrucao-normativa-n-1.911-de-11-de-outubro-de-2019-221810934)</sub>

2. **Aplique PIS e Cofins.** São 0,65% de PIS e 4% de Cofins.

   R$ 65.000,00 (base de hoje) × 4,65% (PIS e Cofins) = **R$ 3.022,50**

   <sub>Lei: [Lei 9.701, art. 1º](https://www.planalto.gov.br/ccivil_03/leis/l9701.htm), [Lei 9.718, art. 3º, §§ 5º e 6º](https://www.planalto.gov.br/ccivil_03/leis/l9718compilada.htm), [IN RFB 1.911, arts. 672 a 674](https://www.in.gov.br/en/web/dou/-/instrucao-normativa-n-1.911-de-11-de-outubro-de-2019-221810934)</sub>

### Capitalização, tradicional, pagamento único

Cliente do banco paga R$ 1.000 de uma vez e resgata ao fim do prazo.

**Pela regra nova**

1. **Some o que entra na base.** Entram a arrecadação com os títulos e o que ficou com a sociedade por prescrição ou penalidade.

   R$ 400.000,00 (arrecadação) + R$ 4.000,00 (prescrição e penalidade) = **R$ 404.000,00**

   <sub>Lei: [LC 214, art. 225](https://normas.leg.br/?urn=urn:lex:br:federal:lei.complementar:2025-01-16;214!art225)</sub>

2. **Some o que a lei deixa deduzir.** As parcelas que formam a reserva de resgate e a de sorteio pertencem ao cliente e saem da base.

   R$ 340.000,00 (provisão de resgate) + R$ 20.000,00 (provisão de sorteio) + R$ 5.000,00 (cancelamentos) + R$ 8.000,00 (intermediação) = **R$ 373.000,00**

   <sub>Lei: [LC 214, art. 225](https://normas.leg.br/?urn=urn:lex:br:federal:lei.complementar:2025-01-16;214!art225)</sub>

3. **Tire as deduções e chegue à margem.** É sobre a margem que IBS e CBS incidem, conforme o art. 225 da LC 214. Despesa administrativa não entra na conta.

   R$ 404.000,00 (entra na base) − R$ 373.000,00 (deduções) = **R$ 31.000,00**

   <sub>Lei: [LC 214, art. 225](https://normas.leg.br/?urn=urn:lex:br:federal:lei.complementar:2025-01-16;214!art225)</sub>

4. **Aplique a alíquota do ano.** A soma de IBS e CBS de 2027 está no art. 233 da LC 214. O tributo é cobrado por fora: ele se soma ao preço e não entra na receita.

   R$ 31.000,00 (margem) × 10,85% (alíquota de 2027) = **R$ 3.363,50**

   <sub>Lei: [LC 214, art. 233](https://normas.leg.br/?urn=urn:lex:br:federal:lei.complementar:2025-01-16;214!art233)</sub>

5. **Separe o crédito das compras.** O valor pago ao fornecedor já traz o tributo dentro. Por isso a conta multiplica por 10,5% e divide por 1,105. Só vale a parte comprada de fornecedor no regime regular.

   R$ 12.000,00 (compras pagas) × 80% (fornecedores regulares) × 10,5% (alíquota geral) ÷ 1,105 (1 mais a alíquota geral) = **R$ 912,22**

   <sub>Estimativa nossa: [Resolução do Senado 61](https://legis.senado.leg.br/norma/44612226/publicacao/44616287), [Cartilha da CBS](https://www.gov.br/fazenda/pt-br/assuntos/noticias/2026/dezembro/arquivo/cartilha-cbs-perguntas-e-respostas)</sub>

6. **Abata o crédito e recolha a diferença.** Crédito de CBS só abate CBS, e crédito de IBS só abate IBS. O que não couber fica como saldo para os meses seguintes.

   R$ 3.363,50 (tributo do mês) − R$ 912,22 (crédito usado) = **R$ 2.451,28**

   <sub>Lei: [Decreto 12.955, art. 47, § 1º](https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/decreto/d12955.htm)</sub>

**Pela regra atual**

1. **Ache a base de PIS e Cofins.** A parcela que vai para provisões sai da base. Intermediação não deduz nesta leitura, porque não foi localizada previsão expressa.

   R$ 404.000,00 (receitas) − R$ 360.000,00 (provisões) − R$ 5.000,00 (cancelamentos) = **R$ 39.000,00**

   <sub>Interpretação nossa: [Lei 9.718, art. 3º, §§ 5º e 6º](https://www.planalto.gov.br/ccivil_03/leis/l9718compilada.htm), [IN RFB 1.911, arts. 672 a 674](https://www.in.gov.br/en/web/dou/-/instrucao-normativa-n-1.911-de-11-de-outubro-de-2019-221810934)</sub>

2. **Aplique PIS e Cofins.** São 0,65% de PIS e 4% de Cofins.

   R$ 39.000,00 (base de hoje) × 4,65% (PIS e Cofins) = **R$ 1.813,50**

   <sub>Lei: [Lei 9.701, art. 1º](https://www.planalto.gov.br/ccivil_03/leis/l9701.htm), [Lei 9.718, art. 3º, §§ 5º e 6º](https://www.planalto.gov.br/ccivil_03/leis/l9718compilada.htm), [IN RFB 1.911, arts. 672 a 674](https://www.in.gov.br/en/web/dou/-/instrucao-normativa-n-1.911-de-11-de-outubro-de-2019-221810934)</sub>

### Resseguro, quota-parte de automóvel

Resseguradora local. A cedente repassa 20% de cada apólice e de cada sinistro.

**Pela regra nova**

1. **Aplique a alíquota zero.** Resseguro e retrocessão ficam sujeitos a IBS e CBS com alíquota zero, inclusive quando o prêmio vai ao exterior.

   R$ 500.000,00 (prêmio aceito) × 0% (alíquota zero) = **R$ 0,00**

   <sub>Lei: [LC 214, art. 223, § 4º](https://normas.leg.br/?urn=urn:lex:br:federal:lei.complementar:2025-01-16;214!art223), [Decreto 12.955, art. 322](https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/decreto/d12955.htm)</sub>

2. **Separe o crédito das compras.** Alíquota zero não é isenção: o crédito continua. O valor pago já traz o tributo dentro, e por isso a conta divide por 1,105.

   R$ 20.000,00 (compras pagas) × 80% (fornecedores regulares) × 10,5% (alíquota geral) ÷ 1,105 (1 mais a alíquota geral) = **R$ 1.520,36**

   <sub>Lei: [LC 214, art. 52](https://normas.leg.br/?urn=urn:lex:br:federal:lei.complementar:2025-01-16;214!art52), [LC 214, art. 51](https://normas.leg.br/?urn=urn:lex:br:federal:lei.complementar:2025-01-16;214!art51)</sub>

**Pela regra atual**

1. **Ache o que ficou com a resseguradora.** É o prêmio aceito menos o que foi repassado em retrocessão.

   R$ 500.000,00 (prêmio aceito) − R$ 50.000,00 (retrocessão) = **R$ 450.000,00**

   <sub>Lei: [Lei 9.701, art. 1º](https://www.planalto.gov.br/ccivil_03/leis/l9701.htm), [Lei 9.718, art. 3º, §§ 5º e 6º](https://www.planalto.gov.br/ccivil_03/leis/l9718compilada.htm), [IN RFB 1.911, arts. 672 a 674](https://www.in.gov.br/en/web/dou/-/instrucao-normativa-n-1.911-de-11-de-outubro-de-2019-221810934)</sub>

2. **Tire os sinistros e aplique PIS e Cofins.** A comissão à cedente não deduz nesta leitura.

   R$ 150.000,00 (retido menos sinistros) × 4,65% (PIS e Cofins) = **R$ 6.975,00**

   <sub>Interpretação nossa: [Lei 9.718, art. 3º, §§ 5º e 6º](https://www.planalto.gov.br/ccivil_03/leis/l9718compilada.htm), [IN RFB 1.911, arts. 672 a 674](https://www.in.gov.br/en/web/dou/-/instrucao-normativa-n-1.911-de-11-de-outubro-de-2019-221810934)</sub>

## Arredondamento

Cada valor em reais fecha em centavos. Metade exata vai para o centavo par, como no código aberto da Receita: 2,005 vira 2,00 e 2,015 vira 2,02. Em rateio, os centavos que sobram vão um a um para as primeiras parcelas.

A nota fiscal arredonda CBS e IBS em separado. A apuração arredonda a soma. Por isso podem diferir em um centavo.

## O que é estimativa

- Rendimento das reservas: 12% ao ano, inventado.

- Fornecedores no regime regular: 80% das compras.

- Corretora no Simples: receita de R$ 600.000,00 por ano, usada para estimar o crédito que vem do DAS.

- Alíquota geral depois de 2027: repete a de 2027, porque a dos anos seguintes não foi localizada.

- Imposto de renda e INSS da pessoa física em 2027: repetem as tabelas de 2026.

## O que a conta não faz

- Não calcula IRPJ e CSLL da companhia.

- Não soma multa, juros nem obrigação acessória.

- Não trata parcela emitida antes da virada como regra fechada. Há duas leituras e a página mostra as duas.

- Não substitui a calculadora oficial da Receita nem o parecer de um profissional.

## Como os números são conferidos

1. **Casos feitos à mão.** [`testes/casos.json`](../testes/casos.json) traz a aritmética escrita de cada um, e todas as contas do motor têm pelo menos um.

2. **Dois motores.** A mesma regra está escrita em Python e em TypeScript, e milhares de casos são comparados campo a campo.

3. **Partidas dobradas.** Todo lançamento fecha, e as demonstrações são a soma dos lançamentos.

4. **Passo a passo.** Os passos mostrados na tela são refeitos com os números escritos neles e comparados com o motor.

5. **Tela.** Todas as abas são abertas em um navegador, no computador e no celular, com regras de acessibilidade.

O que foi lido na fonte e o que ainda está em aberto está em [`FONTES.md`](FONTES.md).
