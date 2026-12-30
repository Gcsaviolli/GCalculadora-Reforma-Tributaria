"""Catálogos: esquema, selos, fontes, referências cruzadas, estilo do texto e proteção de privado/."""
from __future__ import annotations

import copy
import json
import re
import subprocess
from collections.abc import Iterator
from datetime import date, timedelta
from pathlib import Path
from typing import Any

import jsonschema
import pytest

from motor.corretor import simples_nacional
from motor.regras import aliquota_corretagem, carregar_aliquotas, validar_aliquotas

RAIZ = Path(__file__).resolve().parent.parent
VERTICAIS = ("corretores", "seguradoras", "resseguradoras")
CATALOGOS = sorted([*RAIZ.glob("regras/**/*.json"), *RAIZ.glob("dados/**/*.json")])


def ler(caminho: str) -> Any:
    return json.loads((RAIZ / caminho).read_text(encoding="utf-8"))


GRAUS = ler("regras/graus.json")
FUNDAMENTOS = ler("regras/fundamentos.json")
NORMAS = ler("regras/normas.json")
MOVIMENTOS = ler("regras/movimentos.json")
VIDAS = ler("dados/vidas.json")
FRENTES = ("seguradora", "resseguradora")
MERCADO = (*FRENTES, "corretora")
NOTICIAS = ler("dados/noticias.json")["itens"]
CREDITO = ler("regras/quem_credita.json")
COLABORADOR = ler("dados/colaborador.json")
AUTONOMO = ler("dados/autonomo.json")
DERE, ANO_DA_DERE = ler("regras/dere.json"), ler("dados/dere.json")
EXECUTIVO = ler("dados/executivo.json")
#: O que a página conta para cada público. Tudo aqui cita regra, norma ou tela por identificador.
CONTEUDO = {"colaborador": COLABORADOR, "autonomo": AUTONOMO, "executivo": EXECUTIVO, "perguntas": ler("dados/perguntas.json"), "historia": ler("dados/historia.json"), "quem_credita": CREDITO}
IDS = {nome: {x["id"] for x in lista} for nome, lista in (("regras", FUNDAMENTOS), ("normas", NORMAS), ("noticias", NOTICIAS))}


def textos(x: Any, caminho: str = "") -> Iterator[tuple[str, str]]:
    if isinstance(x, dict):
        for k, v in x.items():
            yield from textos(v, f"{caminho}.{k}")
    elif isinstance(x, list):
        for i, v in enumerate(x):
            yield from textos(v, f"{caminho}[{i}]")
    elif isinstance(x, str):
        yield caminho, x


def citados(x: Any, *chaves: str) -> Iterator[str]:
    """Os identificadores guardados nas chaves pedidas, em qualquer nível."""
    if isinstance(x, dict):
        for k, v in x.items():
            if k in chaves and v:
                yield from [v] if isinstance(v, str) else v
            else:
                yield from citados(v, *chaves)
    elif isinstance(x, list):
        for v in x:
            yield from citados(v, *chaves)


def codigo_da_pagina() -> str:
    arquivos = [p for p in (RAIZ / "painel/src").rglob("*.ts*") if ".test." not in p.name]
    return "\n".join(p.read_text(encoding="utf-8") for p in arquivos)


@pytest.mark.parametrize("vertical", VERTICAIS)
def test_regra_da_vertical_segue_o_esquema(vertical: str) -> None:
    dados = ler(f"regras/verticais/{vertical}.json")
    jsonschema.validate(instance=dados, schema=ler("regras/schema.json"))
    assert dados["vertical"] == vertical
    assert all(b["url"].startswith("https://") for b in dados["base_legal"])


def test_aliquotas_sao_coerentes_e_a_validacao_pega_erro() -> None:
    validar_aliquotas(carregar_aliquotas())
    for mudar in (
        lambda d: d["regime_financeiro"]["cronograma"]["2027"].update(cbs=0.10),
        lambda d: d["regime_financeiro"]["cronograma"]["2029"].update(ibs=0.01),
        lambda d: d["regime_financeiro"]["cronograma"].pop("2033"),
        lambda d: d["aliquota_geral"].update(total=0.2),
    ):
        errada = copy.deepcopy(carregar_aliquotas())
        mudar(errada)
        with pytest.raises(ValueError):
            validar_aliquotas(errada)


def test_selo_acompanha_o_grau() -> None:
    assert {g["selo"] for g in GRAUS.values()} == {"contorno", "dourado"}
    for f in FUNDAMENTOS:
        assert f["selo"] == GRAUS[f["grau"]]["selo"], f["id"]


