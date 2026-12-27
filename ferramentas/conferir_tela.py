#!/usr/bin/env python3
"""Percorre a página pronta (painel/dist) como quem usa, no computador e no celular, e aponta o que quebrou.

Começa pelas abas do menu e segue todo link interno que encontra, até não sobrar endereço novo. Em cada tela confere:
erro de console, pedido a servidor de fora, estouro de largura, tela vazia, "NaN" ou "undefined" no texto, letra miúda,
id repetido e campo ou botão sem nome. Em cada aba, e no primeiro item dela, também mexe em tudo: opções, listas,
réguas nos dois extremos, campos com zero e com valor enorme, blocos abertos, balão de explicação, arquivos que baixam,
a folha impressa, as larguras de tablet e de notebook pequeno e um endereço com valores que não existem. No fim, usa a
busca e o botão de voltar. O axe-core confere as regras de acessibilidade WCAG 2.2 A e AA.

Preparo: pip install -e ".[browser]"  e  python -m playwright install chromium
Uso: npm --prefix painel run build  e depois  python ferramentas/conferir_tela.py [--capturas PASTA]
Para usar um Chrome já instalado: --navegador CAMINHO
"""
from __future__ import annotations

import argparse
import functools
import http.server
import os
import re
import sys
import threading
from collections.abc import Callable, Iterable
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Any

RAIZ = Path(__file__).resolve().parent.parent
AXE = RAIZ / "painel/node_modules/axe-core/axe.min.js"
TELAS = {
    "computador-claro": {"viewport": {"width": 1280, "height": 900}, "color_scheme": "light"},
    "celular-escuro": {"viewport": {"width": 375, "height": 812}, "color_scheme": "dark"},
}
FOLHA_A4 = {"width": 718, "height": 1000}
#: Tablet e notebook pequeno, nas larguras em que o desenho da página muda.
LARGURAS = (600, 768, 860, 1040, 1240)
ABERTA = ".tela:not([hidden])"
ENORME = "99999999999"
#: Valores que nenhuma tela conhece. O endereço pode chegar cortado ou mexido.
ESTRANHO = "como=1.5&servico=0.5&dentro=0.5&regime=1.5&tipo=1.2&segurado=1.5&credita=0.5&compra=0.7&das=0.4&ano=2027.5&iss=abc&pj=NaN&comissao=-5&premio=1e99&premios=&repasse=%"

