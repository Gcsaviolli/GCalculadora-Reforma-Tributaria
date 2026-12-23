"""Catálogos: esquema, selos, fontes, referências cruzadas, estilo do texto e proteção de privado/."""
from __future__ import annotations

import copy
import json
import re
import subprocess
import sys
from collections.abc import Iterator
from datetime import date
from pathlib import Path
from typing import Any

import jsonschema
import pytest

from motor.base import desequilibrados
from motor.corretor import simples_nacional
from motor.regras import aliquota_corretagem, carregar_aliquotas, validar_aliquotas
from motor.registro import FUNCOES

RAIZ = Path(__file__).resolve().parent.parent
VERTICAIS = ("corretores", "seguradoras", "resseguradoras", "previdencia_eapc", "capitalizacao")
CATALOGOS = sorted([*RAIZ.glob("regras/**/*.json"), *RAIZ.glob("dados/**/*.json")])


def ler(caminho: str) -> Any:
    return json.loads((RAIZ / caminho).read_text(encoding="utf-8"))


GRAUS = ler("regras/graus.json")
FUNDAMENTOS = ler("regras/fundamentos.json")
IMPACTOS = ler("regras/impactos.json")
NOTICIAS = ler("dados/noticias.json")["itens"]


def textos(x: Any, caminho: str = "") -> Iterator[tuple[str, str]]:
    if isinstance(x, dict):
        for k, v in x.items():
            yield from textos(v, f"{caminho}.{k}")
    elif isinstance(x, list):
        for i, v in enumerate(x):
            yield from textos(v, f"{caminho}[{i}]")
    elif isinstance(x, str):
        yield caminho, x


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
    for i in IMPACTOS:
        assert set(i["graus"] + i["grau_efeito"]) <= GRAUS.keys(), i["id"]
        assert i["vertical"] in VERTICAIS, i["id"]


def test_o_que_vem_de_fora_tem_link() -> None:
    for f in FUNDAMENTOS:
        assert GRAUS[f["grau"]]["selo"] == "dourado" or f["fontes"], f["id"]
    for item in [*FUNDAMENTOS, *IMPACTOS, *NOTICIAS]:
        for fonte in item["fontes"]:
            assert re.match(r"https?://", fonte["url"]) and fonte["nome"], item["id"]


def test_ids_unicos_e_citados_na_pagina_existem() -> None:
    for lista in (FUNDAMENTOS, IMPACTOS, NOTICIAS):
        ids = [x["id"] for x in lista]
        assert len(ids) == len(set(ids))
    fontes = "\n".join(p.read_text(encoding="utf-8") for p in (RAIZ / "painel/src").rglob("*.tsx"))
    blocos = re.findall(r"ids=\{\[(.*?)\]\}", fontes, re.S)
    citados = {i for b in blocos for i in re.findall(r"'([a-z0-9-]+)'", b)} - {"real", "pf", "simples", "hibrido", "presumido", "novo"}
    assert len(citados) > 30
    assert citados <= {f["id"] for f in FUNDAMENTOS}, citados - {f["id"] for f in FUNDAMENTOS}


def telas_da_pagina() -> set[str]:
    """Os endereços visao/aba que existem, lidos de rotas.ts. As três frentes menores usam a mesma lista de abas."""
    codigo = (RAIZ / "painel/src/comum/rotas.ts").read_text(encoding="utf-8")
    comuns = re.findall(r"\['([a-z-]+)', '", codigo[: codigo.index("export const VISOES")])
    visoes = codigo[codigo.index("export const VISOES") : codigo.index("export type VisaoId")]
    telas: set[str] = set()
    for bloco in re.split(r"\bid: ", visoes)[1:]:
        visao = re.match(r"'([a-z]+)'", bloco)
        assert visao
        abas = comuns if "abas: DEMAIS" in bloco else re.findall(r"\['([a-z-]+)', '", bloco)
        telas |= {f"{visao[1]}/{aba}" for aba in abas} or {visao[1]}
    return telas


def test_noticias_tem_data_aba_e_vertical_validas() -> None:
    telas = telas_da_pagina()
    assert len(telas) > 30
    for n in NOTICIAS:
        date.fromisoformat(n["data"] if len(n["data"]) == 10 else f"{n['data']}-01")
        assert n["grau"] in GRAUS and set(n["verticais"]) <= set(VERTICAIS), n["id"]
        assert n["selo"] == GRAUS[n["grau"]]["selo"], n["id"]
        assert n["aba"] is None or n["aba"] in telas, n["id"]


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
            100 * regras["regime_financeiro"]["cronograma"]["2027"]["total"],
            contido(aliquota_corretagem(2027) * (1 - iss)),
            100 * corretora["aliquota_ibs_cbs"],
            contido(regras["aliquota_geral"]["total"]),
        )
    }
    escritos = {v for _, t in textos(ler("regras/creditos.json")) for v in re.findall(r"R\$ (\d+,\d\d)", t)}
    assert escritos == permitidos


