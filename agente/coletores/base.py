"""Utilitarios comuns e interface base para coletores."""
from __future__ import annotations

import hashlib
import re
from abc import ABC, abstractmethod
from datetime import date, datetime, timedelta, timezone
from typing import Any
from urllib.parse import unquote

import httpx

from agente.modelos import FonteConfig, ResultadoColetaFonte

BRT = timezone(timedelta(hours=-3))

DEFAULT_HEADERS = {
    "User-Agent": "GCalculadora-Reforma-Tributaria-Bot/1.0 (+https://github.com/Gcsaviolli/GCalculadora-Reforma-Tributaria)",
    "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.5",
}


def hoje_brt() -> str:
    return datetime.now(BRT).strftime("%Y-%m-%d")


FORMATOS_DE_DATA = (
    r"(?P<a>\d{4})-(?P<m>\d{2})-(?P<d>\d{2})",
    r"(?P<d>\d{2})/(?P<m>\d{2})/(?P<a>\d{4})",
    # Pasta de envio do portal do Comitê Gestor: /arquivos/202612/22064510-nome.pdf
    r"/(?P<a>\d{4})(?P<m>\d{2})/(?P<d>\d{2})\d{6}-",
)


def encontrar_data(*textos: str | None) -> str | None:
    """Primeira data válida nos textos, em AAAA-MM-DD. Sem data, devolve None em vez de supor hoje."""
    for texto in textos:
        for formato in FORMATOS_DE_DATA:
            for m in re.finditer(formato, texto or ""):
                try:
                    return date(int(m["a"]), int(m["m"]), int(m["d"])).isoformat()
                except ValueError:
                    continue
    return None


def normalizar_data_iso(raw: str | None) -> str:
    """Data encontrada no texto ou, na falta dela, a de hoje."""
    return encontrar_data(raw) or hoje_brt()


def limpar_titulo(texto: str) -> str:
    """Nome de arquivo vira título: sem tamanho, sem código de endereço e sem a marca do Diário Oficial no fim."""
    limpo = re.sub(r"\s*\(\.\w+ [\d.,]+ [KMG]?Bytes\)\s*$", "", unquote(texto))
    limpo = re.sub(r"\s+DOU\b[\d\s()]*$", "", limpo)
    limpo = re.sub(r"\)\s*docx$", ")", limpo)
    return re.sub(r"\((\d{1,2}) (\d{1,2})( \d{4})?\)", lambda m: "(" + m[0][1:-1].replace(" ", "/") + ")", limpo).strip()


def separar_cartao(texto: str) -> tuple[str, str]:
    """Cartão de notícia com data, categoria, título e chamada em linhas separadas. Devolve título e chamada."""
    linhas = [x for x in (sanitizar_texto(linha) for linha in (texto or "").splitlines()) if x]
    if linhas and re.match(r"\d{2}/\d{2}/\d{4}", linhas[0]):
        resto = re.sub(r"^\d{2}/\d{2}/\d{4}\s*(-\s*\w+)?\s*", "", linhas[0])
        linhas = [resto, *linhas[1:]] if resto else linhas[1:]
    return (linhas[0], " ".join(linhas[1:])) if linhas else ("", "")


def sanitizar_texto(texto: str, limite: int = 2000) -> str:
    """Remove caracteres de controle, colapsa espacos e neutraliza delimitadores."""
    limpo = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]", " ", texto or "")
    limpo = limpo.replace("<UNTRUSTED_EXTERNAL_DATA>", "[tag]").replace("</UNTRUSTED_EXTERNAL_DATA>", "[/tag]")
    limpo = re.sub(r"\s+", " ", limpo).strip()
    return limpo[:limite]


def sha256_texto(texto: str) -> str:
    return hashlib.sha256(texto.encode("utf-8")).hexdigest()


def criar_cliente_http(timeout: float = 20.0) -> httpx.Client:
    """IPv4 e novas tentativas de conexão, porque os portais gov.br recusam parte das conexões do GitHub."""
    return httpx.Client(
        transport=httpx.HTTPTransport(retries=2, local_address="0.0.0.0"),
        headers=DEFAULT_HEADERS,
        timeout=httpx.Timeout(timeout, connect=10.0),
        follow_redirects=True,
    )


class ColetorBase(ABC):
    @abstractmethod
    def coletar(
        self,
        fonte: FonteConfig,
        estado: dict[str, Any],
        client: httpx.Client | None = None,
    ) -> ResultadoColetaFonte:
        """Executa coleta em uma fonte sem derrubar as demais em caso de erro."""
