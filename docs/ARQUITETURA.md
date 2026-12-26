# Arquitetura

A plataforma é uma página estática. Não há servidor, cadastro nem coleta de dados: a conta roda no navegador de quem consulta.

```mermaid
flowchart LR
  R["regras/*.json<br>lei e leitura"] --> P["motor/<br>Python"]
  R --> T["painel/src/motor/<br>TypeScript"]
  D["dados/*.json<br>exemplos e notícias"] --> T
  T --> V["painel/src/visoes/<br>telas"]
  P <-->|"paridade campo a campo"| T
  C["testes/casos.json<br>contas à mão"] --> P
  C --> T
  V --> G["GitHub Pages"]
  A["agente/<br>coleta, em pausa"] -.->|"pull request"| D
```

## A cadeia

```mermaid
flowchart LR
  N["Notícia"] --> L["Norma"] --> F["Fundamento"] --> M["Movimento"] --> E["Etapa do contrato"] --> Q["Lado do corretor"]
```

A newsletter é a primeira aba porque tudo sai dela. Um teste confere cada elo: regra sem norma, norma sem uso, ou etapa sem regra impedem a publicação.

## Princípios

1. **A regra fica fora do código.** Alíquota, faixa e texto estão em `regras/`. O código só faz a conta.
2. **Todo número tem origem.** Cada regra aponta para um item de `regras/fundamentos.json`, que traz o grau e o link.
3. **Dois motores, uma regra.** A página usa TypeScript. O Python existe para conferir: se os dois discordam, algo está errado.
4. **O que a tela explica, o teste refaz.** O passo a passo não é texto solto. Ele sai de uma função e é recalculado nos testes.

## Onde fica cada coisa

| Pasta | O que tem |
|---|---|
| `regras/aliquotas.json` | Todos os números da lei, com fonte |
| `regras/normas.json` | As leis, julgados e orientações que sustentam a plataforma |
| `regras/fundamentos.json` | Cada regra ou leitura, com grau, explicação, link e as normas de que depende |
| `regras/movimentos.json` | O que cada movimento de dinheiro faz na base de hoje e na nova |
| `regras/creditos.json` | O que deduz, o que credita e o que não faz nada |
| `regras/quem_credita.json` | Os 13 perfis de quem toma ou não toma crédito, com a regra de cada resposta |
| `regras/guias.json` | Ajuda de cada campo |
| `regras/linha_do_tempo.json` | O calendário até 2033 |
| `regras/termos.json` | O que cada palavra do setor quer dizer. A tela marca a palavra sozinha |
| `dados/noticias.json` e `historia.json` | As publicações e a reforma em sete passos, com as áreas a que cada um interessa |
| `dados/publicos.json` | O que muda, o que preparar e as perguntas de cada área |
| `dados/iss.json` | O ISS da corretagem por município, do cadastro nacional e, fora dele, da lei municipal lida |
| `dados/vidas.json` | Os 19 contratos de exemplo, etapa por etapa |
| `dados/companhia.json` | As contas de um ano da GCS Seguradora, as premissas e os fatores de cliente |
| `motor/` e `painel/src/motor/` | As 12 contas, com os mesmos nomes nos dois lados |
| `painel/src/comum/` | O que as telas compartilham: passos, formatos, endereços, catálogos |
| `painel/src/componentes/` | Peças de tela: campos, selos, tabelas, gráficos |
| `painel/src/visoes/` | Uma pasta ou arquivo por visão, baixado na primeira visita |

## Endereços

Cada tela tem link próprio, no formato `#visao/aba`, como `#corretor/nota`. Um produto ou uma norma entra no fim, como `#seguradora/vida/automovel` ou `#newsletter/normas/lc-214`. A lista está em `painel/src/comum/rotas.ts`. Endereço desconhecido abre a primeira aba, nunca uma tela vazia.

## Como mudar uma regra

1. Leia a norma na fonte oficial.
2. Mude o número em `regras/aliquotas.json` ou o texto em `regras/fundamentos.json`, com o link. Norma nova entra antes em `regras/normas.json`.
3. Se a fórmula mudou, altere os dois motores.
4. Refaça a conta à mão em `testes/casos.json` e escreva a aritmética no campo `conta`.
5. Rode `npm --prefix painel run metodologia` para atualizar a metodologia.
6. Rode `python ferramentas/conferir_tudo.py --tela`.

## Como atualizar o ISS dos municípios

1. Baixe o arquivo novo de [alíquotas da NFS-e](https://www.gov.br/nfse/pt-br/biblioteca/aliquotas) e a [tabela de municípios da Receita](https://www.gov.br/receitafederal/dados/municipios.csv).
2. Rode `python ferramentas/atualizar_iss.py aliquotas.zip municipios.csv --data AAAA-MM-DD`, com a data do arquivo.
3. Ajuste a data em `regras/normas.json`, na norma `nfse-aliquotas`.
4. Para um município fora do cadastro, leia a lei dele e acrescente um item em `leis`, com o link e o dia da leitura. A conferência recusa lei para quem já está no cadastro.

## Como criar uma tela

1. Acrescente a aba em `painel/src/comum/rotas.ts`.
2. Crie o componente na pasta da visão e ligue em `conteudo`.
3. Feche com o componente `DeOndeVem`, que lista as regras usadas e o selo de cada uma.
4. Rode a conferência com `--tela`. A tela nova entra sozinha na lista.

## Conferência

| Comando | O que pega |
|---|---|
| `pytest -q testes` | Regra incoerente, fonte sem link, conta errada, lançamento que não fecha, estilo do texto |
| `npm --prefix painel test` | Conta errada no navegador, passo a passo que não bate, metodologia desatualizada |
| `python ferramentas/conferir_paridade.py` | Diferença entre os dois motores |
| `python ferramentas/conferir_tela.py` | Erro de tela, estouro no celular, pedido externo, falha de acessibilidade |
| `python ferramentas/conferir_tudo.py --tela` | Tudo acima, com um quadro no fim |

O GitHub roda a mesma sequência a cada pull request e só publica se tudo passar.

## Exemplos

Os contratos ficam em `dados/vidas.json`. Cada etapa tem data, ano, título, texto e movimentos, e o motor calcula o resto. Para criar um produto:

1. Acrescente o contrato na frente certa, com começo, meio e fim.
2. Use só movimentos que existem em `regras/movimentos.json`. Movimento novo pede regra, norma e mudança nos dois motores.
3. Se a etapa paga ou devolve comissão, escreva o campo `corretor`.
4. Rode a conferência com `--tela`. O produto entra sozinho na lista da frente e na do corretor.