def test_o_que_vem_de_fora_tem_link() -> None:
    for f in FUNDAMENTOS:
        assert GRAUS[f["grau"]]["selo"] == "dourado" or f["fontes"], f["id"]
    for item in [*FUNDAMENTOS, *NOTICIAS]:
        for fonte in item["fontes"]:
            assert re.match(r"https?://", fonte["url"]) and fonte["nome"], item["id"]


def test_ids_unicos_e_citados_existem() -> None:
    for lista in (FUNDAMENTOS, NORMAS, NOTICIAS):
        ids = [x["id"] for x in lista]
        assert len(ids) == len(set(ids))
    for nome, conteudo in CONTEUDO.items():
        for chaves, tipo in ((("regras", "regra"), "regras"), (("normas",), "normas"), (("noticias",), "noticias")):
            assert set(citados(conteudo, *chaves)) <= IDS[tipo], (nome, tipo)


def test_toda_regra_aparece_em_alguma_tela() -> None:
    """Regra que nenhuma tela mostra é informação perdida."""
    no_codigo = set(re.findall(r"'([a-z0-9-]+)'", codigo_da_pagina()))
    movimentos = [m for f in FRENTES for m in MOVIMENTOS[f]["movimentos"].values()]
    mostradas = no_codigo | {r for c in CONTEUDO.values() for r in citados(c, "regras", "regra")} | {r for m in movimentos for r in (m["regra"], m.get("regra_hoje"))}
    assert IDS["regras"] <= mostradas, IDS["regras"] - mostradas


def telas_da_pagina() -> set[str]:
    """Os endereços visao/aba que existem, lidos de rotas.ts."""
    codigo = (RAIZ / "painel/src/comum/rotas.ts").read_text(encoding="utf-8")
    telas: set[str] = set()
    for bloco in re.split(r"\bid: ", codigo[: codigo.index("export type VisaoId")])[1:]:
        visao = re.match(r"'([a-z]+)'", bloco)
        assert visao
        telas |= {f"{visao[1]}/{aba}" for aba in re.findall(r"\['([a-z-]+)', '", bloco)}
    return telas


#: O que pode vir depois de visao/aba, em cada tela que abre um item.
ITENS_DA_TELA: dict[str, set[str]] = {
    "newsletter/edicao": {*IDS["noticias"], *MERCADO},
    "newsletter/normas": IDS["normas"],
    "geral/credito": {p["id"] for p in CREDITO["perfis"]},
    "geral/perguntas": {t["id"] for t in ler("regras/termos.json")},
    **{f"executivo/{aba}": set(MERCADO) for aba in ("impacto", "decisoes", "resumo")},
    **{f"colaborador/{frente}": {a["id"] for a in COLABORADOR[frente]} for frente in MERCADO},
    "autonomo/caso": {p["id"] for p in AUTONOMO["perfis"]},
    "autonomo/cliente": {m["para"] for m in AUTONOMO["mensagens"]},
    "contratos/seguro": {p["id"] for p in VIDAS["seguradora"]},
    "contratos/corretagem": {p["id"] for p in VIDAS["seguradora"]},
    "contratos/resseguro": {p["id"] for p in VIDAS["resseguradora"]},
    "contratos/calcular": {*MERCADO, *(f"{f}.{p['id']}" for f in FRENTES for p in VIDAS[f])},
    "dere/mes": {m["mes"] for m in ANO_DA_DERE["meses"]},
}


def destino_existe(endereco: str) -> bool:
    """Endereço visao/aba ou visao/aba/item, com o item no catálogo certo."""
    visao, aba, *item = endereco.split("/")
    tela = f"{visao}/{aba}"
    return tela in telas_da_pagina() and (not item or (len(item) == 1 and item[0] in ITENS_DA_TELA.get(tela, ())))


def test_a_newsletter_abre_e_a_visao_geral_vem_em_seguida() -> None:
    codigo = (RAIZ / "painel/src/comum/rotas.ts").read_text(encoding="utf-8")
    assert re.findall(r"\n    id: '([a-z]+)'", codigo) == ["newsletter", "geral", "executivo", "colaborador", "autonomo", "contratos", "dere"]


