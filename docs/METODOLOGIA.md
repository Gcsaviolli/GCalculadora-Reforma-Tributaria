# Metodologia

> Este arquivo é escrito pelo próprio código, com as mesmas funções que a página usa. A conferência falha se o texto e a conta se separarem. Para atualizar: `npm --prefix painel run metodologia`.

Cada conta desta plataforma cabe em poucos passos. Eles estão aqui com números de exemplo, nenhum de empresa real, e com a fonte de cada regra. Na página, os mesmos passos aparecem com os números de quem consulta, em *Contratos, Calcular um mês*.

## A ideia central

- **Base.** No seguro, IBS e CBS incidem sobre a margem: o que entrou menos o que a lei deixa deduzir. Não incidem sobre o prêmio.
- **Por fora.** O tributo se soma ao preço. Não é receita nem despesa e passa só pelo balanço.
- **Caixa.** Conta o que foi recebido e pago no mês, e não o que foi emitido.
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

Fonte: LC 214, art. 233 e § 10, na redação da LC 227. A divisão entre CBS e IBS só está definida para 2027 e 2028: 10,75% e 0,1% no seguro. Compras comuns seguem a alíquota geral de 10,5%, sendo 10,4% de CBS e 0,1% de IBS.

Os valores ficam em [`regras/aliquotas.json`](../regras/aliquotas.json). Nenhum deles está escrito dentro do código.

## Seguro e resseguro

### Automóvel, do início ao fim

Uma motorista segura o carro de passeio por um ano. O IOF de 7,38% desaparece, e a batida passa a reduzir a base de IBS e CBS.

| Quando | Movimento | Valor | Efeito hoje | Efeito na regra nova |
| --- | --- | --- | --- | --- |
| Abril de 2027 | Prêmio recebido | R$ 3.200,00 | R$ 384,96 | R$ 347,20 |
| Abril de 2027 | Compra de fornecedor | R$ 110,50 | R$ 0,00 | − R$ 10,50 |
| Maio de 2027 | Comissão ao corretor | R$ 640,00 | R$ 0,00 | − R$ 69,44 |
| Agosto de 2027 | Indenização paga | R$ 1.920,00 | − R$ 89,28 | − R$ 208,32 |
| Setembro de 2027 | Venda do salvado | R$ 120,00 | R$ 5,58 | R$ 13,02 |
| Março de 2028 | Rendimento das reservas | R$ 190,00 | R$ 0,00 | R$ 20,62 |
| **Fim** | **Vida inteira** |  | **R$ 301,26** | **R$ 92,58** |

### O mesmo contrato em um mês só

As telas de cálculo apuram um mês. Aqui, a soma do contrato entra inteira em 2027.

**Pela regra nova**

