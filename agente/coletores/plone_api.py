"""Coletor para portais gov.br com Plone 6 REST API (SUSEP, CVM, Receita Federal)."""
from __future__ import annotations

from typing import Any

import httpx

from agente.coletores.base import ColetorBase, criar_cliente_http, normalizar_data_iso, sanitizar_texto
from agente.modelos import FonteConfig, ItemColetado, ResultadoColetaFonte


class ColetorPloneAPI(ColetorBase):
    def coletar(
        self,
        fonte: FonteConfig,
        estado: dict[str, Any],
        client: httpx.Client | None = None,
    ) -> ResultadoColetaFonte:
        own_client = client is None
        http = client or criar_cliente_http()
        try:
            resp = http.get(fonte.url, headers={"Accept": "application/json"})
            resp.raise_for_status()
            payload = resp.json()
            raw_items = payload.get("items", [])
            itens: list[ItemColetado] = []
            for entry in raw_items:
                titulo = sanitizar_texto(str(entry.get("title") or ""), 380)
                if len(titulo) < 3:
                    continue
                url_item = str(entry.get("@id") or fonte.url_publica).replace("/++api++", "")
                resumo = sanitizar_texto(str(entry.get("description") or ""), 1500)
                data_iso = normalizar_data_iso(entry.get("effective") or entry.get("modified"))
                itens.append(
                    ItemColetado(
                        fonte_id=fonte.id,
                        fonte_nome=fonte.nome,
                        tier=fonte.tier,
                        titulo=titulo,
                        resumo_bruto=resumo,
                        url=url_item,
                        data=data_iso,
                        verticais_sugeridas=list(fonte.verticais),
                    )
                )
            return ResultadoColetaFonte(
                fonte_id=fonte.id,
                fonte_nome=fonte.nome,
                tier=fonte.tier,
                status="ok",
                itens=itens,
                mensagem=f"{len(itens)} itens coletados via Plone REST API.",
            )
        except Exception as exc:
            return ResultadoColetaFonte(
                fonte_id=fonte.id,
                fonte_nome=fonte.nome,
                tier=fonte.tier,
                status="erro",
                mensagem=f"Falha na API Plone ({type(exc).__name__}): {exc}",
            )
        finally:
            if own_client:
                http.close()
