"""Triagem deterministica (deduplicacao + pontuacao por vertical) antes de chamar LLM."""
from __future__ import annotations

import re
import unicodedata
from datetime import date, timedelta
from functools import lru_cache
from typing import Any

from agente.coletores.base import hoje_brt
from agente.modelos import ItemColetado, VerticalId

DIAS_DE_NOVIDADE = 30

TERMOS_NUCLEO = (
    "reforma tributaria",
    "ibs",
    "cbs",
    "iva dual",
    "lc 214",
    "lei complementar 214",
    "lc 227",
    "lei complementar 227",
    "ec 132",
    "decreto 12.955",
    "decreto 13.194",
    "dere",
    "cclasstrib",
    "split payment",
    "nfs-e",
    "comite gestor do ibs",
    "cgibs",
    "calculadora-rtc",
    "ot 03/2026",
    "ot 04/2026",
)

TERMOS_POR_VERTICAL: dict[VerticalId, tuple[str, ...]] = {
    "corretores": ("corretor", "corretora", "corretagem", "corretagens", "intermediacao", "nfs-e", "simples hibrido", "cclasstrib"),
    "seguradoras": ("seguro", "seguradora", "segurador", "securitario", "apolice", "sinistro", "cosseguro", "susep", "cnseg", "premio"),
    "resseguradoras": ("resseguro", "resseguradora", "retrocessao", "cedente", "ressegurador", "resseguradora admitida", "resseguradora eventual"),
    "previdencia_eapc": ("previdencia", "eapc", "pgbl", "vgbl", "sobrevivencia", "provisao matematica", "provisoes tecnicas", "previdenciario", "fie"),
    "capitalizacao": ("capitalizacao", "titulo de capitalizacao", "sorteio", "cota de carregamento", "fenacap"),
}


def normalizar_busca(texto: str) -> str:
    nfkd = unicodedata.normalize("NFKD", texto or "")
    sem_acento = "".join(ch for ch in nfkd if not unicodedata.combining(ch))
    return sem_acento.lower()


@lru_cache(maxsize=256)
def _padrao(termo: str) -> re.Pattern[str]:
    return re.compile(rf"(?<![a-z0-9]){re.escape(termo)}(?:s|es)?(?![a-z0-9])")


def contem(termo: str, corpus: str) -> bool:
    """Palavra inteira, com plural simples. Sem isso, "dere" casa com "poderes" e "fie" com "verifie"."""
    return _padrao(termo).search(corpus) is not None


def inferir_verticais(item: ItemColetado) -> list[VerticalId]:
    corpus = normalizar_busca(f"{item.titulo} {item.resumo_bruto}")
    encontradas: list[VerticalId] = []
    for vertical, termos in TERMOS_POR_VERTICAL.items():
        if any(contem(t, corpus) for t in termos):
            encontradas.append(vertical)
    if encontradas:
        return encontradas
    return item.verticais_sugeridas or ["seguradoras", "corretores"]


def pontuar_relevancia(item: ItemColetado) -> int:
    """Pontua relevancia deterministica (>= 2 entra na fila de classificacao/LLM)."""
    corpus = normalizar_busca(f"{item.titulo} {item.resumo_bruto}")
    pontos = 0
    if item.hash_conteudo:
        pontos += 3  # Alteracao direta de norma/hub monitorado
    if item.fonte_id == "rfb_github_rtc":
        pontos += 4  # Nova release oficial da calculadora da Receita
    for termo in TERMOS_NUCLEO:
        if contem(termo, corpus):
            pontos += 2
    for termos in TERMOS_POR_VERTICAL.values():
        if any(contem(t, corpus) for t in termos):
            pontos += 1
    return pontos


def filtrar_novidades(
    itens: list[ItemColetado],
    estado: dict[str, Any],
    noticias_existentes: dict[str, Any],
    limiar: int = 2,
    hoje: str | None = None,
) -> list[ItemColetado]:
    """Só o que é novo, recente e trata do tema. Item com data antiga não vira notícia de hoje."""
    corte = (date.fromisoformat(hoje or hoje_brt()) - timedelta(days=DIAS_DE_NOVIDADE)).isoformat()
    urls_vistas = set(estado.get("urls_vistas", []))
    urls_noticias = {n.get("url") for n in noticias_existentes.get("itens", [])}
    titulos_noticias = {normalizar_busca(n.get("titulo", "")) for n in noticias_existentes.get("itens", [])}

    selecionados: list[ItemColetado] = []
    urls_lote: set[str] = set()

    for item in itens:
        if item.url in urls_vistas or item.url in urls_noticias or item.url in urls_lote:
            continue
        if normalizar_busca(item.titulo) in titulos_noticias:
            continue
        if item.data < corte or pontuar_relevancia(item) < limiar:
            continue
        item.verticais_sugeridas = inferir_verticais(item)
        urls_lote.add(item.url)
        selecionados.append(item)

    return selecionados
