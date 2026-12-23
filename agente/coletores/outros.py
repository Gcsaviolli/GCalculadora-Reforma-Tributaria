"""Coletores para CG-IBS/CFC, hash-diff Planalto/Fazenda/GT SUSEP, GitHub RFB, CNseg e STF/STJ."""
from __future__ import annotations

import os
from typing import Any
from urllib.parse import urljoin

import httpx
from bs4 import BeautifulSoup

from agente.coletores.base import (
    ColetorBase,
    criar_cliente_http,
    hoje_brt,
    normalizar_data_iso,
    sanitizar_texto,
    sha256_texto,
)
from agente.modelos import FonteConfig, ItemColetado, ResultadoColetaFonte


class ColetorPlanaltoDiff(ColetorBase):
    """Detecta alteracoes em paginas normativas estaticas (Planalto, Hub Fazenda, GT SUSEP)."""

    def coletar(
        self,
        fonte: FonteConfig,
        estado: dict[str, Any],
        client: httpx.Client | None = None,
    ) -> ResultadoColetaFonte:
        own_client = client is None
        http = client or criar_cliente_http(timeout=25.0)
        try:
            resp = http.get(fonte.url)
            resp.raise_for_status()
            soup = BeautifulSoup(resp.text, "html.parser")
            for tag in soup(["script", "style", "noscript"]):
                tag.decompose()
            texto_norm = sanitizar_texto(soup.get_text(" "), limite=150000)
            links_pdf = sorted({
                urljoin(fonte.url, a["href"])
                for a in soup.find_all("a", href=True)
                if ".pdf" in a["href"].lower() or "display-file" in a["href"].lower()
            })
            assinatura = sha256_texto(texto_norm + "\n" + "\n".join(links_pdf))
            hash_anterior = estado.get("hashes_paginas", {}).get(fonte.id)

            itens: list[ItemColetado] = []
            if hash_anterior and hash_anterior != assinatura:
                itens.append(
                    ItemColetado(
                        fonte_id=fonte.id,
                        fonte_nome=fonte.nome,
                        tier=fonte.tier,
                        titulo=f"Alteração detectada em {fonte.nome}",
                        resumo_bruto=sanitizar_texto(
                            f"Mudança de conteúdo ou de PDF detectada na página oficial. PDFs listados: {len(links_pdf)}. Trecho inicial: {texto_norm[:500]}",
                            1500,
                        ),
                        url=fonte.url_publica,
                        data=hoje_brt(),
                        verticais_sugeridas=list(fonte.verticais),
                        hash_conteudo=assinatura,
                    )
                )
                msg = "Alteração detectada em relacao ao ultimo hash registrado."
            elif not hash_anterior:
                msg = "Linha de base (hash) registrada; proximas execucoes detectarao alteracoes."
            else:
                msg = "Sem alteracao desde a ultima verificacao."

            return ResultadoColetaFonte(
                fonte_id=fonte.id,
                fonte_nome=fonte.nome,
                tier=fonte.tier,
                status="ok",
                itens=itens,
                mensagem=msg,
                novo_hash=assinatura,
            )
        except Exception as exc:
            return ResultadoColetaFonte(
                fonte_id=fonte.id,
                fonte_nome=fonte.nome,
                tier=fonte.tier,
                status="aviso",
                mensagem=f"Não foi possível verificar {fonte.url} ({type(exc).__name__}): {exc}",
            )
        finally:
            if own_client:
                http.close()