EXAME = r"""(menorLetra) => {
  const achados = [];
  const visivel = (e) => e.checkVisibility() && e.getClientRects().length > 0;
  const curto = (e) => e.tagName.toLowerCase() + [...e.classList].map((c) => `.${c}`).join('');
  const nome = (e) => `${curto(e.parentElement)} > ${curto(e)}`;
  const largura = document.documentElement.clientWidth;
  const rola = (e) => { for (; e; e = e.parentElement) if (['auto', 'scroll'].includes(getComputedStyle(e).overflowX)) return true; return false; };
  const tela = document.querySelector('.tela:not([hidden])');
  if (!tela || tela.innerText.trim().length < 80) return ['tela vazia'];
  if (tela.innerText.includes('Esta tela não abriu')) achados.push('a tela quebrou');
  if (tela.querySelectorAll('h1').length !== 1) achados.push(`${tela.querySelectorAll('h1').length} títulos principais`);
  const dentro = [...tela.querySelectorAll('*')].filter(visivel);
  // O body corta o que passa da borda, então a conta olha cada elemento e não só a rolagem.
  const fora = dentro.find((e) => e.getBoundingClientRect().right > largura + 1 && !rola(e));
  if (fora) achados.push(`passa da largura da tela: ${nome(fora)}`);
  // Campo de texto rola por dentro. Só ele pode ter mais conteúdo do que largura.
  const cortado = dentro.find((e) => e.tagName !== 'INPUT' && ['hidden', 'clip'].includes(getComputedStyle(e).overflowX) && e.scrollWidth > e.clientWidth + 2 && e.clientWidth > 1);
  if (cortado) achados.push(`conteúdo cortado: ${nome(cortado)}`);
  const miudo = dentro.find((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) && parseFloat(getComputedStyle(e).fontSize) < menorLetra);
  if (miudo) achados.push(`letra menor que ${menorLetra} px: ${nome(miudo)}`);
  const texto = tela.innerText;
  const ruim = texto.match(/.{0,30}\b(NaN|undefined|Infinity)\b.{0,30}/) ?? texto.match(/.{0,30}\[object Object\].{0,30}/);
  if (ruim) achados.push(`texto quebrado: ${ruim[0]}`);
  const ids = [...document.querySelectorAll('[id]')].map((e) => e.id);
  const repetido = ids.find((id, i) => ids.indexOf(id) !== i);
  if (repetido) achados.push(`id repetido: ${repetido}`);
  for (const e of document.querySelectorAll('button, input, select')) {
    const rotulo = e.getAttribute('aria-label') || e.getAttribute('aria-labelledby') || e.innerText?.trim() || [...(e.labels ?? [])].map((l) => l.innerText).join('').trim();
    if (visivel(e) && !rotulo) achados.push(`controle sem nome: ${e.outerHTML.slice(0, 80)}`);
  }
  return achados;
}"""
# Conteúdo mais largo que a própria caixa invade a coluna do lado, mesmo quando cabe na janela.
APERTO = r"""() => [...document.querySelectorAll('.tela:not([hidden]) *')]
  // O cabeçalho da tabela empilhada só existe para o leitor de tela.
  .filter((e) => e.checkVisibility() && e.clientWidth && !e.closest('svg, .empilhada thead'))
  .filter((e) => {
    const { display, overflowX } = getComputedStyle(e);
    // Até 6 px é de propósito: a área de toque do selo e o destaque da tabela passam da caixa.
    return display !== 'inline' && overflowX === 'visible' && e.scrollWidth > e.clientWidth + 6;
  })
  .slice(-1)
  .map((e) => `conteúdo mais largo que a coluna: ${e.tagName.toLowerCase()}.${[...e.classList].join('.')} "${e.textContent.slice(0, 40)}"`)"""
ACESSIBILIDADE = r"""async () => {
  const r = await axe.run('body', { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'], resultTypes: ['violations'] });
  const motivo = (n) => (n.any[0] ?? n.all[0] ?? n.none[0])?.message ?? '';
  return r.violations
    // O axe não sabe o que está na camada de cima nem o que muda ao rolar. Quem confere o que cobre um botão é ALCANCE.
    .map((v) => ({ ...v, nodes: v.nodes.filter((n) => !motivo(n).includes('obscured')) }))
    .filter((v) => v.nodes.length)
    .map((v) => `acessibilidade ${v.id} (${v.nodes.length}): ${v.help}. ${v.nodes[0].target} ${motivo(v.nodes[0])}`);
}"""
# Leva cada link e controle ao meio da janela e confere se o toque chega nele.
ALCANCE = r"""() => {
  const achados = [];
  const camada = document.querySelector('.balao:popover-open, dialog[open]') ?? document.querySelector('.tela:not([hidden])');
  for (const e of camada.querySelectorAll('a, button, select, summary, input[type=range], input[type=text], label')) {
    if (!e.checkVisibility() || !e.getClientRects().length) continue;
    e.scrollIntoView({ block: 'center', inline: 'center' });
    const r = e.getClientRects()[0];
    const cima = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    if (!cima || !(e.contains(cima) || cima.contains(e))) achados.push(`${e.outerHTML.slice(0, 70)} coberto por ${cima?.outerHTML.slice(0, 70)}`);
  }
  scrollTo(0, 0);
  return achados.slice(0, 2);
}"""
# Troca o endereço como um link e espera a tela nova aparecer.
ABRIR = r"""async (endereco) => {
  if (location.hash.split('?')[0] !== endereco) location.hash = endereco;
  const quadro = () => new Promise((r) => requestAnimationFrame(r));
  for (let i = 0; i < 300; i++) {
    await quadro();
    if (i > 1 && document.querySelector('.tela:not([hidden]) h1') && !document.querySelector('.tela:not([hidden]) .carregando')) break;
  }
  return location.hash.split('?')[0];
}"""
LINKS = "() => [...document.querySelectorAll('.tela:not([hidden]) a[href^=\"#\"]')].map((a) => a.getAttribute('href'))"


