"""Utilitarios comuns e interface base para coletores."""
from __future__ import annotations

import hashlib
import re
from abc import ABC, abstractmethod
from datetime import datetime, timezone, timedelta
from typing import Any

import httpx

from agente.modelos import FonteConfig, ResultadoColetaFonte

BRT = timezone(timedelta(hours=-3))

DEFAULT_HEADERS = {
    "User-Agent": "GCalculadora-Reforma-Tributaria-Bot/1.0 (+https://github.com/Gcsaviolli/GCalculadora-Reforma-Tributaria)",
    "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.5",
}


def hoje_brt() -> str:
    return datetime.now(BRT).strftime("%Y-%m-%d")


def normalizar_data_iso(raw: str | None) -> str:
    """Normaliza datas ISO ou DD/MM/YYYY para YYYY-MM-DD."""
    if not raw:
        return hoje_brt()
    texto = raw.strip()
    m_iso = re.search(r"(\d{4})-(\d{2})-(\d{2})", texto)
    if m_iso:
        return f"{m_iso.group(1)}-{m_iso.group(2)}-{m_iso.group(3)}"
    m_br = re.search(r"(\d{2})/(\d{2})/(\d{4})", texto)
    if m_br:
        return f"{m_br.group(3)}-{m_br.group(2)}-{m_br.group(1)}"
    return hoje_brt()


def sanitizar_texto(texto: str, limite: int = 2000) -> str:
    """Remove caracteres de controle, colapsa espacos e neutraliza delimitadores."""
    limpo = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]", " ", texto or "")
    limpo = limpo.replace("<UNTRUSTED_EXTERNAL_DATA>", "[tag]").replace("</UNTRUSTED_EXTERNAL_DATA>", "[/tag]")
    limpo = re.sub(r"\s+", " ", limpo).strip()
    return limpo[:limite]


def sha256_texto(texto: str) -> str:
    return hashlib.sha256(texto.encode("utf-8")).hexdigest()


def criar_cliente_http(timeout: float = 20.0) -> httpx.Client:
    return httpx.Client(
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