class ColetorCGIBSCFC(ColetorBase):
    """Extrai links de atos, resolucoes e noticias de CG-IBS e CFC."""

    def coletar(
        self,
        fonte: FonteConfig,
        estado: dict[str, Any],
        client: httpx.Client | None = None,
    ) -> ResultadoColetaFonte:
        own_client = client is None
        http = client or criar_cliente_http(timeout=20.0)
        urls = [fonte.url, *fonte.urls_extras]
        itens: list[ItemColetado] = []
        erros: list[str] = []
        vistos: set[str] = set()
        try:
            for u in urls:
                try:
                    resp = http.get(u)
                    resp.raise_for_status()
                    soup = BeautifulSoup(resp.text, "html.parser")
                    for a in soup.find_all("a", href=True):
                        titulo = sanitizar_texto(a.get_text(" "), 350)
                        if len(titulo) < 18:
                            continue
                        href = urljoin(u, a["href"])
                        if href in vistos or not href.startswith("http"):
                            continue
                        vistos.add(href)
                        parent_txt = sanitizar_texto(a.parent.get_text(" ") if a.parent else "", 600)
                        itens.append(
                            ItemColetado(
                                fonte_id=fonte.id,
                                fonte_nome=fonte.nome,
                                tier=fonte.tier,
                                titulo=titulo,
                                resumo_bruto=parent_txt,
                                url=href,
                                data=normalizar_data_iso(parent_txt),
                                verticais_sugeridas=list(fonte.verticais),
                            )
                        )
                        if len(itens) >= 40:
                            break
                except Exception as exc:
                    erros.append(f"{u}: {type(exc).__name__}")
            status = "ok" if itens or not erros else "aviso"
            msg = f"{len(itens)} links analisados em {len(urls)} página(s)."
            if erros:
                msg += f" Avisos: {'; '.join(erros)}"
            return ResultadoColetaFonte(
                fonte_id=fonte.id,
                fonte_nome=fonte.nome,
                tier=fonte.tier,
                status=status,
                itens=itens,
                mensagem=msg,
            )
        finally:
            if own_client:
                http.close()


class ColetorGitHubRFB(ColetorBase):
    """Monitora releases oficiais das calculadoras RTC da Receita Federal no GitHub."""

    def coletar(
        self,
        fonte: FonteConfig,
        estado: dict[str, Any],
        client: httpx.Client | None = None,
    ) -> ResultadoColetaFonte:
        own_client = client is None
        http = client or criar_cliente_http(timeout=20.0)
        headers = {"Accept": "application/vnd.github+json"}
        gh_token = os.getenv("GITHUB_TOKEN", "").strip()
        if gh_token:
            headers["Authorization"] = f"Bearer {gh_token}"

        repos = fonte.repositorios or [
            "ReceitaFederal/calculadora-rtc-regime-regular",
            "ReceitaFederal/calculadora-rtc-simples-nacional",
        ]
        releases_vistas = dict(estado.get("releases_rfb_vistas", {}))
        novas_releases: dict[str, str] = {}
        itens: list[ItemColetado] = []
        erros: list[str] = []

        try:
            for repo in repos:
                api_url = f"https://api.github.com/repos/{repo}/releases?per_page=3"
                try:
                    resp = http.get(api_url, headers=headers)
                    if resp.status_code == 404:
                        erros.append(f"{repo}: 404")
                        continue
                    resp.raise_for_status()
                    data = resp.json()
                    if not data:
                        continue
                    latest = data[0]
                    tag = str(latest.get("tag_name") or latest.get("name") or "")
                    novas_releases[repo] = tag
                    if tag and releases_vistas.get(repo) != tag:
                        itens.append(
                            ItemColetado(
                                fonte_id=fonte.id,
                                fonte_nome=fonte.nome,
                                tier=fonte.tier,
                                titulo=sanitizar_texto(f"Nova release Receita Federal ({repo}): {tag}", 350),
                                resumo_bruto=sanitizar_texto(str(latest.get("body") or latest.get("name") or ""), 1500),
                                url=str(latest.get("html_url") or f"https://github.com/{repo}/releases"),
                                data=normalizar_data_iso(latest.get("published_at")),
                                verticais_sugeridas=list(fonte.verticais),
                            )
                        )
                except Exception as exc:
                    erros.append(f"{repo}: {type(exc).__name__}")

            status = "ok" if not erros else "aviso"
            return ResultadoColetaFonte(
                fonte_id=fonte.id,
                fonte_nome=fonte.nome,
                tier=fonte.tier,
                status=status,
                itens=itens,
                mensagem=f"{len(repos)} repositórios da Receita verificados, {len(itens)} nova(s) versão(ões)."
                + (f" Avisos: {'; '.join(erros)}" if erros else ""),
                novas_releases_rfb=novas_releases,
            )
        finally:
            if own_client:
                http.close()


