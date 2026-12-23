# GCalculadora Reforma Tributária

O que muda no seguro com **IBS e CBS**, com a conta aberta e a fonte de cada número.

**[Abrir a plataforma](https://gcsaviolli.github.io/GCalculadora-Reforma-Tributaria/)** · [Metodologia](docs/METODOLOGIA.md) · [Fontes e pontos em aberto](docs/FONTES.md) · [Apontar um erro](https://github.com/Gcsaviolli/GCalculadora-Reforma-Tributaria/issues/new?template=apontamento.yml)

[![Conferir e publicar](https://github.com/Gcsaviolli/GCalculadora-Reforma-Tributaria/actions/workflows/conferir-e-publicar.yml/badge.svg)](https://github.com/Gcsaviolli/GCalculadora-Reforma-Tributaria/actions/workflows/conferir-e-publicar.yml)

<a href="https://gcsaviolli.github.io/GCalculadora-Reforma-Tributaria/">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/imagens/panorama-escuro.png">
    <img alt="Panorama da plataforma: o caminho de R$ 1.000 de prêmio antes e depois de março de 2027" src="docs/imagens/panorama-claro.png">
  </picture>
</a>

Em 1º de março de 2027, IOF, PIS e Cofins saem do seguro. Entram IBS e CBS, cobrados sobre a margem da companhia e não sobre o prêmio. Esta plataforma faz a conta para cada frente do mercado e mostra de onde vem cada regra.

> [!IMPORTANT]
> Versão beta, aberta à avaliação. Empresas, apólices e valores são **inventados**. Regras, alíquotas e datas vêm das fontes citadas. Não é parecer jurídico nem contábil.

## O que tem

| Visão | O que responde |
|---|---|
| **Comece aqui** | Para onde vai o dinheiro do prêmio, a conta passo a passo, a linha do tempo até 2033 e um glossário. |
| **Corretor** | Quanto sobra da comissão em cinco regimes. Como ficam a nota, os lançamentos, a DRE e o balanço. |
| **Seguradora** | O que deduz, o que gera crédito, 41 ramos comparados, apuração do mês, lançamentos, demonstrações e conferência de proposta. |
| **Resseguradora** | Alíquota zero para local, admitida e eventual, com o crédito que continua. |
| **Previdência** | VGBL, PGBL e risco, com o que fica fora da base. |
| **Capitalização** | Cotas, sorteio, carregamento e o crédito do cliente. |
| **Newsletter** | O que saiu sobre a reforma, com a fonte e o efeito nesta página. |

## Como ler os selos

Todo número diz de onde veio.

- **Contorno: vem de fora.** Lei, julgado, orientação, proposta, dado oficial, código da Receita, entidade do setor ou imprensa.
- **Dourado: é nosso.** Interpretação, estimativa, projeção ou exemplo.

Se a lei não responde, a página diz que não responde.

## Por que dá para confiar na conta

- **38 casos refeitos à mão.** A aritmética está escrita em [`testes/casos.json`](testes/casos.json), para conferir na calculadora.
- **Dois motores.** A mesma regra está em Python e em TypeScript, e mais de 12 mil casos são comparados campo a campo.
- **Passo a passo testado.** Os passos mostrados na tela são refeitos só com os números escritos neles.
- **Partidas dobradas.** Todo lançamento fecha, e a DRE e o balanço são a soma dos lançamentos.
- **74 telas abertas a cada mudança**, no computador e no celular, com regras de acessibilidade WCAG 2.1 AA.

Nada disso prova que a leitura da lei está certa. Para isso existem as [fontes](docs/FONTES.md), os pontos em aberto e o seu apontamento.

## Avaliar e contribuir

Achou um erro ou lê a norma de outro jeito? Em qualquer tela há um botão **Apontar algo nesta tela**. O apontamento fica público e recebe resposta com a fonte. O guia está em [`CONTRIBUTING.md`](CONTRIBUTING.md).

## Rodar no seu computador

Precisa de Python 3.11 ou mais novo e de Node 22.

```bash
pip install -e ".[dev]"
npm --prefix painel ci
npm --prefix painel run dev
```

Para conferir tudo antes de propor uma mudança:

```bash
python ferramentas/conferir_tudo.py
```

## Por dentro

```text
regras/        alíquotas, fundamentos, créditos, impactos e textos, em JSON
dados/         ramos, produtos, notícias e as empresas fictícias GCS
motor/         as contas em Python
painel/        a página, em React, e as mesmas contas em TypeScript
testes/        casos feitos à mão e testes de regra, motor e agente
ferramentas/   gerador dos exemplos e conferências
agente/        coleta diária da newsletter, sempre com revisão humana
docs/          metodologia, fontes, arquitetura, decisões e agente
```

| Documento | Para quê |
|---|---|
| [Metodologia](docs/METODOLOGIA.md) | Cada conta em passos, com números e fonte. Escrita pelo próprio código. |
| [Fontes e pontos em aberto](docs/FONTES.md) | O que foi lido, quando, e o que ainda não tem resposta. |
| [Arquitetura](docs/ARQUITETURA.md) | Como as peças se encaixam e como mudar uma regra. |
| [Decisões](docs/DECISOES.md) | O que foi escolhido e por quê. |
| [Agente da newsletter](docs/AGENTE.md) | Como as notícias chegam e quem aprova. |

## Autoria e uso

Projeto independente de Gabriel Saviolli, desenvolvido com o Claude, da Anthropic. Sem vínculo com órgão público, companhia ou entidade do setor.

A licença ainda não foi escolhida. Até lá, o código está aberto para leitura e avaliação, com direitos reservados.
