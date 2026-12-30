# Como contribuir

O jeito mais útil de ajudar é apontar onde a página erra.

## Apontar um erro ou outra leitura

1. Na tela em questão, toque em **Apontar um erro**, no rodapé. O formulário já abre com o endereço dela.
2. Diga o que está errado e o que seria o certo.
3. Se puder, cole o link da norma, com artigo e parágrafo.

Não precisa saber programar. Basta uma conta gratuita no GitHub.

**Não envie dado de cliente, apólice real ou documento interno.** O apontamento é público. Use números inventados.

## O que acontece com o apontamento

| Resultado | O que muda |
|---|---|
| Erro confirmado na fonte | A regra é corrigida, com caso novo refeito à mão |
| Leitura diferente, sem norma que decida | A dúvida entra em [Fontes e pontos em aberto](docs/FONTES.md) |
| Não se confirma | O apontamento recebe a fonte e fica registrado |

## Propor uma mudança no código

1. Crie uma branch a partir da `main`.
2. Siga [Como mudar uma regra](docs/ARQUITETURA.md#como-mudar-uma-regra), [um texto](docs/ARQUITETURA.md#como-mudar-um-texto) ou [criar uma tela](docs/ARQUITETURA.md#como-criar-uma-tela).
3. Rode `python ferramentas/conferir_tudo.py --tela`.
4. Abra um pull request com a fonte e a saída da conferência.

Para o Git barrar a pasta `privado/` e arquivos com senha, ligue o gancho uma vez:

```bash
git config core.hooksPath ferramentas/ganchos
```

## Estilo do texto

- Português simples, frase curta e tom impessoal.
- Sem travessão e sem ponto e vírgula nos textos da página. Um teste confere.
- *Companhia* no texto corrido, e não *seguradoras*.
- Lei com número e artigo. Se não achou na fonte, escreva que não achou.
- Título com a resposta, e não com o nome do assunto.
- Valor em reais só com a conta dele escrita no teste. Um teste refaz cada um pelo motor.