def test_glossario_sem_termo_repetido_e_com_destino() -> None:
    termos = ler("regras/glossario.json")
    assert len({g["termo"] for g in termos}) == len(termos) >= 40
    telas = telas_da_pagina()
    for g in termos:
        assert g["ver"] in telas and g["explicacao"].endswith("."), g["termo"]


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


def test_contas_usadas_pelo_motor_estao_no_plano() -> None:
    from motor.registro import calcular_corretor, calcular_seguradora

    plano = ler("regras/contas.json")
    for regime, ano in (("simples", 2026), ("hibrido", 2027), ("presumido", 2027), ("real", 2026)):
        for x in calcular_corretor(1000, regime, ano, credito_compras=10, credito_pis_cofins=5)["lancamentos"]:
            assert {c for c, _ in x["debitos"] + x["creditos"]} <= plano["corretor"].keys(), (regime, ano)
    for x in calcular_seguradora(1000, 100, compras_pagas=50)["lancamentos"]:
        assert {c for c, _ in x["debitos"] + x["creditos"]} <= plano["demais_verticais"].keys()


def test_demonstracoes_da_gcs_seguradora_fecham() -> None:
    d = ler("dados/gcs/seguradora.json")
    linha = lambda tabela, codigo: next(r["v"] for r in d[tabela] if r["i"] == codigo)  # noqa: E731
    for ativo, passivo in zip(linha("ativo", 1039), linha("passivo", 1600)):
        assert ativo == pytest.approx(passivo, abs=1)
    partes = [linha("dre", c) for c in (4027, 11232, 11237, 6202, 11238, 4069, 4070, 6322, 4081, 4080, 4083)]
    for j, lucro in enumerate(linha("dre", 518)):
        assert sum(p[j] for p in partes) == pytest.approx(lucro, abs=1)


def test_lancamentos_da_gcs_seguradora_fecham_e_usam_o_plano() -> None:
    d = ler("dados/gcs/lancamentos_seguradora.json")
    for exercicio in d["ex"]:
        for x in exercicio["l"]:
            assert sum(v for _, v in x["d"]) == pytest.approx(sum(v for _, v in x["c"]), abs=1), (exercicio["id"], x["e"])
            assert {c for c, _ in x["d"] + x["c"]} <= d["contas"].keys(), (exercicio["id"], x["e"])


def test_balancos_da_gcs_corretora_fecham() -> None:
    d = ler("dados/gcs/corretora.json")["lucro_real"]
    assert d["ativo"][-1]["v"] == d["passivo"][-1]["v"]


def test_exemplos_avisam_que_sao_ficticios() -> None:
    for arquivo in RAIZ.glob("dados/gcs/*.json"):
        d = json.loads(arquivo.read_text(encoding="utf-8"))
        assert d["selo"] == "dourado" and "fictícias" in d["aviso"], arquivo.name


def test_exemplos_gerados_batem_com_as_premissas() -> None:
    x = subprocess.run([sys.executable, "ferramentas/gerar_exemplos.py", "--conferir"], cwd=RAIZ, capture_output=True, text=True)
    assert x.returncode == 0, x.stdout + x.stderr


def test_cada_ramo_tem_uma_apolice_de_exemplo() -> None:
    ramos = [r["codigo"] for r in ler("dados/ramos.json")["ramos"]]
    assert sorted(ramos) == sorted(p["ramo"] for p in ler("dados/produtos.json")["produtos"])
    assert len(set(ramos)) == len(ramos)


def test_exemplos_das_outras_frentes() -> None:
    d = ler("dados/exemplos.json")
    assert {x["tipo"] for x in d["resseguradoras"]} == {"local", "admitida", "eventual"}
    assert sum(x["parte"] for x in d["mistura_da_corretora"]) == pytest.approx(1)
    motores = {"resseguradoras": "calcular_resseguradora", "previdencia_eapc": "calcular_previdencia", "capitalizacao": "calcular_capitalizacao"}
    for frente, motor in motores.items():
        assert len({x["id"] for x in d[frente]}) == len(d[frente]) >= 8, frente
        for x in d[frente]:
            entrada = {k: v for k, v in x.items() if k not in ("id", "nome", "contexto")}
            assert desequilibrados(FUNCOES[motor](**entrada)["lancamentos"]) == [], (frente, x["id"])


def test_allowlist_de_fontes_esta_completa() -> None:
    ids = {f["id"] for f in ler("dados/fontes.json")["fontes"]}
    assert {
        "susep_noticias", "susep_gt_rt", "dou_inlabs", "cvm_noticias", "rfb_noticias", "fazenda_hub_rt",
        "planalto_lc214", "cgibs_portal", "cfc_portal", "rfb_github_rtc", "cnseg_noticias", "tribunais_stf_stj",
    } <= ids


def test_privado_nunca_e_versionado() -> None:
    assert "privado/" in (RAIZ / ".gitignore").read_text(encoding="utf-8")
    assert (RAIZ / "ferramentas/ganchos/pre-commit").exists()
    versionados = subprocess.run(["git", "ls-files", "privado"], cwd=RAIZ, capture_output=True, text=True, check=True).stdout
    assert versionados == ""