def test_todo_link_leva_a_uma_tela_que_existe() -> None:
    for nome, conteudo in CONTEUDO.items():
        for tela in citados(conteudo, "tela"):
            assert destino_existe(tela), (nome, tela)
    visoes = "|".join(sorted({t.split("/")[0] for t in telas_da_pagina()}))
    escritos = set(re.findall(rf"['\"]((?:{visoes})/[a-z-]+(?:/[a-z0-9.-]+)?)['\"]", codigo_da_pagina()))
    assert len(escritos) > 20
    # O mapa de endereços antigos cita telas que já não existem, e só do lado esquerdo.
    antigos = {f"{v}/{a}" for v in ("seguradora", "resseguradora", "corretor") for a in ("vida", "companhia", "creditos", "calcular", "nota")}
    assert not [t for t in escritos - antigos if not destino_existe(t)]


def test_noticias_tem_data_aba_e_vertical_validas() -> None:
    normas = {n["id"] for n in NORMAS}
    for n in NOTICIAS:
        date.fromisoformat(n["data"] if len(n["data"]) == 10 else f"{n['data']}-01")
        assert n["grau"] in GRAUS and set(n["verticais"]) <= set(VERTICAIS), n["id"]
        assert n["selo"] == GRAUS[n["grau"]]["selo"], n["id"]
        assert n["aba"] is None or destino_existe(n["aba"]), n["id"]
        assert set(n.get("normas", [])) <= normas, n["id"]


def test_tudo_deriva_de_uma_norma_da_newsletter() -> None:
    """Norma, regra, movimento e etapa: nenhum elo pode faltar, e nenhuma norma fica sem uso."""
    regras = {f["id"]: f for f in FUNDAMENTOS}
    normas = {n["id"] for n in NORMAS}
    for f in FUNDAMENTOS:
        assert set(f["normas"]) <= normas, f["id"]
        assert f["normas"] or f["grau"] == "exemplo", f["id"]
    assert {n for f in FUNDAMENTOS for n in f["normas"]} == normas
    for n in NORMAS:
        assert re.match(r"https?://", n["url"]) and n["define"].endswith("."), n["id"]
    for frente in FRENTES:
        movimentos = MOVIMENTOS[frente]["movimentos"]
        for classe, m in movimentos.items():
            assert m["regra"] in regras and m.get("regra_hoje", m["regra"]) in regras, (frente, classe)
        for p in VIDAS[frente]:
            assert {c for e in p["etapas"] for c, _ in e["movimentos"]} <= movimentos.keys(), p["id"]


def test_cada_area_tem_o_caminho_completo() -> None:
    """Toda área diz o que muda, o que fazer e até quando, com um caso resolvido, o erro caro e as dúvidas."""
    for frente in MERCADO:
        areas = {a["id"]: a for a in COLABORADOR[frente]}
        tarefas = [t["id"] for a in areas.values() for t in a["tarefas"]]
        assert len(areas) == len(COLABORADOR[frente]) and len(tarefas) == len(set(tarefas)), frente
        for a in areas.values():
            onde = (frente, a["id"])
            assert len(a["rotina"]) >= 3 and len(a["tarefas"]) >= 4 and len(a["perguntas"]) >= 3 and len(a["exemplo"]["passos"]) >= 3, onde
            assert all(x["regras"] for x in (*a["rotina"], *a["tarefas"], *a["perguntas"], a["exemplo"], a["erro"])), onde
            assert {x["area"] for x in a["fala_com"]} <= areas.keys() - {a["id"]}, onde
        plano = EXECUTIVO[frente]
        assert plano["decisoes"] and plano["riscos"] and plano["perguntas"], frente
        assert {i for d in plano["decisoes"] for i in d["areas"]} | {x["area"] for x in (*plano["riscos"], *plano["perguntas"])} <= areas.keys(), frente


def test_prazo_escrito_e_o_da_data() -> None:
    """O marco traz o prazo em palavras. Quando existe data, o mês escrito é o dela."""
    meses = ("janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro")
    itens = [t for frente in MERCADO for a in COLABORADOR[frente] for t in a["tarefas"]]
    itens += [t for p in AUTONOMO["perfis"] for t in p["fazer"]] + [d for frente in MERCADO for d in EXECUTIVO[frente]["decisoes"]]
    for t in itens:
        assert t["marco"], t["id"]
        if t["quando"]:
            d = date.fromisoformat(t["quando"])
            # "Antes da primeira nota de março" vence em 28 de fevereiro: vale o mês da data ou o do dia seguinte.
            escritos = {f"{d:%d/%m/%Y}", *(meses[x.month - 1] for x in (d, d + timedelta(days=1)))}
            assert any(x in t["marco"] for x in escritos), (t["id"], t["marco"], t["quando"])


