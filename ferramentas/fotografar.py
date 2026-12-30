#!/usr/bin/env python3
"""Refaz as imagens do README e o cartão que aparece quando o link é compartilhado.

Fotografa a página pronta (painel/dist) com o relógio parado no dia da última edição, para a contagem de dias não mudar
a cada foto. O cartão vem de ferramentas/cartao.html.

Uso: npm --prefix painel run build  e depois  python ferramentas/fotografar.py [--navegador CAMINHO]
"""
from __future__ import annotations

import argparse
import functools
import http.server
import json
import threading
from pathlib import Path

from conferir_tela import RAIZ, Silencioso
from playwright.sync_api import sync_playwright

IMAGENS = RAIZ / "docs/imagens"
COMPUTADOR = {"viewport": {"width": 1280, "height": 800}}
CELULAR = {"viewport": {"width": 390, "height": 844}, "is_mobile": True, "has_touch": True}
FOTOS = {
    "capa-claro": ("newsletter", COMPUTADOR, "light"),
    "capa-escuro": ("newsletter", COMPUTADOR, "dark"),
    "executivo": ("executivo/impacto/seguradora", CELULAR, "dark"),
    "colaborador": ("colaborador/seguradora/sinistros", CELULAR, "dark"),
    "autonomo": ("autonomo/quanto", CELULAR, "dark"),
    "dere": ("dere/mes", COMPUTADOR, "light"),
}


def fotografar(navegador: str | None) -> None:
    IMAGENS.mkdir(parents=True, exist_ok=True)
    edicao = json.loads((RAIZ / "dados/noticias.json").read_text(encoding="utf-8"))["atualizado_em"]
    pagina_pronta = functools.partial(Silencioso, directory=str(RAIZ / "painel/dist"))
    with http.server.ThreadingHTTPServer(("127.0.0.1", 0), pagina_pronta) as servidor, sync_playwright() as p:
        threading.Thread(target=servidor.serve_forever, daemon=True).start()
        chrome = p.chromium.launch(executable_path=navegador)
        for nome, (endereco, tela, tema) in FOTOS.items():
            pagina = chrome.new_page(**tela, color_scheme=tema, device_scale_factor=2, reduced_motion="reduce")
            pagina.clock.set_fixed_time(f"{edicao}T12:00:00-03:00")
            pagina.goto(f"http://127.0.0.1:{servidor.server_port}/#{endereco}")
            pagina.wait_for_selector(".tela:not([hidden]) h1")
            pagina.evaluate("() => document.fonts.ready")
            pagina.screenshot(path=IMAGENS / f"{nome}.png")
            print(f"docs/imagens/{nome}.png")
            pagina.close()
        cartao = chrome.new_page(viewport={"width": 1200, "height": 630})
        cartao.goto((RAIZ / "ferramentas/cartao.html").as_uri())
        cartao.evaluate("() => document.fonts.ready")
        cartao.screenshot(path=RAIZ / "painel/public/compartilhar.png")
        print("painel/public/compartilhar.png")
        chrome.close()
        servidor.shutdown()


if __name__ == "__main__":
    leitor = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    leitor.add_argument("--navegador", help="caminho de um Chrome já instalado")
    fotografar(leitor.parse_args().navegador)