class Silencioso(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_: Any) -> None:
        pass


class Percurso:
    """Um navegador aberto em uma visão, com a lista do que já foi visto e do que quebrou."""

    def __init__(self, navegador: Any, base: str, tela: str, capturas: Path | None = None) -> None:
        self.base, self.tela, self.capturas = base, tela, capturas
        contexto = navegador.new_context(**TELAS[tela], reduced_motion="reduce", accept_downloads=True)
        contexto.grant_permissions(["clipboard-read", "clipboard-write"])
        contexto.add_init_script("window.print = () => {}")
        self.pagina = contexto.new_page()
        self.onde = ""
        self.vistos: list[str] = []
        self.links: set[str] = set()
        self.problemas: list[str] = []
        self.pagina.on("console", lambda m: self.anotar(f"console: {m.text}") if m.type in ("error", "warning") else None)
        self.pagina.on("pageerror", lambda e: self.anotar(f"erro: {e}"))
        self.pagina.on("request", lambda r: None if r.url.startswith((base, "data:", "blob:")) else self.anotar(f"pedido externo: {r.url}"))

    def anotar(self, texto: str) -> None:
        linha = f"{self.tela}, {self.onde}: {texto}"
        if linha not in self.problemas:
            self.problemas.append(linha)

    def comecar(self, endereco: str) -> None:
        self.pagina.goto(f"{self.base}{endereco}")
        self.pagina.add_script_tag(path=AXE)
        self.abrir(endereco)

    def abrir(self, endereco: str) -> None:
        self.onde = endereco
        chegou = self.pagina.evaluate(ABRIR, endereco)
        if chegou != endereco:
            self.anotar(f"o endereço levou a {chegou}")

    def examinar(self, quando: str = "", a_fundo: bool = False, menor_letra: int = 12) -> None:
        achados = self.pagina.evaluate(EXAME, menor_letra)
        if a_fundo:
            achados += self.pagina.evaluate(ACESSIBILIDADE) + self.pagina.evaluate(ALCANCE)
        for achado in achados:
            self.anotar(f"{quando}: {achado}" if quando else achado)

    def visitar(self, endereco: str) -> None:
        self.abrir(endereco)
        self.vistos.append(endereco)
        self.examinar()
        self.links |= set(self.pagina.evaluate(LINKS))

    def estranhar(self, endereco: str) -> None:
        """Endereço com valor que não existe abre assim mesmo, com o valor válido mais perto ou o de começo."""
        self.onde = endereco
        self.pagina.goto("about:blank")
        self.pagina.goto(f"{self.base}{endereco}?{ESTRANHO}")
        self.pagina.wait_for_selector(f"{ABERTA} h1")
        self.examinar("com valor estranho no endereço")

    def visiveis(self, seletor: str) -> list[Any]:
        achados = self.pagina.locator(f"{ABERTA} {seletor}")
        return [achados.nth(i) for i in range(achados.count()) if achados.nth(i).is_visible()]

    def mexer(self, endereco: str) -> None:
        """Usa cada controle da tela como a pessoa usaria, até os extremos."""
        self.abrir(endereco)
        self.examinar(a_fundo=True)
        if self.capturas:
            self.pagina.screenshot(path=self.capturas / f"{self.tela}-{re.sub(r'[^a-z0-9]+', '-', endereco).strip('-')}.png", full_page=True)
        self.baixar()
        if self.tela.startswith("computador"):
            self.estreitar()
        for i in range(len(self.visiveis(".segmento label"))):
            # Uma escolha pode mudar os campos da tela. A lista é lida de novo a cada volta.
            opcoes = self.visiveis(".segmento label")
            if i < len(opcoes):
                opcoes[i].click()
                self.examinar(f"opção {i + 1}")
        for i, lista in enumerate(self.visiveis("select")):
            for valor in lista.evaluate("s => [...s.options].map(o => o.value)"):
                lista.select_option(valor)
                self.examinar(f"lista {i + 1} em {valor!r}")
        for i, regua in enumerate(self.visiveis("input[type=range]")):
            for tecla in ("Home", "End"):
                regua.press(tecla)
                self.examinar(f"régua {i + 1} em {tecla}")
        for i, campo in enumerate(self.visiveis("input[inputmode=decimal]")):
            for valor in ("0", ENORME):
                campo.fill(valor)
                self.examinar(f"campo {i + 1} com {valor}")
        self.pagina.eval_on_selector_all(f"{ABERTA} details", "blocos => blocos.forEach((d) => { d.open = true })")
        self.examinar("tudo aberto, com valores extremos", a_fundo=True)
        self.balao()
        self.imprimir()

    def estreitar(self) -> None:
        """A mesma tela no tablet e no notebook pequeno."""
        for largura in LARGURAS:
            self.pagina.set_viewport_size({"width": largura, "height": 900})
            for achado in self.pagina.evaluate(EXAME, 12) + self.pagina.evaluate(APERTO):
                self.anotar(f"com {largura} px de largura: {achado}")
        self.pagina.set_viewport_size(TELAS[self.tela]["viewport"])

    def baixar(self) -> None:
        for botao in self.visiveis("button:has-text('Baixar'), button:has-text('agenda')"):
            with self.pagina.expect_download(timeout=5000) as espera:
                botao.click()
            texto = Path(espera.value.path()).read_text(encoding="utf-8")
            if len(texto) < 80 or re.search(r"\b(NaN|undefined|null)\b", texto):
                self.anotar(f"arquivo {espera.value.suggested_filename} vazio ou quebrado")

    def balao(self) -> None:
        """A explicação de uma palavra abre com texto e fecha com Esc."""
        palavras = self.visiveis(".palavra")
        if not palavras:
            return
        palavras[0].click()
        caixa = self.pagina.locator(".balao")
        if not caixa.is_visible() or len(caixa.inner_text().strip()) < 30:
            self.anotar("o balão de explicação não abriu")
        self.examinar("balão aberto", a_fundo=True)
        self.pagina.keyboard.press("Escape")
        if caixa.is_visible():
            self.anotar("o balão de explicação não fechou")

    def imprimir(self) -> None:
        self.pagina.emulate_media(media="print")
        self.pagina.set_viewport_size(FOLHA_A4)
        self.examinar("na folha impressa", menor_letra=10)
        if self.onde.startswith("#executivo/resumo"):
            folhas = len(re.findall(rb"/Type\s*/Page\b", self.pagina.pdf(prefer_css_page_size=True)))
            if folhas != 1:
                self.anotar(f"a folha da reunião saiu em {folhas} páginas")
        self.pagina.emulate_media(media="null")
        self.pagina.set_viewport_size(TELAS[self.tela]["viewport"])

    def procurar(self) -> None:
        """A busca abre pela tecla, acha um contrato sem acento e leva até ele."""
        self.onde = "busca"
        self.pagina.keyboard.press("/")
        self.pagina.wait_for_selector(".busca[open]")
        self.pagina.keyboard.type("automovel")
        self.pagina.wait_for_selector("#achado-0")
        self.examinar(a_fundo=True)
        self.pagina.keyboard.press("Enter")
        self.pagina.wait_for_selector(".busca", state="detached")
        if self.pagina.evaluate("location.hash") != "#contratos/seguro/automovel":
            self.anotar("a busca por automovel não levou ao contrato")

    def voltar(self) -> None:
        """O botão de voltar do navegador fecha a busca e o balão, que cobririam a tela anterior."""
        for camada in (".balao", ".busca"):
            self.abrir("#newsletter/normas")
            self.abrir("#newsletter/calendario")
            self.onde = f"botão de voltar com {camada}"
            if camada == ".balao":
                self.visiveis(".selo")[0].click()
            else:
                self.pagina.keyboard.press("/")
            self.pagina.wait_for_selector(camada, state="visible")
            self.pagina.go_back()
            self.pagina.wait_for_selector("#tela-newsletter-normas:not([hidden]) h1")
            if self.pagina.locator(camada).is_visible():
                self.anotar("continuou aberta por cima da tela anterior")

    def fechar(self) -> None:
        self.pagina.context.close()