def test_cada_perfil_diz_se_credita_e_com_que_regra() -> None:
    assert len(CREDITO["condicoes"]) == 3
    grupos, ids = {g["id"] for g in CREDITO["grupos"]}, [p["id"] for p in CREDITO["perfis"]]
    assert len(ids) == len(set(ids)) and {p["grupo"] for p in CREDITO["perfis"]} == grupos
    for p in CREDITO["perfis"]:
        assert p["credita"] in ("sim", "nao", "depende") and p["regras"], p["id"]
        assert p["repassa"]["tipo"] in ("cheio", "parte", "nao", "depende", "nao_se_aplica"), p["id"]


def test_iss_cobre_os_municipios_dentro_dos_limites_da_lei() -> None:
    iss = ler("dados/iss.json")
    cadastro = iss["cadastro"]
    lugares = [(uf, m[0]) for uf, lista in cadastro.items() for m in lista]
    assert len(cadastro) == 27 and len(lugares) == len(set(lugares)) == 5571
    for uf, lista in cadastro.items():
        for nome, aliquota, *desde in lista:
            assert nome and (aliquota is None or 2 <= aliquota <= 5), (uf, nome)
            assert bool(desde) == (aliquota is not None) and all(date.fromisoformat(d) <= date.fromisoformat(iss["arquivo"]) for d in desde), (uf, nome)
    # A leitura da lei só entra para quem está fora do cadastro, sempre com o link e o dia da leitura.
    fora = {(uf, m[0]) for uf, lista in cadastro.items() for m in lista if m[1] is None}
    for lei in iss["leis"]:
        assert (lei["uf"], lei["nome"]) in fora and 2 <= lei["aliquota"] <= 5, lei["nome"]
        assert re.match(r"https?://", lei["url"]) and lei["norma"] and date.fromisoformat(lei["lida_em"]), lei["nome"]


def test_a_pagina_nao_se_apresenta_como_versao_de_teste() -> None:
    codigo = [*(RAIZ / "painel/src").rglob("*.tsx"), RAIZ / "painel/index.html", RAIZ / "README.md"]
    for arquivo in (*CATALOGOS, *codigo):
        assert not re.search(r"\bbeta\b|ano de teste|como teste|em teste", arquivo.read_text(encoding="utf-8"), re.I), arquivo.name


@pytest.mark.parametrize("frente", FRENTES)
def test_cada_produto_tem_comeco_meio_e_fim(frente: str) -> None:
    produtos = VIDAS[frente]
    assert len({p["id"] for p in produtos}) == len(produtos) >= 6
    for p in produtos:
        etapas, anos = p["etapas"], [e["ano"] for e in p["etapas"]]
        assert len(etapas) >= 3 and anos == sorted(anos) and anos[0] == 2027, p["id"]
        assert p["perfil"] in MOVIMENTOS[frente]["perfis"], p["id"]
        assert all(str(e["ano"]) in e["quando"] and e["titulo"] and e["texto"] for e in etapas), p["id"]
        assert all(v > 0 for e in etapas for _, v in e["movimentos"]), p["id"]
        assert not p.get("liga") or destino_existe(p["liga"]["tela"]), p["id"]
        # Toda comissão da companhia aparece no lado do corretor.
        for e in etapas:
            if frente != "resseguradora" and {"comissao", "estorno_comissao"} & {c for c, _ in e["movimentos"]}:
                assert e.get("corretor"), (p["id"], e["quando"])
        assert frente == "resseguradora" or p["para_o_corretor"].endswith("."), p["id"]


def test_aliquota_escrita_na_etapa_e_a_do_ano() -> None:
    cronograma = carregar_aliquotas()["regime_financeiro"]["cronograma"]
    do_seguro = {round(100 * x["total"], 2) for x in cronograma.values()}
    for frente in FRENTES:
        for p in VIDAS[frente]:
            for e in p["etapas"]:
                escritas = {float(v.replace(",", ".")) for v in re.findall(r"(\d+(?:,\d+)?)%", f"{e['titulo']} {e['texto']}")}
                # O texto pode comparar com outro ano, mas a alíquota do próprio ano tem de estar nele.
                assert not escritas & do_seguro or round(100 * cronograma[str(e["ano"])]["total"], 2) in escritas, (p["id"], e["quando"])


