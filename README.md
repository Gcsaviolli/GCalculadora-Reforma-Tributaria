# GCalculadora Reforma Tributária

O que muda no seguro com **IBS e CBS**, para quem decide, para quem executa e para quem vende. Com a conta aberta e a fonte de cada número.

**[Abrir a plataforma](https://gcsaviolli.github.io/GCalculadora-Reforma-Tributaria/)** · [Metodologia](docs/METODOLOGIA.md) · [Fontes e pontos em aberto](docs/FONTES.md) · [Apontar um erro](https://github.com/Gcsaviolli/GCalculadora-Reforma-Tributaria/issues/new?template=apontamento.yml)

[![Conferir e publicar](https://github.com/Gcsaviolli/GCalculadora-Reforma-Tributaria/actions/workflows/conferir-e-publicar.yml/badge.svg)](https://github.com/Gcsaviolli/GCalculadora-Reforma-Tributaria/actions/workflows/conferir-e-publicar.yml)

<a href="https://gcsaviolli.github.io/GCalculadora-Reforma-Tributaria/">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/imagens/capa-escuro.png">
    <img alt="Capa da plataforma, com uma entrada para o executivo, uma para o colaborador e uma para o autônomo" src="docs/imagens/capa-claro.png">
  </picture>
</a>

Em 1º de março de 2027, IOF, PIS e Cofins saem do seguro. Entram IBS e CBS, e a apuração da companhia troca a competência pelo caixa, declarada na DeRE. Esta plataforma mostra o que isso muda no resultado, na rotina e na comissão, com contratos acompanhados do início ao fim e a norma por trás de cada número.

> [!IMPORTANT]
> Exemplo inventado, regra real. Pessoas, contratos e valores são **inventados**. A GCS Seguradora inteira parte de demonstrações publicadas, com cada conta alterada por um fator. Regras, alíquotas e datas vêm das fontes citadas. Não é parecer jurídico nem contábil.

## Por onde começar

| Você é | A sua pergunta | O que leva daqui |
|---|---|---|
| **[Executivo](https://gcsaviolli.github.io/GCalculadora-Reforma-Tributaria/#executivo)** | Quanto muda no resultado, no preço e no caixa? | O impacto com as suas hipóteses, as decisões com prazo e uma folha pronta para a reunião. |
| **[Colaborador](https://gcsaviolli.github.io/GCalculadora-Reforma-Tributaria/#colaborador)** | O que muda na minha rotina, e o que fazer até março? | Uma tela para cada uma das 19 áreas, com a rotina de hoje e a nova, as tarefas com prazo e um caso resolvido. |
| **[Autônomo](https://gcsaviolli.github.io/GCalculadora-Reforma-Tributaria/#autonomo)** | Quanto sobra da comissão, e vale abrir empresa? | A conta do mês com IR e INSS, pessoa física ao lado do Simples, a nota preenchida e a mensagem para o cliente. |

| Executivo | Colaborador | Autônomo |
|:---:|:---:|:---:|
| <img alt="Tela de impacto da seguradora: tributo, lucro, preço e caixa, hoje e na regra nova" src="docs/imagens/executivo.png" width="250"> | <img alt="Tela da área de Sinistros: o que muda na rotina e as tarefas até março" src="docs/imagens/colaborador.png" width="250"> | <img alt="Tela do autônomo: quanto sobra da comissão do mês depois de tributos, INSS e contador" src="docs/imagens/autonomo.png" width="250"> |

Em volta deles:

- **[Newsletter](https://gcsaviolli.github.io/GCalculadora-Reforma-Tributaria/#newsletter)** é a porta de entrada. Traz o que saiu, com a fonte e o efeito de cada publicação, as 59 normas que sustentam a plataforma e o calendário até 2033.
- **[Visão geral](https://gcsaviolli.github.io/GCalculadora-Reforma-Tributaria/#geral)** conta a reforma em sete passos, responde quem toma crédito em 13 perfis de pessoa física e empresa e mostra o ISS da corretagem em cada município.
- **[Contratos](https://gcsaviolli.github.io/GCalculadora-Reforma-Tributaria/#contratos)** acompanha 12 seguros, 7 contratos de resseguro e a comissão de cada venda, da contratação ao encerramento. Diz o que reduz a base e o que gera crédito, e calcula um mês inteiro.
- **[DeRE](https://gcsaviolli.github.io/GCalculadora-Reforma-Tributaria/#dere)** monta a declaração da seguradora mês a mês, a partir do balancete. Cada conta tem o seu código de tributação, os clientes que tomam crédito ficam em uma base e os demais em outra, e o PIS e a Cofins do mesmo mês aparecem ao lado.

<img alt="Tela da DeRE de março de 2027, com as duas bases, o crédito das compras e o valor a pagar" src="docs/imagens/dere.png">

Quase tudo se mexe. Mude o prêmio, o cliente, o regime ou a cidade, e a conta responde na hora. O cenário vai no link: quem recebe vê os mesmos números. Toque em um selo, em uma palavra pontilhada ou no sinal ? de um campo para ver o que quer dizer.

## Como ler os selos

Todo número diz de onde veio.

- **Contorno: vem de fora.** Lei, julgado, orientação, proposta, dado oficial, código da Receita, entidade do setor ou imprensa.
- **Dourado: é nosso.** Interpretação, estimativa, projeção ou exemplo.

Se a lei não responde, a página diz que não responde.

## Por que dá para confiar na conta

- **52 casos refeitos à mão.** A aritmética está escrita em [`testes/casos.json`](testes/casos.json), para conferir na calculadora.
- **Dois motores.** A mesma regra está em Python e em TypeScript, e mais de 9 mil casos são comparados campo a campo.
- **Número escrito também é conta.** O passo a passo da tela e cada valor citado nos textos das áreas são refeitos pelo motor.
- **Nada solto.** São 144 regras, cada uma com a sua fonte. A conferência percorre a cadeia de norma, regra, movimento e etapa. Se faltar um elo, a mudança não entra.
- **Partidas dobradas.** Todo lançamento de toda etapa fecha, e o balancete de cada mês da DeRE também.
- **Dois caminhos para a DeRE.** Um parte do balancete e dos códigos de cada conta. O outro parte do dinheiro que entrou e saiu. Os doze meses dão o mesmo tributo nos dois.
- **Todas as telas, a cada mudança.** Um robô percorre 190 endereços no computador e no celular, mexe nos campos, imprime a folha e confere a acessibilidade pelas regras WCAG 2.2 A e AA.

Nada disso prova que a leitura da lei está certa. Para isso existem as [fontes](docs/FONTES.md), os pontos em aberto e o seu apontamento.

## Avaliar e contribuir

Achou um erro ou lê a norma de outro jeito? No rodapé de qualquer tela há o link **Apontar um erro**, que já leva o endereço dela. O apontamento fica público e recebe resposta com a fonte. O guia está em [`CONTRIBUTING.md`](CONTRIBUTING.md).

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
regras/        alíquotas, normas, fundamentos e créditos, em JSON
dados/         notícias, textos de cada público e contratos de exemplo
motor/         as contas em Python
painel/        a página, em React, e as mesmas contas em TypeScript
testes/        casos feitos à mão e conferências de regra, motor, texto e agente
ferramentas/   conferências, atualização do ISS e imagens
agente/        coleta da newsletter, em pausa desde 24/12/2026
docs/          metodologia, fontes, arquitetura, decisões e agente
```

| Documento | Para quê |
|---|---|
| [Metodologia](docs/METODOLOGIA.md) | Cada conta em passos, com números e fonte. Escrita pelo próprio código. |
| [Fontes e pontos em aberto](docs/FONTES.md) | O que foi lido, quando, e o que ainda não tem resposta. |
| [Arquitetura](docs/ARQUITETURA.md) | Como as peças se encaixam e como mudar uma regra, um texto ou uma tela. |
| [Decisões](docs/DECISOES.md) | O que foi escolhido e por quê. |
| [Agente da newsletter](docs/AGENTE.md) | Em pausa. Como a coleta funciona e como religar. |

## Autoria e uso

Projeto independente de Gabriel Saviolli, desenvolvido com o Claude, da Anthropic. Sem vínculo com órgão público, companhia ou entidade do setor.

A licença ainda não foi escolhida. Até lá, o código está aberto para leitura e avaliação, com direitos reservados.