def visoes_do_menu(navegador: Any, base: str) -> dict[str, list[str]]:
    """Clica em cada visão do menu, sem recarregar, e devolve o endereço de cada aba."""
    p = Percurso(navegador, base, "computador-claro")
    p.comecar("#newsletter/edicao")
    menu = p.pagina.locator(".trilho .principal > li > a")
    abas: dict[str, list[str]] = {}
    for i in range(menu.count()):
        menu.nth(i).click()
        p.pagina.wait_for_selector(f"{ABERTA} h1")
        enderecos = p.pagina.eval_on_selector_all(".secoes a", "links => links.map((a) => a.getAttribute('href'))")
        abas[enderecos[0].split("/")[0][1:]] = enderecos
    p.fechar()
    return abas


def percorrer(navegador: Any, base: str, capturas: Path | None, tela: str, abas: list[str]) -> Percurso:
    """Uma visão inteira: as abas, tudo o que elas abrem e os controles de cada tipo de tela."""
    p = Percurso(navegador, base, tela, capturas)
    p.comecar(abas[0])
    fila = list(abas)
    while fila:
        endereco = fila.pop(0)
        if endereco in p.vistos:
            continue
        p.visitar(endereco)
        fila += sorted(x for x in p.links if x.startswith(f"{abas[0].split('/')[0]}/") and x not in p.vistos and x not in fila)
    for aba in abas:
        primeiro = next((x for x in p.vistos if x.startswith(f"{aba}/")), None)
        for endereco in filter(None, (aba, primeiro)):
            p.comecar(endereco)
            p.mexer(endereco)
    if tela == "computador-claro":
        for aba in abas:
            p.estranhar(aba)
    if abas[0].startswith("#newsletter"):
        p.comecar(abas[0])
        p.procurar()
        p.voltar()
    p.fechar()
    return p


