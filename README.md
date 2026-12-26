# GCalculadora Reforma Tributária

O que muda no seguro com **IBS e CBS**, com a conta aberta e a fonte de cada número.

**[Abrir a plataforma](https://gcsaviolli.github.io/GCalculadora-Reforma-Tributaria/)** · [Metodologia](docs/METODOLOGIA.md) · [Fontes e pontos em aberto](docs/FONTES.md) · [Apontar um erro](https://github.com/Gcsaviolli/GCalculadora-Reforma-Tributaria/issues/new?template=apontamento.yml)

[![Conferir e publicar](https://github.com/Gcsaviolli/GCalculadora-Reforma-Tributaria/actions/workflows/conferir-e-publicar.yml/badge.svg)](https://github.com/Gcsaviolli/GCalculadora-Reforma-Tributaria/actions/workflows/conferir-e-publicar.yml)

<a href="https://gcsaviolli.github.io/GCalculadora-Reforma-Tributaria/">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/imagens/contrato-escuro.png">
    <img alt="Seguro de automóvel do início ao fim: tributo de hoje e da regra nova em cada etapa" src="docs/imagens/contrato-claro.png">
  </picture>
</a>

Em 1º de março de 2027, IOF, PIS e Cofins saem do seguro. Entram IBS e CBS, cobrados sobre a margem da companhia e não sobre o prêmio. Esta plataforma acompanha contratos de seguro, resseguro e corretagem do início ao fim e mostra a norma por trás de cada número.

> [!IMPORTANT]
> Exemplo inventado, regra real. Pessoas, contratos e valores são **inventados**. A GCS Seguradora inteira parte de demonstrações publicadas, com cada conta alterada por um fator. Regras, alíquotas e datas vêm das fontes citadas. Não é parecer jurídico nem contábil.

## O que tem

Tudo começa na newsletter, que pergunta onde você trabalha e mostra o que muda, o que preparar e por onde começar. A publicação cita a norma, a norma sustenta a regra, e a regra aparece em um contrato de exemplo.

| Visão | O que responde |
|---|---|
| **Newsletter** | O que saiu, a reforma em sete passos, as 36 normas que sustentam a plataforma e o calendário até 2033. |
| **Visão geral** | O caminho do dinheiro em um contrato, quem toma crédito entre 13 perfis de pessoa física e empresa, e o ISS da corretagem em cada município. |
| **Seguradora** | 12 seguros, da contratação ao encerramento, com o tributo de hoje e o novo em cada etapa. O que reduz a base e o que gera crédito. E uma seguradora inteira, com clientes PF e PJ, o crédito que ela toma e o que concede, resultado e balanço. |
| **Resseguradora** | 7 contratos, com alíquota zero para local, admitida e eventual, e o crédito que continua. |
| **Corretora** | A comissão dos mesmos contratos, em cada regime, e a nota preenchida. |

Em cada contrato dá para mudar o prêmio, a comissão ou a indenização, ver parcela por parcela por que o tributo muda e percorrer uma etapa por vez. Também dá para calcular um mês inteiro. Toque em um selo, em uma palavra pontilhada ou no sinal ? de um campo para ver o que quer dizer.

## Como ler os selos

Todo número diz de onde veio.

- **Contorno: vem de fora.** Lei, julgado, orientação, proposta, dado oficial, código da Receita, entidade do setor ou imprensa.
- **Dourado: é nosso.** Interpretação, estimativa, projeção ou exemplo.

Se a lei não responde, a página diz que não responde.

## Por que dá para confiar na conta

- **28 casos refeitos à mão.** A aritmética está escrita em [`testes/casos.json`](testes/casos.json), para conferir na calculadora.
- **Dois motores.** A mesma regra está em Python e em TypeScript, e mais de 6 mil casos são comparados campo a campo.
- **Passo a passo conferido.** Os passos mostrados na tela são refeitos só com os números escritos neles.
- **Nada solto.** A conferência percorre a cadeia de norma, regra, movimento e etapa. Se faltar um elo, a mudança não entra.
- **Partidas dobradas.** Todo lançamento de toda etapa fecha.
- **30 telas abertas a cada mudança, com todos os produtos**, no computador e no celular, com regras de acessibilidade WCAG 2.1 AA.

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
regras/        alíquotas, normas, fundamentos e créditos, em JSON
dados/         contratos de exemplo, história e notícias
motor/         as contas em Python
painel/        a página, em React, e as mesmas contas em TypeScript
testes/        casos feitos à mão e conferências de regra, motor e agente
ferramentas/   conferências
agente/        coleta da newsletter, em pausa desde 24/12/2026
docs/          metodologia, fontes, arquitetura, decisões e agente
```

| Documento | Para quê |
|---|---|
| [Metodologia](docs/METODOLOGIA.md) | Cada conta em passos, com números e fonte. Escrita pelo próprio código. |
| [Fontes e pontos em aberto](docs/FONTES.md) | O que foi lido, quando, e o que ainda não tem resposta. |
| [Arquitetura](docs/ARQUITETURA.md) | Como as peças se encaixam e como mudar uma regra. |
| [Decisões](docs/DECISOES.md) | O que foi escolhido e por quê. |
| [Agente da newsletter](docs/AGENTE.md) | Em pausa. Como a coleta funciona e como religar. |

## Autoria e uso

Projeto independente de Gabriel Saviolli, desenvolvido com o Claude, da Anthropic. Sem vínculo com órgão público, companhia ou entidade do setor.

A licença ainda não foi escolhida. Até lá, o código está aberto para leitura e avaliação, com direitos reservados.
