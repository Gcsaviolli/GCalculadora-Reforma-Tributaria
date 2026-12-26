#!/usr/bin/env python3
"""Abre todas as abas da página pronta (painel/dist) no computador e no celular e aponta o que quebrou.

Confere: erro de console, pedido a servidor de fora, estouro de largura, aba vazia, "NaN" ou "undefined" no texto,
id repetido e campo ou botão sem nome. Passa por todas as opções de cada lista, por todos os produtos e etapas e pelos extremos de cada controle, com os blocos fechados e abertos, e, em cada aba, roda o axe-core
com as regras de acessibilidade WCAG 2.1 A e AA (contraste, nomes, papéis, ordem dos títulos).

Preparo: pip install -e ".[browser]"  e  python -m playwright install chromium
Uso: npm --prefix painel run build  e depois  python ferramentas/conferir_tela.py [--capturas PASTA]
Para usar um Chrome já instalado: --navegador CAMINHO
"""
from __future__ import annotations

import argparse
import functools
import http.server
import os
import sys
import threading
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Any

RAIZ = Path(__file__).resolve().parent.parent
TELAS = {
    "computador-claro": {"viewport": {"width": 1280, "height": 900}, "color_scheme": "light"},
    "celular-escuro": {"viewport": {"width": 375, "height": 812}, "color_scheme": "dark"},
}
EXAME = r"""() => {
  const achados = [];
  const visivel = (e) => e.checkVisibility() && e.getClientRects().length > 0;
  const largura = document.documentElement.clientWidth;
  const rola = (e) => { for (; e; e = e.parentElement) if (['auto', 'scroll'].includes(getComputedStyle(e).overflowX)) return true; return false; };
  // O body corta o que passa da borda, então a conta olha cada elemento e não só a rolagem.
  const fora = [...document.querySelectorAll('main *')].find((e) => visivel(e) && e.getBoundingClientRect().right > largura + 1 && !rola(e));
  if (fora) achados.push(`passa da largura da tela: <${fora.tagName.toLowerCase()} class="${fora.getAttribute('class') ?? ''}">`);
  const texto = document.querySelector('main').innerText;
  const ruim = texto.match(/.{0,30}\b(NaN|undefined|Infinity)\b.{0,30}/) ?? texto.match(/.{0,30}\[object Object\].{0,30}/);
  if (ruim) achados.push(`texto quebrado: ${ruim[0]}`);
  const ids = [...document.querySelectorAll('[id]')].map((e) => e.id);
  const repetido = ids.find((id, i) => ids.indexOf(id) !== i);
  if (repetido) achados.push(`id repetido: ${repetido}`);
  for (const e of document.querySelectorAll('button, input, select')) {
    const nome = e.getAttribute('aria-label') || e.getAttribute('aria-labelledby') || e.innerText?.trim() || [...(e.labels ?? [])].map((l) => l.innerText).join('').trim();
    if (visivel(e) && !nome) achados.push(`controle sem nome: ${e.outerHTML.slice(0, 80)}`);
  }
  const abertas = [...document.querySelectorAll('[role=tabpanel]')].filter(visivel);
  const conteudo = abertas.at(-1);
  if (!conteudo || conteudo.innerText.trim().length < 80) achados.push('aba vazia');
  return achados;
}"""


AXE = RAIZ / "painel/node_modules/axe-core/axe.min.js"
ACESSIBILIDADE = r"""async (raiz) => {
  const r = await axe.run(raiz, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'], resultTypes: ['violations'] });
  return r.violations.map((v) => `acessibilidade ${v.id} (${v.nodes.length}): ${v.help}. ${v.nodes[0].target} ${(v.nodes[0].any[0] ?? v.nodes[0].all[0] ?? v.nodes[0].none[0])?.message ?? ''}`);
}"""


class Silencioso(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_: Any) -> None:
        pass


