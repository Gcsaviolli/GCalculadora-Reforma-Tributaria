# Agente da newsletter

Uma vez por dia útil, um programa lê as fontes oficiais, separa o que trata da reforma e propõe os itens da próxima edição. Uma pessoa revisa e aprova.

```mermaid
flowchart LR
  F["12 fontes permitidas"] --> C["Coleta"]
  C --> T["Triagem e classificação"]
  T --> V["Travas"]
  V --> PR["Pull request da próxima edição"]
  PR --> H["Revisão humana"]
  H --> N["Newsletter publicada"]
```

## Quando roda

De segunda a sexta, às 11h15 de Brasília, depois que o Diário Oficial libera o arquivo do dia. Também dá para disparar à mão em *Actions*, *Agente Diario da Newsletter*.

## De onde lê

A lista fechada está em [`dados/fontes.json`](../dados/fontes.json): SUSEP, Diário Oficial, CVM, Receita, Fazenda, Planalto, Comitê Gestor do IBS, CFC, código aberto da Receita, CNseg, STF e STJ. Fonte fora da lista não entra.

## Como classifica

Com uma chave de modelo de linguagem, o agente resume e classifica cada item. Sem chave, a classificação segue palavras-chave e o rascunho sai mais simples. O provedor é escolhido em `LLM_PROVIDER`.

| Provedor | Modelo padrão | Segredo |
|---|---|---|
| Gemini | `gemini-3.5-flash-lite` | `GEMINI_API_KEY` |
| Anthropic | `claude-haiku-5-5` | `ANTHROPIC_API_KEY` |
| OpenAI | `gpt-6-luna` | `OPENAI_API_KEY` |

O Diário Oficial pede uma conta gratuita do INLabs, em `INLABS_EMAIL` e `INLABS_PASSWORD`. Os segredos ficam em *Settings*, *Secrets and variables*, *Actions*, e nunca no código.

As chamadas reais aos modelos ainda não foram testadas, porque nenhuma chave está cadastrada.

## Travas

1. **Conteúdo de site é dado, não instrução.** Texto coletado não comanda o agente.
2. **Só fonte oficial propõe mudança de regra.** A proposta precisa citar a própria página coletada, e o valor anterior precisa bater com o atual.
3. **Regra que derruba teste sai da edição** e fica no relatório.
4. **Notícia e regra vão em commits separados.**
5. **Nada entra sem aprovação humana.**

## Revisar uma edição

1. Abra o pull request *Newsletter: próxima edição*.
2. Leia a fonte de cada item.
3. Ajuste título, resumo, efeito e a tela ligada, no campo `aba`, como `corretor/nota`.
4. Apague o que não serve.
5. Rode a conferência na branch, em *Actions*, *Conferir e publicar*, *Run workflow*. O GitHub não a dispara sozinho em pull request aberto pelo próprio Actions.
6. Aprove.