class ColetorCNsegPlaywright(ColetorBase):
    """Coleta noticias da CNseg (Next.js SPA) usando Playwright headless com degradacao graciosa."""

    def coletar(
        self,
        fonte: FonteConfig,
        estado: dict[str, Any],
        client: httpx.Client | None = None,
    ) -> ResultadoColetaFonte:
        try:
            from playwright.sync_api import sync_playwright  # type: ignore
        except Exception:
            return ResultadoColetaFonte(
                fonte_id=fonte.id,
                fonte_nome=fonte.nome,
                tier=fonte.tier,
                status="aviso",
                mensagem="Playwright não instalado neste ambiente. A CNseg é coletada no GitHub Actions com Chromium.",
            )

        itens: list[ItemColetado] = []
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(headless=True)
                page = browser.new_page()
                page.goto(fonte.url, wait_until="domcontentloaded", timeout=25000)
                page.wait_for_selector("a[href^='/noticias/']", timeout=15000)
                anchors = page.locator("a[href^='/noticias/']").all()
                vistos: set[str] = set()
                for a in anchors[:25]:
                    href = a.get_attribute("href") or ""
                    full_url = urljoin("https://cnseg.org.br", href)
                    if full_url in vistos:
                        continue
                    vistos.add(full_url)
                    txt = sanitizar_texto(a.inner_text(), 600)
                    if len(txt) < 15:
                        continue
                    itens.append(
                        ItemColetado(
                            fonte_id=fonte.id,
                            fonte_nome=fonte.nome,
                            tier=fonte.tier,
                            titulo=txt[:220],
                            resumo_bruto=txt,
                            url=full_url,
                            data=normalizar_data_iso(txt),
                            verticais_sugeridas=list(fonte.verticais),
                        )
                    )
                browser.close()
            return ResultadoColetaFonte(
                fonte_id=fonte.id,
                fonte_nome=fonte.nome,
                tier=fonte.tier,
                status="ok",
                itens=itens,
                mensagem=f"{len(itens)} notícias da CNseg coletadas via Playwright.",
            )
        except Exception as exc:
            return ResultadoColetaFonte(
                fonte_id=fonte.id,
                fonte_nome=fonte.nome,
                tier=fonte.tier,
                status="aviso",
                mensagem=f"Falha ao renderizar CNseg ({type(exc).__name__}): {exc}",
            )


class ColetorTribunaisAlerta(ColetorBase):
    """Monitoramento passivo para alertas STF/STJ sem contornar bloqueios anti-bot."""

    def coletar(
        self,
        fonte: FonteConfig,
        estado: dict[str, Any],
        client: httpx.Client | None = None,
    ) -> ResultadoColetaFonte:
        own_client = client is None
        http = client or criar_cliente_http(timeout=15.0)
        try:
            resp = http.get(fonte.url)
            resp.raise_for_status()
            soup = BeautifulSoup(resp.text, "html.parser")
            texto = sanitizar_texto(soup.get_text(" "), 3000)
            itens: list[ItemColetado] = []
            if any(k in texto.lower() for k in ("stf", "adiamento", "julgamento", "stj", "acordo")):
                itens.append(
                    ItemColetado(
                        fonte_id=fonte.id,
                        fonte_nome=fonte.nome,
                        tier=2,
                        titulo=sanitizar_texto(soup.title.get_text(" ") if soup.title else "Alerta STF e STJ sobre a vigência da reforma", 300),
                        resumo_bruto=texto[:800],
                        url=fonte.url,
                        data=hoje_brt(),
                        verticais_sugeridas=list(fonte.verticais),
                        checagem_manual=True,
                    )
                )
            return ResultadoColetaFonte(
                fonte_id=fonte.id,
                fonte_nome=fonte.nome,
                tier=2,
                status="ok",
                itens=itens,
                mensagem=f"Verificação passiva de STF e STJ concluída ({len(itens)} alerta(s) com checagem manual).",
            )
        except Exception as exc:
            return ResultadoColetaFonte(
                fonte_id=fonte.id,
                fonte_nome=fonte.nome,
                tier=2,
                status="aviso",
                mensagem=f"Fonte passiva STF/STJ indisponível ({type(exc).__name__}). Confira em portal.stf.jus.br.",
            )
        finally:
            if own_client:
                http.close()
