# Agente da newsletter

> [!IMPORTANT]
> **Em pausa desde 24/12/2026.** Nenhuma coleta roda, nem pela agenda nem à mão. O texto abaixo descreve o funcionamento com o agente ligado.
>
> Para religar: em *Actions*, *Agente diário da newsletter*, clique em *Enable workflow*. A coleta das 15h volta sozinha. Depois, retire os avisos de pausa deste arquivo, do `README.md`, da arquitetura, das decisões e do workflow, e ajuste *Como a newsletter é atualizada* na página.

Uma vez por dia, um programa lê as fontes oficiais, separa o que trata da reforma e propõe os itens da próxima edição. Uma pessoa revisa e aprova.

```mermaid
flowchart LR
  F["11 fontes permitidas"] --> C["Coleta"]
  C --> T["Triagem e classificação"]
  T --> V["Travas"]
  V --> PR["Pull request da próxima edição"]
  PR --> H["Revisão humana"]
  H --> N["Newsletter publicada"]
```

## Quando roda

Todos os dias, às 15h de Brasília. O GitHub pode atrasar. Também dá para disparar à mão em *Actions*, *Agente diário da newsletter*.

Se já existe uma edição em aberto, o agente acrescenta itens a ela e deixa o relatório do dia em um comentário. O texto que alguém já revisou não é trocado. Sem novidade, nada muda e nenhum pull request é aberto.

## De onde lê

A lista fechada está em [`dados/fontes.json`](../dados/fontes.json): SUSEP, Diário Oficial, CVM, Receita, Fazenda, Planalto, Comitê Gestor do IBS, CFC, código aberto da Receita e CNseg. Fonte fora da lista não entra.

O agente não lê os portais do STF e do STJ. Julgado novo entra pela revisão humana.

## O que conta como novidade

- Item com data nos últimos 30 dias, ainda não visto e que fale do tema.
- Na primeira leitura de uma fonte, o que não tem data é tratado como acervo: fica registrado e não vira notícia.
- Nos arquivos do Comitê Gestor, a data é a do envio ao portal, que pode ser posterior à assinatura do ato.
- Quando a fonte não mostra a data, a página diz *Visto em* e o dia da coleta. O agente nunca supõe a data de publicação.

## Como classifica

Com uma chave de modelo de linguagem, o agente resume e classifica cada item. Sem chave, a classificação segue palavras-chave e o rascunho sai mais simples. O provedor é escolhido em `LLM_PROVIDER`.

| Provedor | Modelo padrão | Segredo |
|---|---|---|
| Gemini | `gemini-3.5-flash-lite` | `GEMINI_API_KEY` |
| Anthropic | `claude-haiku-5-5` | `ANTHROPIC_API_KEY` |
| OpenAI | `gpt-6-luna` | `OPENAI_API_KEY` |

O Diário Oficial pede uma conta gratuita do INLabs, em `INLABS_EMAIL` e `INLABS_PASSWORD`. Os segredos ficam em *Settings*, *Secrets and variables*, *Actions*, e nunca no código.

As chamadas reais aos modelos ainda não foram testadas, porque nenhuma chave está cadastrada.

## Ensaiar

Em *Actions*, *Agente diário da newsletter*, *Run workflow*, marque *Ensaio*. A coleta roda na branch escolhida e o relatório aparece no resumo da execução. Nada é gravado, e nenhum pull request é aberto.

## Preparar o repositório

Em *Settings*, *Actions*, *General*, marque *Allow GitHub Actions to create and approve pull requests*. Sem isso, a coleta roda, mas o GitHub não deixa abrir o pull request da edição.

## Quando uma fonte não responde

Os portais gov.br barram algumas máquinas do GitHub, e aí todas as páginas deles caem juntas. Aconteceu em 2 das 6 primeiras coletas. Quando um portal não aceita a conexão, o agente segue com as outras fontes, avisa no relatório que a coleta saiu incompleta e repete tudo em outra máquina, até três no total. Se ainda faltar fonte na terceira, a execução termina com erro e diz o que conferir à mão.

Item não lido não se perde: a próxima coleta que alcançar a fonte traz o que saiu nos últimos 30 dias.

Outras falhas aparecem na tabela *Status das fontes coletadas*. O Planalto encerra a conexão do GitHub sem responder, e trocar de máquina não resolveu. Na revisão, confira à mão a fonte com aviso ou erro.

## Travas

1. **Conteúdo de site é dado, não instrução.** Texto coletado não comanda o agente.
2. **Só fonte oficial propõe mudança de regra.** A proposta precisa citar a própria página coletada, e o valor anterior precisa bater com o atual.
3. **Regra que derruba teste sai da edição** e fica no relatório.
4. **Notícia e regra vão em commits separados.**
5. **Nada entra sem aprovação humana.**

## Revisar uma edição

1. Abra o pull request *Newsletter: próxima edição*.
2. Leia a fonte de cada item.
3. Ajuste título, resumo, efeito e a tela ligada, no campo `aba`, como `corretor/nota` ou `seguradora/vida/automovel`. Em `normas`, ponha as normas de `regras/normas.json` que a notícia trata. Se a norma é nova, crie o item lá primeiro.
4. Apague o que não serve.
5. Rode a conferência na branch, em *Actions*, *Conferir e publicar*, *Run workflow*. O GitHub não a dispara sozinho em pull request aberto pelo próprio Actions.
6. Aprove.
