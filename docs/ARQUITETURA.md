# Arquitetura

A plataforma é uma página estática. Não há servidor, cadastro nem coleta de dados: a conta roda no navegador de quem consulta.

```mermaid
flowchart LR
  R["regras/*.json<br>lei e leitura"] --> P["motor/<br>Python"]
  R --> T["painel/src/motor/<br>TypeScript"]
  D["dados/*.json<br>notícias, textos e exemplos"] --> V
  T --> V["painel/src/visoes/<br>telas"]
  P <-->|"paridade campo a campo"| T
  C["testes/casos.json<br>contas à mão"] --> P
  C --> T
  P -->|"refaz os valores escritos"| D
  V --> G["GitHub Pages"]
  A["agente/<br>coleta, em pausa"] -.->|"pull request"| D
```

## A cadeia

```mermaid
flowchart LR
  N["Notícia"] --> L["Norma"] --> F["Fundamento"] --> M["Movimento"] --> E["Etapa do contrato"]
  F --> Q["Decisão, tarefa ou resposta"]
```

A newsletter é a primeira aba porque tudo sai dela. Um teste confere cada elo: regra sem norma, norma sem uso, regra que nenhuma tela cita ou etapa sem regra impedem a publicação.

## Princípios

1. **A regra fica fora do código.** Alíquota, faixa e texto da lei estão em `regras/`. O código só faz a conta.
2. **Todo número tem origem.** Cada regra aponta para um item de `regras/fundamentos.json`, que traz o grau e o link.
3. **Dois motores, uma regra.** A página usa TypeScript. O Python existe para conferir: se os dois discordam, algo está errado.
4. **Número escrito também é conta.** O passo a passo da tela é refeito nos testes. Cada valor em reais ou em porcentagem citado nos textos das áreas, das decisões e das respostas precisa sair do motor, da regra ou do exemplo.
5. **Quem lê vem primeiro.** As telas se dividem por quem consulta. Seguradora, resseguradora e corretora são uma escolha dentro delas.

## As sete visões

| Visão | Para quem | Abas |
|---|---|---|
| `newsletter` | Todos | Edição atual, leis e normas, calendário |
| `geral` | Todos | A reforma em 7 passos, quem toma crédito, ISS por município, perguntas |
| `executivo` | Quem decide | Impacto, decisões e riscos, resumo para a reunião |
| `colaborador` | Quem executa | Seguradora, resseguradora e corretora, com uma tela para cada uma das 19 áreas |
| `autonomo` | Quem vende ou presta serviço por conta própria | O seu caso, quanto sobra, pessoa física ou empresa, nota, falar com o cliente |
| `contratos` | Quem quer ver a conta | Seguro, resseguro, corretagem, reduz ou credita, calcular um mês |
| `dere` | Quem apura e declara | O mês, o ano, as contas |

## Onde fica cada coisa

| Regras | O que tem |
|---|---|
| `regras/aliquotas.json` | Os números de IBS, CBS e dos tributos de hoje, com fonte |
| `regras/autonomo.json` | INSS, IR, salário mínimo e lucro presumido, para comparar pessoa física e empresa |
| `regras/normas.json` | As leis, julgados e orientações que sustentam a plataforma |
| `regras/fundamentos.json` | Cada regra ou leitura, com grau, explicação, link e as normas de que depende |
| `regras/graus.json` | O que cada grau quer dizer e o selo dele |
| `regras/movimentos.json` | O que cada movimento de dinheiro faz na base de hoje e na nova |
| `regras/creditos.json` | O que deduz, o que credita e o que não faz nada |
| `regras/quem_credita.json` | Os 13 perfis de quem toma ou não toma crédito, com a regra de cada resposta |
| `regras/contas.json` | Os códigos do elenco da SUSEP usados nos lançamentos |
| `regras/dere.json` | Os eventos da DeRE, as duas bases, os códigos de tributação e o plano de contas da seguradora de exemplo |
| `regras/guias.json` | Ajuda de cada campo |
| `regras/linha_do_tempo.json` | O calendário até 2033 |
| `regras/termos.json` | O que cada palavra do setor quer dizer. A tela marca a palavra sozinha |
| `regras/verticais/` | A regra completa de cada frente e os pontos em aberto dela |

