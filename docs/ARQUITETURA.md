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
  A["agente/<br>coleta diária"] -->|"pull request"| D
```

## Princípios

1. **A regra fica fora do código.** Alíquota, faixa e texto estão em `regras/`. O código só faz a conta.
2. **Todo número tem origem.** Cada regra aponta para um item de `regras/fundamentos.json`, que traz o grau e o link.
3. **Dois motores, uma regra.** A página usa TypeScript. O Python existe para conferir: se os dois discordam, algo está errado.
4. **O que a tela explica, o teste refaz.** O passo a passo não é texto solto. Ele sai de uma função e é recalculado nos testes.

## Onde fica cada coisa

| Pasta | O que tem |
|---|---|
| `regras/aliquotas.json` | Todos os números da lei, com fonte |
| `regras/fundamentos.json` | Cada regra ou leitura, com grau, explicação e link |
| `regras/creditos.json` | O que deduz, o que credita e o que não faz nada |
| `regras/impactos.json` | O que muda na prática, por frente |
| `regras/guias.json` e `origens.json` | Ajuda de cada campo e origem de cada tela |
| `regras/linha_do_tempo.json` e `glossario.json` | Conteúdo da entrada |
| `dados/ramos.json`, `produtos.json`, `exemplos.json` | Índices, apólices, contratos, planos e títulos inventados |
| `dados/gcs/` | Demonstrações e lançamentos das empresas fictícias |
| `motor/` e `painel/src/motor/` | As 17 contas, com os mesmos nomes nos dois lados |
| `painel/src/comum/` | O que as telas compartilham: passos, formatos, endereços, catálogos |
| `painel/src/componentes/` | Peças de tela: campos, selos, tabelas, gráficos |
| `painel/src/visoes/` | Uma pasta ou arquivo por visão, baixado na primeira visita |

## Endereços

Cada tela tem link próprio, no formato `#visao/aba`, como `#corretor/nota`. A lista está em `painel/src/comum/rotas.ts`. Endereço desconhecido abre a primeira aba, nunca uma tela vazia.

## Como mudar uma regra

1. Leia a norma na fonte oficial.
2. Mude o número em `regras/aliquotas.json` ou o texto em `regras/fundamentos.json`, com o link.
3. Se a fórmula mudou, altere os dois motores.
4. Refaça a conta à mão em `testes/casos.json` e escreva a aritmética no campo `conta`.
5. Rode `npm --prefix painel run metodologia` para atualizar a metodologia.
6. Rode `python ferramentas/conferir_tudo.py --tela`.

## Como criar uma tela

1. Acrescente a aba em `painel/src/comum/rotas.ts`.
2. Crie o componente na pasta da visão e ligue em `conteudo`.
3. Abra com o componente `Origem`, que diz o que vem de fora e o que é nosso.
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

As empresas GCS nascem de `dados/gcs/premissas.json`. Para mudar um número, altere a premissa e rode:

```bash
python ferramentas/gerar_exemplos.py
```

O gerador refaz ramos, DRE, balanço e lançamentos, e para se algo não fechar.
