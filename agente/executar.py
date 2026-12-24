"""Orquestrador CLI do Agente Diario da Newsletter (python -m agente.executar)."""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
from datetime import datetime
from pathlib import Path
from typing import Any
from urllib.parse import urlsplit

import jsonschema

from agente.coletores.base import BRT, TransporteIPv4, criar_cliente_http
from agente.coletores.inlabs_dou import ColetorInlabsDOU
from agente.coletores.outros import (
    ColetorCGIBSCFC,
    ColetorCNsegPlaywright,
    ColetorGitHubRFB,
    ColetorPlanaltoDiff,
)
from agente.coletores.plone_api import ColetorPloneAPI
from agente.llm_adapter import classificar_item
from agente.modelos import ClassificacaoNoticia, FonteConfig, ItemColetado, PropostaPatchRegra, ResultadoColetaFonte
from agente.triagem import filtrar_novidades
from motor.regras import validar_aliquotas

RAIZ = Path(__file__).resolve().parent.parent

COLETORES = {
    "plone_api": ColetorPloneAPI(),
    "inlabs_dou": ColetorInlabsDOU(),
    "planalto_diff": ColetorPlanaltoDiff(),
    "cgibs_cfc": ColetorCGIBSCFC(),
    "github_rfb": ColetorGitHubRFB(),
    "cnseg_playwright": ColetorCNsegPlaywright(),
}


DOMINIOS_OFICIAIS = (".gov.br", ".jus.br", ".leg.br", ".cfc.org.br")


def fonte_oficial(url: str) -> bool:
    """Só https em domínio público brasileiro ou no CFC pode embasar mudança de regra."""
    partes = urlsplit(url)
    return partes.scheme == "https" and f".{partes.hostname or ''}".endswith(DOMINIOS_OFICIAIS)