def conferir(navegador: Any, endereco: str, tela: str, visao: str, capturas: Path | None) -> tuple[int, list[str]]:
    """Abre uma visão pelo endereço direto e passa por todas as abas e listas dela."""
    pagina = navegador.new_context(**TELAS[tela], reduced_motion="reduce").new_page()
    problemas: list[str] = []
    onde = visao

    def anotar(texto: str) -> None:
        linha = f"{tela}, {onde}: {texto}"
        if linha not in problemas:
            problemas.append(linha)

    pagina.on("console", lambda m: anotar(f"console: {m.text}") if m.type in ("error", "warning") else None)
    pagina.on("pageerror", lambda e: anotar(f"erro: {e}"))
    pagina.on("request", lambda r: None if r.url.startswith((endereco, "data:", "blob:")) else anotar(f"pedido externo: {r.url}"))
    pagina.goto(f"{endereco}#{visao}")
    painel = f"#v-{visao}"
    # A visão vem em um arquivo próprio: espera o conteúdo entrar no lugar do aviso de carga.
    pagina.wait_for_selector(f"{painel} h1")
    pagina.add_script_tag(path=AXE)
    abas = pagina.eval_on_selector_all(f"{painel} [role=tablist] [role=tab]", "abas => abas.map(a => a.id)") or [None]
    for aba in abas:
        if aba:
            onde = f"{visao}/{aba.removeprefix(f't-{visao}-')}"
            pagina.click(f"#{aba}")
        pagina.wait_for_timeout(60)
        for achado in [*pagina.evaluate(EXAME), *pagina.evaluate(ACESSIBILIDADE, "body")]:
            anotar(achado)
        if capturas:
            pagina.screenshot(path=capturas / f"{tela}-{onde.replace('/', '-')}.png", full_page=True)
        for i in range(pagina.locator(f"{painel} select:visible").count()):
            lista = pagina.locator(f"{painel} select:visible").nth(i)
            inicial = lista.input_value()
            for valor in [*lista.evaluate("s => [...s.options].map(o => o.value)"), inicial]:
                lista.select_option(valor)
                for achado in pagina.evaluate(EXAME):
                    anotar(f"lista {i + 1} em {valor!r}: {achado}")
        # Cada produto troca a história inteira, e cada bloco fechado guarda conteúdo que também precisa caber na tela.
        for i in range(pagina.locator(f"{painel} button.produto:visible").count()):
            botao = pagina.locator(f"{painel} button.produto:visible").nth(i)
            botao.click()
            # Passa por cada etapa, uma a uma, como quem usa o botão Próxima.
            for j in range(pagina.locator(f"{painel} .paradas button:visible").count()):
                pagina.locator(f"{painel} .paradas button:visible").nth(j).click()
                for achado in pagina.evaluate(EXAME):
                    anotar(f"produto {i + 1}, etapa {j + 1}: {achado}")
            pagina.eval_on_selector_all(f"{painel} details", "blocos => blocos.forEach(d => { d.open = true })")
            for achado in pagina.evaluate(EXAME):
                anotar(f"produto {i + 1}: {achado}")
        # Escolher um município abre a conta dele.
        if pagina.locator(f"{painel} .lista-iss .elo:visible").count():
            pagina.locator(f"{painel} .lista-iss .elo:visible").first.click()
            pagina.wait_for_selector(f"{painel} .municipio")
            for achado in [*pagina.evaluate(EXAME), *pagina.evaluate(ACESSIBILIDADE, "body")]:
                anotar(f"município aberto: {achado}")
        # Leva cada controle deslizante aos dois extremos.
        for i in range(pagina.locator(f"{painel} input[type=range]:visible").count()):
            for tecla in ("Home", "End"):
                pagina.locator(f"{painel} input[type=range]:visible").nth(i).press(tecla)
                for achado in pagina.evaluate(EXAME):
                    anotar(f"controle {i + 1} em {tecla}: {achado}")
        if pagina.locator(f"{painel} .ver-tudo:visible").count():
            pagina.click(f"{painel} .ver-tudo:visible")
        # O balão de explicação precisa abrir com texto e fechar com Esc.
        if pagina.locator(f"{painel} .palavra:visible").count():
            pagina.locator(f"{painel} .palavra:visible").first.click()
            if len(pagina.locator(".balao").inner_text().strip()) < 30 or not pagina.locator(".balao").is_visible():
                anotar("balão de explicação não abriu")
            for achado in pagina.evaluate(ACESSIBILIDADE, "body"):
                anotar(f"balão aberto: {achado}")
            pagina.keyboard.press("Escape")
            if pagina.locator(".balao").is_visible():
                anotar("balão de explicação não fechou")
        pagina.eval_on_selector_all(f"{painel} details", "blocos => blocos.forEach(d => { d.open = true })")
        pagina.wait_for_timeout(60)
        for achado in [*pagina.evaluate(EXAME), *pagina.evaluate(ACESSIBILIDADE, "body")]:
            anotar(f"tudo aberto: {achado}")
        # Cada cartão de caminho leva a uma tela que existe, e voltar traz de volta.
        for i in range(pagina.locator(f"{painel} .rumo:visible").count()):
            pagina.locator(f"{painel} .rumo:visible").nth(i).click()
            if pagina.locator(f"#{aba}").get_attribute("aria-selected") == "true" and pagina.locator(painel).is_visible():
                anotar(f"cartão {i + 1} não abriu outra tela")
            pagina.go_back()
            pagina.wait_for_selector(f"{painel} .rumo")
    pagina.context.close()
    return len(abas), problemas