def test_exemplos_avisam_que_sao_ficticios() -> None:
    assert VIDAS["selo"] == "dourado" and "fictícias" in VIDAS["aviso"] and "inventados" in VIDAS["aviso"]


def test_companhia_avisa_a_origem_e_nao_traz_valor_exato() -> None:
    c = ler("dados/companhia.json")
    assert c["selo"] == "dourado" and "fictícia" in c["aviso"] and "fator" in c["aviso"]
    # Só valores arredondados em R$ 10 mil: um valor com centavos poderia ser o de uma demonstração publicada.
    assert all(v > 0 and v % 10_000 == 0 for v in c["contas"].values())


def test_linha_do_tempo_cobre_todos_os_anos_com_fonte() -> None:
    eventos = ler("regras/linha_do_tempo.json")["eventos"]
    assert {e["ano"] for e in eventos} == set(range(2026, 2034))
    assert [e["ano"] for e in eventos] == sorted(e["ano"] for e in eventos)
    for e in eventos:
        assert GRAUS[e["grau"]]["selo"] == "contorno" and e["fontes"], e["titulo"]
        assert all(f["url"].startswith("https://") for f in e["fontes"]), e["titulo"]


def test_linha_do_tempo_usa_as_aliquotas_da_regra() -> None:
    """Todo percentual escrito no texto precisa sair de regras/aliquotas.json."""
    d = carregar_aliquotas()["regime_financeiro"]["cronograma"]
    eventos = ler("regras/linha_do_tempo.json")["eventos"]
    for ano in (2027, 2029, 2030, 2031, 2032, 2033):
        total = f"{d[str(ano)]['total'] * 100:.2f}".replace(".", ",")
        escrito = " ".join(e["texto"] for e in eventos if e["ano"] == ano)
        assert f"{total}%" in escrito or f"{total.rstrip('0').rstrip(',')}%" in escrito, ano


def test_valores_escritos_nos_creditos_saem_das_aliquotas() -> None:
    """A tabela de créditos traz valores a cada R$ 100. Se uma alíquota mudar, o texto precisa mudar junto."""
    regras = carregar_aliquotas()
    contido = lambda t: 100 * t / (1 + t)  # noqa: E731
    iss = regras["regra_atual"]["iss_padrao"]
    corretora = simples_nacional(regras["estimativas"]["receita_anual_corretora_simples"], 2027)
    assert corretora
    permitidos = {
        f"{v:.2f}".replace(".", ",")
        for v in (
            contido(regras["regime_financeiro"]["cronograma"]["2027"]["total"]),
            contido(aliquota_corretagem(2027) * (1 - iss)),
            100 * corretora["aliquota_ibs_cbs"],
            contido(regras["aliquota_geral"]["total"]),
        )
    }
    escritos = {v for _, t in textos(ler("regras/creditos.json")) for v in re.findall(r"R\$ (\d+,\d\d)", t)}
    assert escritos == permitidos


@pytest.mark.parametrize("arquivo", CATALOGOS, ids=lambda p: str(p.relative_to(RAIZ)))
def test_texto_segue_o_estilo_combinado(arquivo: Path) -> None:
    """Sem travessão, sem ponto e vírgula e com "companhia" no texto corrido. Coleta automática fica fora."""
    dados = json.loads(arquivo.read_text(encoding="utf-8"))
    if arquivo.name == "noticias.json":
        dados = [n for n in dados["itens"] if not n["id"].startswith("auto-")]
    for caminho, texto in textos(dados):
        if re.match(r"https?://", texto) or texto in VERTICAIS:
            continue
        prosa = re.sub(r"\]\([^)]*\)", "]", texto)
        assert "—" not in prosa and ";" not in prosa, f"{caminho}: {texto}"
        assert not re.search(r"\bseguradoras\b", prosa, re.I), f"{caminho}: {texto}"


