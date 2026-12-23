"""Coletor do Diario Oficial da Uniao via INLabs XML oficial com fallback HTML."""
from __future__ import annotations

import io
import os
import xml.etree.ElementTree as ET
import zipfile
from typing import Any

import httpx
from bs4 import BeautifulSoup

from agente.coletores.base import ColetorBase, criar_cliente_http, hoje_brt, normalizar_data_iso, sanitizar_texto
from agente.modelos import FonteConfig, ItemColetado, ResultadoColetaFonte

ORGAOS_RELEVANTES_DOU = (
    "presidencia da republica",
    "atos do poder legislativo",
    "atos do poder executivo",
    "ministerio da fazenda",
    "receita federal",
    "superintendencia de seguros privados",
    "susep",
    "cnsp",
    "comissao de valores mobiliarios",
    "comite gestor do ibs",
    "conselho federal de contabilidade",
)


def extrair_atos_de_zip_inlabs(zip_bytes: bytes, fonte: FonteConfig, data_ref: str) -> list[ItemColetado]:
    """Extrai atos XML da Secao 1 do pacote diario INLabs filtrando orgaos relevantes."""
    itens: list[ItemColetado] = []
    with zipfile.ZipFile(io.BytesIO(zip_bytes)) as zf:
        for nome in zf.namelist():
            if not nome.lower().endswith(".xml"):
                continue
            try:
                root = ET.fromstring(zf.read(nome))
            except ET.ParseError:
                continue
            found_article = root.find(".//article")
            article = found_article if found_article is not None else root
            orgao = sanitizar_texto(article.attrib.get("artCategory", "") or "", 300)
            if orgao and not any(k in orgao.lower() for k in ORGAOS_RELEVANTES_DOU):
                continue
            identifica = article.findtext(".//Identifica") or article.attrib.get("name") or nome
            ementa = article.findtext(".//Ementa") or ""
            texto = article.findtext(".//Texto") or ""
            resumo_bruto = sanitizar_texto(f"{orgao} | {ementa} {BeautifulSoup(texto, 'html.parser').get_text(' ')}", 2000)
            url_pdf = article.attrib.get("pdfPage") or fonte.url_publica
            itens.append(
                ItemColetado(
                    fonte_id=fonte.id,
                    fonte_nome=fonte.nome,
                    tier=fonte.tier,
                    titulo=sanitizar_texto(identifica, 380),
                    resumo_bruto=resumo_bruto,
                    url=url_pdf,
                    data=normalizar_data_iso(article.attrib.get("pubDate") or data_ref),
                    verticais_sugeridas=list(fonte.verticais),
                )
            )
    return itens


class ColetorInlabsDOU(ColetorBase):
    """Coleta XML diario do DOU Secao 1 no INLabs (publicado a partir das 10h BRT)."""

    def coletar(
        self,
        fonte: FonteConfig,
        estado: dict[str, Any],
        client: httpx.Client | None = None,
    ) -> ResultadoColetaFonte:
        email = os.getenv("INLABS_EMAIL", "").strip()
        password = os.getenv("INLABS_PASSWORD", "").strip()
        data_ref = hoje_brt()

        if not email or not password:
            return self._verificar_fallback(fonte, client, "Credenciais INLABS_EMAIL/INLABS_PASSWORD nao configuradas.")

        own_client = client is None
        http = client or criar_cliente_http(timeout=35.0)
        try:
            login_resp = http.post(
                "https://inlabs.in.gov.br/logar.php",
                data={"email": email, "password": password},
                headers={"Content-Type": "application/x-www-form-urlencoded"},
            )
            login_resp.raise_for_status()
            cookie = http.cookies.get("inlabs_session_cookie")
            if not cookie:
                return self._verificar_fallback(fonte, http, "Login INLabs nao retornou cookie de sessao.")

            zip_url = f"https://inlabs.in.gov.br/index.php?p={data_ref}&dl={data_ref}-DO1.zip"
            zip_resp = http.get(zip_url)
            if zip_resp.status_code == 404 or not zip_resp.content.startswith(b"PK"):
                return ResultadoColetaFonte(
                    fonte_id=fonte.id,
                    fonte_nome=fonte.nome,
                    tier=fonte.tier,
                    status="aviso",
                    mensagem=f"Pacote DO1 XML de {data_ref} ainda indisponível no INLabs (publicação regular após 10h de Brasília).",
                )

            itens = extrair_atos_de_zip_inlabs(zip_resp.content, fonte, data_ref)
            return ResultadoColetaFonte(
                fonte_id=fonte.id,
                fonte_nome=fonte.nome,
                tier=fonte.tier,
                status="ok",
                itens=itens,
                mensagem=f"{len(itens)} atos relevantes extraídos do XML DO1 INLabs ({data_ref}).",
            )
        except Exception as exc:
            return self._verificar_fallback(fonte, http, f"Erro INLabs ({type(exc).__name__}): {exc}")
        finally:
            if own_client:
                http.close()

    def _verificar_fallback(
        self,
        fonte: FonteConfig,
        client: httpx.Client | None,
        motivo: str,
    ) -> ResultadoColetaFonte:
        fallback_url = fonte.url_fallback or "https://pesquisa.in.gov.br/imprensa/core/start.action"
        own_client = client is None
        http = client or criar_cliente_http(timeout=15.0)
        try:
            resp = http.get(fallback_url)
            status_fb = f"fallback pesquisa.in.gov.br acessível (HTTP {resp.status_code})"
        except Exception as exc:
            status_fb = f"fallback indisponível ({type(exc).__name__})"
        finally:
            if own_client:
                http.close()

        return ResultadoColetaFonte(
            fonte_id=fonte.id,
            fonte_nome=fonte.nome,
            tier=fonte.tier,
            status="aviso",
            mensagem=f"{motivo} Status: {status_fb}.",
        )