| Textos e exemplos | O que tem |
|---|---|
| `dados/noticias.json` | As publicações da edição e as próximas datas |
| `dados/historia.json` | A reforma em sete passos |
| `dados/executivo.json` | Decisões, riscos e perguntas à equipe |
| `dados/colaborador.json` | As 19 áreas: rotina de hoje e nova, tarefas com prazo, caso resolvido e dúvidas |
| `dados/autonomo.json` | Os perfis de quem trabalha por conta própria, os campos da nota e as mensagens prontas |
| `dados/perguntas.json` | As perguntas que servem a todos |
| `dados/vidas.json` | Os 19 contratos de exemplo, etapa por etapa |
| `dados/companhia.json` | As contas de um ano da GCS Seguradora, as premissas e os fatores de cliente |
| `dados/dere.json` | Como o ano dela se divide em doze meses, as aplicações financeiras e a parte do prêmio que já pagou PIS e Cofins |
| `dados/iss.json` | O ISS da corretagem por município, do cadastro nacional e, fora dele, da lei municipal lida |

| Código | O que tem |
|---|---|
| `motor/` e `painel/src/motor/` | As 22 contas, com os mesmos nomes nos dois lados. A lista está em `registro` |
| `painel/src/comum/` | O que as telas compartilham: endereços, cenário, passos, formatos, catálogos |
| `painel/src/componentes/` | Peças de tela: página, bloco, campos, selos, tabelas, gráficos |
| `painel/src/visoes/` | Uma pasta por visão, baixada na primeira visita |
| `painel/src/estilo/` | `base`, `casca` e `pecas` valem para todos. Cada visão tem um arquivo seu, e `impressao` cuida do papel |
| `painel/src/documentacao/` | O texto da metodologia, que o código escreve com as próprias contas |

## Como a seguradora é apurada

```mermaid
flowchart LR
  F["Fatos do mês<br>prêmio, sinistro, comissão"] --> D["Livro diário<br>pela competência"]
  D --> B["Balancete<br>saldo e movimento"]
  B --> V["Valor apurado<br>de cada conta"]
  C["Código de<br>tributação"] --> V
  V --> S["Base 3020<br>não toma crédito"]
  V --> Q["Base 3010<br>toma crédito"]
  S --> A["CBS e IBS<br>do mês"]
  Q --> A
  K["Crédito<br>das compras"] --> A
```

- **`motor/apuracao`** faz a conta de um mês com os totais digitados: PIS e Cofins pela competência, IBS e CBS pelo caixa.
- **`motor/dere`** chega ao mesmo tributo pelo caminho da declaração: escritura o mês, tira o balancete, lê o código de cada conta e soma nas duas bases. `dereDoAno` encadeia os doze meses e leva a base negativa de um para o outro.
- **`motor/companhia`** refaz o ano inteiro nas duas regras, com resultado, balanço e caixa.
- **A alíquota** está em `regras/aliquotas.json`. Em 2027 e 2028 ela se divide entre CBS e IBS, nos campos `cbs` e `ibs`, e nos campos `cbs_com_iss` e `ibs_com_iss` para o serviço que também paga ISS. De 2029 em diante a divisão ainda não saiu, e a tela mostra só a soma.

A calculadora do mês e a DeRE são dois caminhos para a mesma conta. Um teste confere, nos doze meses, que os dois chegam ao mesmo tributo.

## Endereços

Cada tela tem link próprio, no formato `#visao/aba`, como `#autonomo/nota`. Um contrato, uma área ou uma norma entra no fim, como `#contratos/seguro/automovel` ou `#newsletter/normas/lc-214`. A lista está em `painel/src/comum/rotas.ts`.

- **Cenário no link.** O que a pessoa muda na tela vai para o endereço, como `?pj=40&ano=2030`. Quem recebe o link vê a mesma conta. Só entram as chaves conhecidas, dentro dos limites de cada campo.
- **Endereço antigo.** Os da versão anterior, já divulgados, levam à tela que ficou no lugar. O mapa é `ANTIGOS`, no mesmo arquivo.
- **Endereço errado.** Abre a primeira aba, nunca uma tela vazia.
- **Tela que quebra.** `Protecao` mostra um aviso com o botão *Abrir de novo*, e o resto da página continua de pé. Serve também a quem deixou a página aberta durante uma publicação.

## Como mudar uma regra

1. Leia a norma na fonte oficial.
2. Mude o número em `regras/aliquotas.json` ou o texto em `regras/fundamentos.json`, com o link. Norma nova entra antes em `regras/normas.json`.
3. Se a fórmula mudou, altere os dois motores.
4. Refaça a conta à mão em `testes/casos.json` e escreva a aritmética no campo `conta`.
5. Rode `npm --prefix painel run metodologia` para atualizar a metodologia.
6. Rode `python ferramentas/conferir_tudo.py --tela`. Se um texto citava o número antigo, a conferência aponta qual.

## Como atualizar a DeRE e a divisão entre CBS e IBS