def test_plano_da_dere_usa_codigos_que_existem_e_formam_a_base_certa() -> None:
    contas, codigos, bases = DERE["contas"], DERE["codigos"], DERE["bases"]
    assert len({c["id"] for c in contas}) == len(contas) and {c["codTrib"] for c in contas} == codigos.keys()
    for codigo, c in codigos.items():
        assert re.fullmatch(r"\d{9}", codigo) and c["nome"], codigo
        assert c["regra"] is None or c["regra"] in IDS["regras"], codigo
        # O que muda a base vem da lei, e sempre com o artigo ao lado.
        assert c["dispositivo"] or c["efeito"] in ("classifica", "fora"), codigo
    efeito = {"receitas": "soma", "transicao": "transicao", "deducoes": "reduz", "aplicacoes": "aplicacao"}
    for base in bases.values():
        for campo, esperado in efeito.items():
            if base[campo]:
                assert {c["efeito"] for k, c in codigos.items() if k.startswith(base[campo])} <= {esperado, "fora"}, (base["nome"], campo)
        assert base["debito"] in {e["codigo"] for e in DERE["eventos"]}
    for c in contas:
        # Conta de um cliente só leva código da base dele.
        da_base = [b["grupo"] for b in bases.values() if any(b[k] and c["codTrib"].startswith(b[k]) for k in ("receitas", "transicao", "deducoes"))]
        assert set(da_base) <= {c["grupo"]}, c["id"]
        assert c["lado"] in ("D", "C") and c["nome"], c["id"]


def test_o_ano_da_dere_divide_as_contas_sem_sobra() -> None:
    meses, aplicacoes = ANO_DA_DERE["meses"], ANO_DA_DERE["aplicacoes"]
    assert ANO_DA_DERE["selo"] == "dourado" and [m["mes"] for m in meses] == [f"2027-{m:02}" for m in range(3, 13)] + ["2028-01", "2028-02"]
    # Dias em carteira no último dia de cada mês, de aplicações compradas no fim de 2026.
    compra = date(2026, 12, 31)
    for m in meses:
        ultimo = (date.fromisoformat(f"{m['mes']}-01") + timedelta(days=32)).replace(day=1) - timedelta(days=1)
        assert m["dias"] == (ultimo - compra).days, m["mes"]
    assert sum(a["parte"] for a in aplicacoes) == pytest.approx(1)
    contas = {c["id"] for c in DERE["contas"]}
    for a in aplicacoes:
        assert a["conta"] in contas and (not a["recebe"] or sum(a["recebe"].values()) == pytest.approx(1)), a["conta"]


def test_contas_usadas_pelo_motor_estao_no_plano() -> None:
    from motor.registro import calcular_corretor, calcular_resseguradora, calcular_vida, dere_do_ano

    plano = ler("regras/contas.json")
    for regime, ano in (("simples", 2026), ("hibrido", 2027), ("presumido", 2027), ("real", 2026)):
        for x in calcular_corretor(1000, regime, ano, credito_compras=10, credito_pis_cofins=5)["lancamentos"]:
            assert {c for c, _ in x["debitos"] + x["creditos"]} <= plano["corretor"].keys(), (regime, ano)

    # A DeRE da companhia tem o próprio plano, com o código de tributação de cada conta.
    da_dere = {c["id"] for c in DERE["contas"]}
    for m in dere_do_ano(ler("dados/companhia.json")["contas"], ANO_DA_DERE, transicao=True)["meses"]:
        assert {c for x in m["lancamentos"] for c, _ in x["debitos"] + x["creditos"]} <= da_dere, m["mes"]

    # Nas demais frentes, toda conta usada tem o código do elenco da SUSEP na coluna daquela frente.
    diarios = [("resseguradora", calcular_resseguradora(1000, 100, 100, 50, 50)["lancamentos"])]
    vidas = ler("dados/vidas.json")
    for frente in FRENTES:
        for p in vidas[frente]:
            x = calcular_vida(frente, p["perfil"], p["etapas"], p.get("iof", 0), p.get("margem_estimada", 1))
            diarios += [(frente, e["lancamentos"]) for e in x["etapas"]]
    for coluna, lancamentos in diarios:
        for chave in {c for x in lancamentos for c, _ in x["debitos"] + x["creditos"]}:
            assert plano["demais_verticais"][chave]["codigos"].get(coluna), (coluna, chave)


def test_allowlist_de_fontes_esta_completa() -> None:
    ids = {f["id"] for f in ler("dados/fontes.json")["fontes"]}
    assert {
        "susep_noticias", "susep_gt_rt", "dou_inlabs", "cvm_noticias", "rfb_noticias", "fazenda_hub_rt",
        "planalto_lc214", "cgibs_portal", "cfc_portal", "rfb_github_rtc", "cnseg_noticias",
    } == ids


def test_privado_nunca_e_versionado() -> None:
    assert "privado/" in (RAIZ / ".gitignore").read_text(encoding="utf-8")
    assert (RAIZ / "ferramentas/ganchos/pre-commit").exists()
    versionados = subprocess.run(["git", "ls-files", "privado"], cwd=RAIZ, capture_output=True, text=True, check=True).stdout
    assert versionados == ""