def percorrer_menu(navegador: Any, endereco: str, tela: str) -> list[str]:
    """Clica em cada visão do menu, sem recarregar, e devolve os nomes das que abriram."""
    pagina = navegador.new_context(**TELAS[tela], reduced_motion="reduce").new_page()
    pagina.goto(endereco)
    pagina.wait_for_selector("[role=tab]")
    visoes = pagina.eval_on_selector_all("[role=tablist] >> nth=0 >> [role=tab]", "abas => abas.map(a => a.id.slice(2))")
    for visao in visoes:
        pagina.click(f"#t-{visao}")
        pagina.wait_for_selector(f"#v-{visao} h1")
    pagina.context.close()
    return visoes


def main() -> int:
    args = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    args.add_argument("--capturas", type=Path, help="pasta onde salvar uma imagem de cada aba")
    args.add_argument("--navegador", help="caminho de um Chrome ou Chromium já instalado")
    args.add_argument("--dist", type=Path, default=RAIZ / "painel/dist", help="página pronta a conferir")
    op = args.parse_args()
    if not (op.dist / "index.html").exists():
        print(f"Falta a página pronta em {op.dist}. Rode antes: npm --prefix painel run build", file=sys.stderr)
        return 2
    if not AXE.exists():
        print("Falta o axe-core. Rode antes: npm --prefix painel ci", file=sys.stderr)
        return 2
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        print('Falta o Playwright. Rode: pip install -e ".[browser]" e python -m playwright install chromium', file=sys.stderr)
        return 2
    if op.capturas:
        op.capturas.mkdir(parents=True, exist_ok=True)
    servidor = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Silencioso, directory=str(op.dist)))
    threading.Thread(target=servidor.serve_forever, daemon=True).start()

    endereco = f"http://127.0.0.1:{servidor.server_port}/"

    def com_navegador(tarefa: Callable[[Any], Any]) -> Any:
        with sync_playwright() as p:
            navegador = p.chromium.launch(executable_path=op.navegador)
            try:
                return tarefa(navegador)
            finally:
                navegador.close()

    visoes = com_navegador(lambda n: percorrer_menu(n, endereco, "computador-claro"))
    tarefas = [(tela, visao) for visao in visoes for tela in TELAS]
    total, problemas = 0, []
    with ThreadPoolExecutor(min(6, os.cpu_count() or 2)) as fila:
        for abas, achados in fila.map(lambda t: com_navegador(lambda n: conferir(n, endereco, *t, op.capturas)), tarefas):
            total += abas
            problemas += achados
    print(f"{total} telas abertas em {len(visoes)} visões, {len(problemas)} problemas")
    servidor.shutdown()
    print("\n".join(f" - {x}" for x in problemas) or "OK: nenhum problema em tela.")
    return 1 if problemas else 0


if __name__ == "__main__":
    sys.exit(main())