1. **Ato novo com a divisão da alíquota.** Mude `cronograma` em `regras/aliquotas.json` e troque a fonte. Se o ato alcançar 2028, retire o selo dourado da regra `divisao-de-2028`.
2. **Versão nova do manual ou do Anexo I.** Confira em `regras/dere.json` os eventos, os prazos, as bases e o código de cada conta, e mude a versão em `regras/normas.json`.
3. **Mês novo no exemplo.** O ritmo do ano fica em `dados/dere.json`. Os pesos são hipótese e levam o selo dourado. O total do ano vem sempre de `dados/companhia.json`.
4. Siga os passos 3 a 6 de *Como mudar uma regra*.

## Como mudar um texto

1. Ache o texto em `dados/` ou `regras/`. O que é fixo da tela fica no componente dela.
2. Aponte a regra que sustenta a frase, em `regras`.
3. Se o texto cita um valor em reais, escreva a conta dele em `CONTAS_DA_PROSA`, em `testes/test_textos.py`.
4. Escreva `R$ 100` com espaço comum. A compilação põe o espaço que não quebra a linha, em `painel/vite.config.ts`.
5. Rode a conferência. Ela barra travessão, ponto e vírgula, valor sem origem e link para tela que não existe.

## Como atualizar o ISS dos municípios

1. Baixe o arquivo novo de [alíquotas da NFS-e](https://www.gov.br/nfse/pt-br/biblioteca/aliquotas) e a [tabela de municípios da Receita](https://www.gov.br/receitafederal/dados/municipios.csv).
2. Rode `python ferramentas/atualizar_iss.py aliquotas.zip municipios.csv --data AAAA-MM-DD`, com a data do arquivo.
3. Ajuste a data em `regras/normas.json`, na norma `nfse-aliquotas`.
4. Para um município fora do cadastro, leia a lei dele e acrescente um item em `leis`, com o link e o dia da leitura. A conferência recusa lei para quem já está no cadastro.

## Como criar uma tela

1. Acrescente a aba em `painel/src/comum/rotas.ts`.
2. Crie o componente na pasta da visão e ligue no `index.tsx` dela.
3. Comece com `Pagina`, que leva o título com a resposta e uma frase de guia. Divida com `Bloco` e feche com `Seguir`, que diz para onde ir depois.
4. Ponha `Regras` ou `BaseLegal` ao lado do que a tela afirma.
5. Valor que a pessoa muda passa por `useCenario`, para caber no link. Use um só por tela.
6. Estilo novo vai no arquivo da visão e só pode alcançar classe que outra visão não usa. O que serve a mais de uma fica em `pecas.css`. Um teste confere.
7. Rode a conferência com `--tela`. A tela nova entra sozinha no percurso.

## Conferência

| Comando | O que pega |
|---|---|
| `pytest -q testes` | Regra incoerente ou sem uso, fonte sem link, conta errada, lançamento que não fecha, prazo ou valor escrito que não bate, estilo do texto |
| `npm --prefix painel test` | Conta errada no navegador, passo a passo que não bate, endereço quebrado, estilo que vaza de uma visão para outra, metodologia desatualizada |
| `python ferramentas/conferir_paridade.py` | Diferença entre os dois motores, inclusive no que cada um recusa |
| `python ferramentas/conferir_tela.py` | Percorre todos os endereços no computador e no celular, mexe nos campos e procura erro, estouro de largura, pedido externo, folha impressa cortada e falha de acessibilidade. Repete cada tipo de tela nas larguras de tablet e notebook pequeno, e usa a busca e o botão de voltar |
| `python ferramentas/conferir_tudo.py --tela` | Tudo acima, com um quadro no fim |

Para conferir só uma visão enquanto trabalha nela, use `python ferramentas/conferir_tela.py --visao contratos`.

O GitHub roda a mesma sequência a cada pull request e só publica se tudo passar.

## Imagens

As fotos do README e o cartão que aparece quando o link é compartilhado saem de `python ferramentas/fotografar.py`, que fotografa a página pronta. Rode quando a capa ou a primeira tela de um dos três públicos mudar. O texto do cartão está em `ferramentas/cartao.html`.

## Exemplos

Os contratos ficam em `dados/vidas.json`. Cada etapa tem data, ano, título, texto e movimentos, e o motor calcula o resto. Para criar um produto:

1. Acrescente o contrato na frente certa, com começo, meio e fim.
2. Use só movimentos que existem em `regras/movimentos.json`. Movimento novo pede regra, norma e mudança nos dois motores.
3. Se a etapa paga ou devolve comissão, escreva o campo `corretor`.
4. Rode a conferência com `--tela`. O produto entra sozinho na lista de Contratos e na de Corretagem.