def aplicar_patch_regra(patch: PropostaPatchRegra, raiz: Path = RAIZ) -> tuple[bool, str]:
    """Aplica a proposta em regras/*.json só se a fonte, o valor anterior e a regra inteira conferirem."""
    alvo = (raiz / patch.arquivo_alvo).resolve()
    pasta_regras = (raiz / "regras").resolve()
    campo = ".".join(patch.caminho_json)
    if not alvo.is_relative_to(pasta_regras) or not alvo.exists():
        return False, f"Arquivo alvo fora de regras/ ou inexistente: {patch.arquivo_alvo}"
    if not fonte_oficial(patch.url_fonte):
        return False, f"Fonte não oficial para mudança de regra: {patch.url_fonte}"

    dados = json.loads(alvo.read_text(encoding="utf-8"))
    atual = dados
    for chave in patch.caminho_json[:-1]:
        atual = atual.get(chave) if isinstance(atual, dict) else None
    ultima = patch.caminho_json[-1]
    if not isinstance(atual, dict) or ultima not in atual:
        return False, f"Caminho inexistente em {patch.arquivo_alvo}: {campo}"
    if atual[ultima] != patch.valor_anterior:
        return False, f"O valor atual de {campo} é {atual[ultima]!r}, e a proposta partiu de {patch.valor_anterior!r}"

    atual[ultima] = patch.valor_proposto
    try:
        if alvo.parent.name == "verticais":
            schema = json.loads((pasta_regras / "schema.json").read_text(encoding="utf-8"))
            jsonschema.validate(instance=dados, schema=schema)
        elif alvo.name == "aliquotas.json":
            validar_aliquotas(dados)
    except (jsonschema.ValidationError, ValueError, KeyError, TypeError, AttributeError) as exc:
        motivo = exc.message if isinstance(exc, jsonschema.ValidationError) else str(exc)
        return False, f"Regra incoerente depois da mudança em {campo}: {motivo}"

    alvo.write_text(json.dumps(dados, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return True, f"{patch.arquivo_alvo}, campo {campo}: de {patch.valor_anterior!r} para {patch.valor_proposto!r}"


def _celula(texto: str) -> str:
    """Texto externo em tabela Markdown: sem quebrar coluna, link ou menção."""
    limpo = re.sub(r"[\r\n]+", " ", texto)
    return re.sub(r"([\\|\[\]<>`])", r"\\\1", limpo).replace("@", "@\u200b")


def _grau_e_grupo(item: ItemColetado, clf: ClassificacaoNoticia) -> tuple[str, str]:
    """Etiqueta usada na página. O agente nunca promove notícia a lei por conta própria."""
    if item.tier == 2:
        return ("setor", "imprensa") if item.fonte_id.startswith("cnseg") else ("imprensa", "imprensa")
    if clf.selo == "dourado" and not item.checagem_manual:
        return "interpretacao", "imprensa"
    if item.fonte_id == "rfb_github_rtc":
        return "codigo", "dado"
    if item.fonte_id == "planalto_lc214" or (item.fonte_id == "dou_inlabs" and clf.ato_oficial_confirmado):
        return "norma", "lei"
    return "orientacao", "orientacao"


def gerar_relatorio_pr(
    resultados: list[ResultadoColetaFonte],
    novidades: list[tuple[ItemColetado, ClassificacaoNoticia]],
    patches_aplicados: list[str],
    alertas_algoritmicos: list[str],
    dry_run: bool,
    falhas_llm: list[str] | None = None,
    fontes_fora: list[str] | None = None,
) -> str:
    agora = datetime.now(BRT).strftime("%Y-%m-%d %H:%M BRT")
    linhas = [
        "# Newsletter, próxima edição (Relatório do Agente Diário)",
        "",
        f"- **Execução:** `{agora}` {'*(dry-run, sem escrita em disco)*' if dry_run else ''}",
        f"- **Fontes monitoradas:** `{len(resultados)}`",
        f"- **Novidades relevantes adicionadas:** `{len(novidades)}`",
        f"- **Patches normativos em `regras/*.json`:** `{len(patches_aplicados)}`",
        "",
    ]

    if fontes_fora:
        linhas.extend([
            "> [!WARNING]",
            f"> **Coleta incompleta.** Não aceitaram a conexão: {', '.join(f'*{_celula(f)}*' for f in fontes_fora)}. Pode haver novidade nelas que esta coleta não viu.",
            "",
        ])

    if patches_aplicados:
        linhas.extend([
            "> [!WARNING]",
            "> **REVISÃO NORMATIVA OBRIGATÓRIA:** este PR contém propostas automáticas de alteração em `regras/*.json` geradas a partir de atos oficiais Tier-1 em commit separado. Confira os fundamentos legais antes do merge.",
            "",
            "## Propostas em `regras/*.json`",
            *[f"- {_celula(p)}" for p in patches_aplicados],
            "",
        ])

    if alertas_algoritmicos:
        linhas.extend([
            "## Pede ação humana",
            *[f"- {_celula(a)}" for a in alertas_algoritmicos],
            "",
        ])

    if falhas_llm:
        linhas.extend([
            "## Classificação sem modelo de linguagem",
            "",
            f"{len(falhas_llm)} item(ns) saíram com o rascunho automático simples, porque a chamada falhou. Confira o resumo deles.",
            "",
            *[f"- {_celula(f)}" for f in falhas_llm],
            "",
        ])

    if novidades:
        linhas.append("## Novidades triadas")
        linhas.append("")
        linhas.append("| Data | Fonte | Verticais | Selo | Título |")
        linhas.append("|---|---|---|---|---|")
        for item, clf in novidades:
            verts = ", ".join(clf.verticais)
            selo = "Dourado (checagem)" if clf.selo == "dourado" else "Contorno"
            linhas.append(f"| {item.data} | {item.fonte_nome} | {verts} | {selo} | [{_celula(item.titulo)}]({item.url}) |")
        linhas.append("")

    linhas.append("## Status das fontes coletadas")
    linhas.append("")
    linhas.append("| Fonte | Tier | Status | Detalhe |")
    linhas.append("|---|---|---|---|")
    for r in resultados:
        linhas.append(f"| {r.fonte_nome} | Tier-{r.tier} | `{r.status}` | {_celula(r.mensagem)} |")
    linhas.append("")
    return "\n".join(linhas)


def executar_pipeline(raiz: Path = RAIZ, dry_run: bool = False, sem_llm: bool = False) -> dict[str, Any]:
    fontes_raw = json.loads((raiz / "dados/fontes.json").read_text(encoding="utf-8"))
    noticias_path = raiz / "dados/noticias.json"
    estado_path = raiz / "dados/estado_agente.json"

    noticias = json.loads(noticias_path.read_text(encoding="utf-8"))
    estado = json.loads(estado_path.read_text(encoding="utf-8"))

    fontes = [FonteConfig.model_validate(f) for f in fontes_raw.get("fontes", []) if f.get("habilitado", True)]

    resultados: list[ResultadoColetaFonte] = []
    todos_itens: list[ItemColetado] = []

    transporte = TransporteIPv4()
    with criar_cliente_http(transporte=transporte) as http:
        for fonte in fontes:
            coletor = COLETORES.get(fonte.tipo_coletor)
            if not coletor:
                resultados.append(
                    ResultadoColetaFonte(
                        fonte_id=fonte.id,
                        fonte_nome=fonte.nome,
                        tier=fonte.tier,
                        status="erro",
                        mensagem=f"Coletor desconhecido: {fonte.tipo_coletor}",
                    )
                )
                continue
            res = coletor.coletar(fonte, estado, client=http)
            resultados.append(res)
            todos_itens.extend(res.itens)
            if res.novo_hash:
                estado.setdefault("hashes_paginas", {})[fonte.id] = res.novo_hash
            if res.novas_releases_rfb:
                estado.setdefault("releases_rfb_vistas", {}).update(res.novas_releases_rfb)

    fontes_fora = [f.nome for f in fontes if urlsplit(f.url).hostname in transporte.sem_resposta]

    # Na primeira leitura de uma fonte, o que não tem data é acervo e não novidade: fica só registrado.
    lidas = set(estado.get("fontes_lidas", []))
    acervo = {i.url for i in todos_itens if not i.data_conhecida and i.fonte_id not in lidas}
    estado["urls_vistas"] = sorted({*estado.get("urls_vistas", []), *acervo})
    estado["fontes_lidas"] = sorted(lidas | {r.fonte_id for r in resultados if r.status == "ok"})

    candidatos = filtrar_novidades(todos_itens, estado, noticias)

    novidades_aprovadas: list[tuple[ItemColetado, ClassificacaoNoticia]] = []
    patches_aplicados: list[str] = []
    alertas_algoritmicos: list[str] = []
    falhas_llm: list[str] = []

    for item in candidatos:
        clf = classificar_item(item, sem_llm=sem_llm, falhas=falhas_llm)
        if not clf.relevante:
            continue
        novidades_aprovadas.append((item, clf))
        if clf.exige_mudanca_algoritmica and clf.nota_algoritmica:
            alertas_algoritmicos.append(f"[{item.fonte_nome}] {item.titulo}: {clf.nota_algoritmica}")
        if not dry_run:
            for patch in clf.patches_regras:
                ok, msg = aplicar_patch_regra(patch, raiz=raiz)
                if ok:
                    patches_aplicados.append(f"{msg}. Fundamento: {patch.fundamento_legal} ({patch.url_fonte})")
                else:
                    alertas_algoritmicos.append(f"Patch rejeitado ({item.titulo}): {msg}")

    if not dry_run and novidades_aprovadas:
        urls_vistas = set(estado.get("urls_vistas", []))
        graus = json.loads((raiz / "regras/graus.json").read_text(encoding="utf-8"))
        for item, clf in novidades_aprovadas:
            uid = hashlib.sha1(f"{item.fonte_id}:{item.url}".encode("utf-8")).hexdigest()[:12]
            grau, grupo = _grau_e_grupo(item, clf)
            noticias["itens"].insert(
                0,
                {
                    "id": f"auto-{item.data}-{uid}",
                    "data": item.data,
                    "data_texto": f"{item.data[8:10]}/{item.data[5:7]}" if item.data_conhecida else f"Visto em {item.data[8:10]}/{item.data[5:7]}",
                    "fonte_id": item.fonte_id,
                    "fonte_nome": item.fonte_nome,
                    "tier": item.tier,
                    "titulo": item.titulo,
                    "resumo": clf.resumo,
                    "url": item.url,
                    "fontes": [{"nome": item.fonte_nome, "url": item.url}],
                    "grau": grau,
                    "grupo": grupo,
                    "verticais": clf.verticais,
                    "situacao": clf.situacao,
                    "efeito_pagina": clf.efeito_pagina,
                    "aba": None,
                    # Quem revisa liga a notícia às normas de regras/normas.json.
                    "normas": [],
                    "selo": graus[grau]["selo"],
                    "checagem_manual": item.checagem_manual,
                },
            )
            urls_vistas.add(item.url)
        noticias["atualizado_em"] = datetime.now(BRT).strftime("%Y-%m-%d")
        estado["urls_vistas"] = sorted(urls_vistas)
        estado["ultima_execucao"] = datetime.now(BRT).isoformat(timespec="seconds")
        noticias_path.write_text(json.dumps(noticias, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        estado_path.write_text(json.dumps(estado, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    elif not dry_run:
        # Atualiza hashes iniciais mesmo sem novidades textuais
        estado["ultima_execucao"] = datetime.now(BRT).isoformat(timespec="seconds")
        estado_path.write_text(json.dumps(estado, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    relatorio = gerar_relatorio_pr(resultados, novidades_aprovadas, patches_aplicados, alertas_algoritmicos, dry_run, falhas_llm, fontes_fora)
    if not dry_run:
        (raiz / "agente_relatorio_pr.md").write_text(relatorio, encoding="utf-8")

    return {
        "fontes_verificadas": len(resultados),
        "itens_brutos": len(todos_itens),
        "novidades": len(novidades_aprovadas),
        "patches": len(patches_aplicados),
        "falhas_llm": len(falhas_llm),
        "fontes_fora": fontes_fora,
        "relatorio": relatorio,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Agente Diario da Newsletter da GCalculadora Reforma Tributária")
    parser.add_argument("--dry-run", action="store_true", help="Nao grava alteracoes em disco")
    parser.add_argument("--sem-llm", action="store_true", help="Usa classificacao deterministica sem chamar LLM")
    args = parser.parse_args()

    resumo = executar_pipeline(dry_run=args.dry_run, sem_llm=args.sem_llm)
    print(resumo["relatorio"])
    # O workflow lê esta saída para repetir a coleta em outra máquina.
    if saida := os.environ.get("GITHUB_OUTPUT"):
        with open(saida, "a", encoding="utf-8") as arquivo:
            arquivo.write(f"fontes_fora={', '.join(resumo['fontes_fora'])}\n")


if __name__ == "__main__":
    main()