def percorrer_resto(navegador: Any, base: str, tela: str, enderecos: Iterable[str]) -> Percurso:
    """Endereços citados em uma visão e que a própria visão deles não lista."""
    p = Percurso(navegador, base, tela)
    p.comecar("#newsletter/edicao")
    for endereco in enderecos:
        p.visitar(endereco)
    p.fechar()
    return p


def main() -> int:
    args = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    args.add_argument("--capturas", type=Path, help="pasta onde salvar uma imagem de cada aba")
    args.add_argument("--navegador", help="caminho de um Chrome ou Chromium já instalado")
    args.add_argument("--visao", help="confere só uma visão, como contratos")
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
    base = f"http://127.0.0.1:{servidor.server_port}/"

    def com_navegador(tarefa: Callable[[Any], Any]) -> Any:
        with sync_playwright() as p:
            navegador = p.chromium.launch(executable_path=op.navegador)
            try:
                return tarefa(navegador)
            finally:
                navegador.close()

    menu = com_navegador(lambda n: visoes_do_menu(n, base))
    if op.visao:
        menu = {op.visao: menu[op.visao]}
    with ThreadPoolExecutor(min(6, os.cpu_count() or 2)) as fila:
        percursos = list(fila.map(lambda t: com_navegador(lambda n: percorrer(n, base, op.capturas, *t)), [(tela, abas) for abas in menu.values() for tela in TELAS]))
        for tela in () if op.visao else TELAS:
            da_tela = [p for p in percursos if p.tela == tela]
            faltam = {x for p in da_tela for x in p.links} - {x for p in da_tela for x in p.vistos}
            percursos.append(com_navegador(lambda n, t=tela, f=sorted(faltam): percorrer_resto(n, base, t, f)))
    servidor.shutdown()
    problemas = [x for p in percursos for x in p.problemas]
    enderecos = {x for p in percursos for x in p.vistos}
    print(f"{len(enderecos)} endereços em {sum(map(len, menu.values()))} telas de {len(menu)} visões, no computador e no celular, {len(problemas)} problemas")
    print("\n".join(f" - {x}" for x in problemas) or "OK: nenhum problema em tela.")
    return 1 if problemas else 0


if __name__ == "__main__":
    sys.exit(main())