1. **Some o que entra na base.** Entram os prêmios recebidos no mês e a parte do rendimento das reservas ligada a quem não toma crédito.

   R$ 3.200,00 (prêmios recebidos) + R$ 190,00 (rendimento das reservas) = **R$ 3.390,00**

   <sub>Lei: [LC 214, art. 223](https://normas.leg.br/?urn=urn:lex:br:federal:lei.complementar:2025-01-16;214!art223), [LC 214, art. 301](https://planalto.gov.br/ccivil_03/leis/lcp/lcp214compilado.htm)</sub>

2. **Some o que a lei deixa deduzir.** O sinistro só deduz quando o segurado não toma crédito, e já sem salvados. A comissão precisa de nota do corretor.

   R$ 1.800,00 (sinistros dedutíveis) + R$ 640,00 (comissões) = **R$ 2.440,00**

   <sub>Lei: [LC 214, art. 223](https://normas.leg.br/?urn=urn:lex:br:federal:lei.complementar:2025-01-16;214!art223), [LC 214, art. 301](https://planalto.gov.br/ccivil_03/leis/lcp/lcp214compilado.htm)</sub>

3. **Tire as deduções e chegue à margem.** É sobre a margem que IBS e CBS incidem, conforme o art. 223 da LC 214. Despesa administrativa não entra na conta.

   R$ 3.390,00 (entra na base) − R$ 2.440,00 (deduções) = **R$ 950,00**

   <sub>Lei: [LC 214, art. 223](https://normas.leg.br/?urn=urn:lex:br:federal:lei.complementar:2025-01-16;214!art223), [LC 214, art. 301](https://planalto.gov.br/ccivil_03/leis/lcp/lcp214compilado.htm)</sub>

4. **Aplique a alíquota do ano.** A soma de IBS e CBS de 2027 está no art. 233 da LC 214. O tributo é cobrado por fora: ele se soma ao preço e não entra na receita.

   R$ 950,00 (margem) × 10,85% (alíquota de 2027) = **R$ 103,08**

   <sub>Lei: [LC 214, art. 233](https://normas.leg.br/?urn=urn:lex:br:federal:lei.complementar:2025-01-16;214!art233), [Manual da DeRE 1.4.0](https://www.cgibs.gov.br/upload/arquivos/202612/02153215-01-manual-usuario-dere-declaracao-de-regimes-especificos-v-1-4-0.pdf)</sub>

5. **Separe o crédito das compras.** O valor pago ao fornecedor já traz o tributo dentro. Por isso a conta multiplica por 10,5% e divide por 1,105. Só vale a parte comprada de fornecedor no regime regular.

   R$ 110,50 (compras pagas) × 100% (fornecedores regulares) × 10,5% (alíquota geral) ÷ 1,105 (1 mais a alíquota geral) = **R$ 10,50**

   <sub>Lei: [Resolução do Senado 61](https://legis.senado.leg.br/norma/44612226/publicacao/44616287), [Cartilha da CBS](https://www.gov.br/fazenda/pt-br/assuntos/noticias/2026/dezembro/arquivo/cartilha-cbs-perguntas-e-respostas)</sub>

6. **Abata o crédito e recolha a diferença.** Crédito de CBS só abate CBS, e crédito de IBS só abate IBS. O que não couber fica como saldo para os meses seguintes.

   R$ 103,08 (tributo do mês) − R$ 10,50 (crédito usado) = **R$ 92,58**

   <sub>Lei: [Decreto 12.955, art. 47, § 1º](https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/decreto/d12955.htm)</sub>

**Pela regra de hoje**

1. **Calcule o IOF.** O IOF incide sobre o prêmio inteiro, sem dedução. Em 1º de março ele acaba para seguros.

   R$ 3.200,00 (prêmios recebidos) × 7,38% (alíquota do ramo) = **R$ 236,16**

   <sub>Lei: [Decreto 6.306, arts. 22 e 23](https://www.planalto.gov.br/ccivil_03/_ato2007-2010/2007/decreto/d6306compilado.htm), [EC 132](https://www.planalto.gov.br/ccivil_03/constituicao/emendas/emc/emc132.htm)</sub>

2. **Ache a base de PIS e Cofins.** É o prêmio que ficou com a companhia menos o sinistro que ela pagou por conta própria. A comissão não deduz, pela leitura da Receita.

   R$ 3.200,00 (prêmios recebidos) − R$ 1.800,00 (sinistro retido) = **R$ 1.400,00**

   <sub>Lei: [Lei 9.701](https://www.planalto.gov.br/ccivil_03/leis/l9701.htm), [Lei 10.684](https://www.planalto.gov.br/ccivil_03/leis/2003/l10.684.htm)</sub>

3. **Aplique PIS e Cofins.** São 0,65% de PIS e 4% de Cofins.

   R$ 1.400,00 (base de hoje) × 4,65% (PIS e Cofins) = **R$ 65,10**

   <sub>Lei: [Lei 9.701](https://www.planalto.gov.br/ccivil_03/leis/l9701.htm), [Lei 10.684](https://www.planalto.gov.br/ccivil_03/leis/2003/l10.684.htm)</sub>

4. **Some os dois.** É o tributo do mês pela regra que vale até fevereiro de 2027.

   R$ 236,16 (IOF) + R$ 65,10 (PIS e Cofins) = **R$ 301,26**

   <sub>Lei: [Decreto 6.306, arts. 22 e 23](https://www.planalto.gov.br/ccivil_03/_ato2007-2010/2007/decreto/d6306compilado.htm), [EC 132](https://www.planalto.gov.br/ccivil_03/constituicao/emendas/emc/emc132.htm)</sub>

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

   <sub>Lei: [Lei 9.701, art. 1º](https://www.planalto.gov.br/ccivil_03/leis/l9701.htm), [Lei 9.718, art. 3º, §§ 5º e 6º](https://www.planalto.gov.br/ccivil_03/leis/l9718compilada.htm), [IN RFB 1.911, arts. 672 a 674](https://www.in.gov.br/en/web/dou/-/instrucao-normativa-n-1.911-de-11-de-outubro-de-2019-221810934)</sub>

2. **Tire os sinistros e aplique PIS e Cofins.** A comissão à cedente não deduz nesta leitura.

   R$ 336.000,00 (retido menos sinistros) × 4,65% (PIS e Cofins) = **R$ 15.624,00**

   <sub>Interpretação nossa: [Lei 9.718, art. 3º, §§ 5º e 6º](https://www.planalto.gov.br/ccivil_03/leis/l9718compilada.htm), [IN RFB 1.911, arts. 672 a 674](https://www.in.gov.br/en/web/dou/-/instrucao-normativa-n-1.911-de-11-de-outubro-de-2019-221810934)</sub>

## Corretagem

### Uma nota de comissão

Comissão de R$ 1.000,00, com ISS de 5%, fora do Simples. A nota arredonda cada tributo em separado.

| Campo | Conta | Valor |
| --- | --- | --- |
| ISS | 1.000,00 × 5% | R$ 50,00 |
| Base de CBS e IBS | 1.000,00 − 50,00 | R$ 950,00 |
| CBS | 950,00 × 8,75% | R$ 83,12 |
| IBS | 950,00 × 0,1% | R$ 0,95 |
| **Total com o tributo somado** |  | **R$ 1.084,07** |

<sub>Lei: [LC 214, art. 228](https://normas.leg.br/?urn=urn:lex:br:federal:lei.complementar:2025-01-16;214!art228), [LC 214, art. 233, § 10](https://normas.leg.br/?urn=urn:lex:br:federal:lei.complementar:2025-01-16;214!art233)</sub>

### Um mês, lucro presumido

Comissão de R$ 10.000,00, com ISS de 5%. A companhia soma o tributo.

**Pela regra nova**

1. **Calcule o IBS e a CBS da nota.** A corretagem segue a alíquota do seguro, com dois pontos a menos em 2027 e 2028 porque ainda paga ISS. O ISS sai da base.

   R$ 10.000,00 (comissão) × 95% (parte sem o ISS) × 8,85% (alíquota da corretagem) = **R$ 840,75**

   <sub>Lei: [LC 214, art. 228](https://normas.leg.br/?urn=urn:lex:br:federal:lei.complementar:2025-01-16;214!art228), [LC 214, art. 233, § 10](https://normas.leg.br/?urn=urn:lex:br:federal:lei.complementar:2025-01-16;214!art233)</sub>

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

## A companhia em um ano

### A companhia inteira, com clientes PF e PJ

Um ano da GCS Seguradora. As contas partem de demonstrações publicadas, e cada uma foi alterada por um fator. A carteira é dividida por fatores: 35% do prêmio vem de PJ, e 60% desse prêmio é de quem toma crédito. Por real de prêmio, a PJ tem 1,15 vez a indenização e 0,85 vez a comissão da PF.

| Cliente | Prêmio | Indenização que reduz | Comissão | Rendimento na base | Base | IBS e CBS | Crédito do cliente |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Pessoa física | R$ 291.817.500,00 | R$ 96.391.448,93 | R$ 61.350.395,78 | R$ 13.531.700,00 | R$ 147.607.355,29 | R$ 16.015.398,05 | R$ 0,00 |
| PJ sem crédito | R$ 62.853.000,00 | R$ 23.875.420,43 | R$ 11.231.841,69 | R$ 2.914.520,00 | R$ 30.660.257,88 | R$ 3.326.637,98 | R$ 0,00 |
| PJ com crédito | R$ 94.279.500,00 | R$ 0,00 | R$ 16.847.762,53 | R$ 4.371.780,00 | R$ 77.431.737,47 | R$ 8.401.343,52 | R$ 8.401.343,52 |

Base é prêmio menos indenização que reduz, menos comissão, mais o rendimento. No cliente que toma crédito, nem a indenização nem o rendimento entram, e o tributo volta para ele. A soma das bases é R$ 255.699.350,64, e o tributo do ano é R$ 27.743.379,54.

**Crédito tomado.** Compras de R$ 34.400.000,00 × 80% de fornecedores regulares × 10,5% ÷ 1,105 = **R$ 2.615.022,62**. O tributo do ano fica em R$ 25.128.356,92, contra R$ 46.685.865,00 hoje.

**Lucro.** Saem R$ 13.553.355,00 de PIS e Cofins da despesa e entra o crédito das compras. Com IR e contribuição social em 35%, o lucro vai de R$ 39.693.319,25 para R$ 50.202.764,70.

### Quanto do ganho vira preço menor

Baixar o prêmio diminui a receita, a comissão e o tributo. O lucro cai em linha reta com o prêmio, então dois pontos da reta bastam para achar o maior desconto que mantém o lucro de hoje. A tela de Impacto usa uma parte dele, de zero a 100%.

| Parte do ganho no preço | Desconto no prêmio | Tributo do ano | Lucro do ano | Economia dos clientes |
| --- | --- | --- | --- | --- |
| 0% | 0% | R$ 25.128.356,92 | R$ 50.202.764,70 | R$ 13.790.473,97 |
| 25% | 1,2924% | R$ 24.624.220,54 | R$ 47.575.403,34 | R$ 19.988.238,88 |
| 50% | 2,5848% | R$ 24.120.084,16 | R$ 44.948.041,98 | R$ 26.186.003,79 |
| 100% | 5,1696% | R$ 23.111.811,39 | R$ 39.693.319,25 | R$ 38.581.533,63 |

A indenização, as despesas e o volume de vendas ficam iguais. É uma conta de limite, e não uma previsão de preço.

## Arredondamento

Cada valor em reais fecha em centavos. Metade exata vai para o centavo par, como no código aberto da Receita: 2,005 vira 2,00 e 2,015 vira 2,02.

A nota fiscal arredonda CBS e IBS em separado. A apuração arredonda a soma. Por isso podem diferir em um centavo.

## O que é estimativa

- **Rendimento das reservas.** Valor inventado em cada contrato de exemplo. Na companhia inteira, é uma parte da receita financeira.
- **Companhia inteira.** A divisão dos clientes, a parte de fornecedores regulares, o IR efetivo e a parte do rendimento que vem das reservas são hipóteses. Quem consulta pode mudar os fatores dos clientes.
- **Preço dos contratos.** O prêmio sem tributo é igual nas duas regras. A companhia pode reprecificar, e o exemplo não prevê isso.
- **Tributo cobrado do cliente na contratação.** Uma parte inventada do prêmio, porque o sinistro ainda não é conhecido. O fim da história mostra os dois valores. A diferença fica na conta estimada e ajusta as estimativas seguintes, como manda o manual da SUSEP.
- **Comissão dos contratos.** Entra pelo mesmo total de hoje. Se a companhia somar o tributo, a dedução aumenta junto, porque a lei usa o total da nota.
- **Fornecedores.** Os contratos de exemplo supõem todos no regime regular. O mês da GCS Resseguradora, em Executivo, supõe 80%.
- **Corretora no Simples.** Receita de R$ 600.000,00 por ano, usada para estimar o crédito que vem do DAS.
- **Autônomo.** IR e INSS de 2027 usam os valores de 2026, porque a tabela nova não foi localizada.
- **Alíquota geral depois de 2027.** Repete a de 2027, porque a dos anos seguintes não foi localizada.

## O que a conta não faz

- Não calcula IR nem contribuição social nos contratos e no mês. Na companhia inteira, os dois entram por uma alíquota efetiva.
- Não soma multa, juros nem obrigação acessória.
- Não soma, nos seguros e na companhia inteira, o PIS e a Cofins de importação que hoje incidem no prêmio cedido ao exterior, de 9,25% sobre 15% do valor. Eles aparecem nos contratos e no mês de resseguro, quando quem aceita o risco não paga aqui.
- Não separa a parcela de apólice antiga recebida depois de março. Pela lei ela segue a data do recebimento, então basta digitar o que entrou no mês. O prêmio que já pagou PIS e Cofins fica fora.
- Não substitui a calculadora oficial da Receita nem o parecer de um profissional.

## Como os números são conferidos

1. **Casos feitos à mão.** [`testes/casos.json`](../testes/casos.json) traz a aritmética escrita de cada um, e todas as contas do motor têm pelo menos um.
2. **Dois motores.** A mesma regra está escrita em Python e em TypeScript, e milhares de casos são comparados campo a campo.
3. **Partidas dobradas.** Todo lançamento fecha, e o resultado dos lançamentos é o que a tela mostra.
4. **Passo a passo.** Os passos mostrados na tela são refeitos com os números escritos neles e comparados com o motor.
5. **Textos.** Todo valor em reais e toda porcentagem escritos nas áreas, nas respostas e nos exemplos saem de uma norma ou do motor. [`testes/test_textos.py`](../testes/test_textos.py) refaz cada um.
6. **Tela.** Todas as abas são abertas em um navegador, no computador e no celular, com regras de acessibilidade.

O que foi lido na fonte e o que ainda está em aberto está em [`FONTES.md`](FONTES.md).
