"""Número escrito em texto também é conta. Cada caso resolvido e cada valor citado na prosa é refeito aqui pelo motor."""
from __future__ import annotations

import json
import re
from collections.abc import Iterator
from datetime import date, timedelta
from pathlib import Path
from typing import Any

import pytest

from motor.apuracao import calcular_seguradora, credito_de_compras
from motor.autonomo import carregar_autonomo, comparar_autonomo, virada_autonomo
from motor.base import r2, tributo
from motor.companhia import calcular_repasse
from motor.corretor import calcular_corretor, calcular_nota, simples_nacional
from motor.regras import ANOS, aliquota_corretagem, carregar_aliquotas
from motor.vida import calcular_vida

RAIZ = Path(__file__).resolve().parent.parent
FRENTE_DO_CONTRATO = ("seguradora", "resseguradora")


def ler(caminho: str) -> Any:
    return json.loads((RAIZ / caminho).read_text(encoding="utf-8"))


VIDAS = ler("dados/vidas.json")
COLABORADOR = ler("dados/colaborador.json")
CONTRATOS = {p["id"]: calcular_vida(f, p["perfil"], p["etapas"], p.get("iof", 0), p.get("margem_estimada")) for f in FRENTE_DO_CONTRATO for p in VIDAS[f]}


def movimentos(contrato: str, classe: str, campo: str = "valor") -> list[float]:
    return [abs(m[campo]) for e in CONTRATOS[contrato]["etapas"] for m in e["movimentos"] if m["classe"] == classe]


def em_reais(texto: str) -> Iterator[float]:
    """Todo valor em reais do texto: "R$ 1.234,56", "R$ 55 mil", "R$ 3,6 milhões"."""
    for numero, escala in re.findall(r"R\$ ([\d.]*\d(?:,\d+)?)( mil\b| milh)?", texto):
        yield r2(float(numero.replace(".", "").replace(",", ".")) * {"": 1, " mil": 1000, " milh": 1_000_000}[escala])


def em_porcentagem(texto: str) -> Iterator[float]:
    for numero in re.findall(r"(\d+(?:,\d+)?)%", texto):
        yield float(numero.replace(",", "."))


def textos(x: Any, caminho: str = "") -> Iterator[tuple[str, str]]:
    if isinstance(x, dict):
        for k, v in x.items():
            yield from textos(v, f"{caminho}.{k}")
    elif isinstance(x, list):
        for i, v in enumerate(x):
            yield from textos(v, f"{caminho}[{i}]")
    elif isinstance(x, str):
        yield caminho, x


# ---------- Os casos resolvidos do Colaborador, um por área. Fora os valores digitados, tudo sai do motor.

MES = calcular_seguradora(1_000_000, 400_000, 150_000, comissoes=200_000, rendimento_reservas=20_000, fracao_sem_credito=0.7, compras_pagas=110_500, fracao_regular=1)
DAS = simples_nacional(600_000, 2027)
NOTA = calcular_nota(2080, "presumido")
REGIME = {r: calcular_corretor(50_000, r, 2027) for r in ("simples", "hibrido", "presumido")}
HIBRIDO_POR_DENTRO = calcular_corretor(50_000, "hibrido", 2027, modo="dentro")
PRESTAMISTA = [calcular_corretor(v, "presumido", 2027)["destaque"] for v in (320, 186.67)]


def caso(contrato: str, *campos: str) -> list[float]:
    return [CONTRATOS[contrato][c] for c in campos]


CASOS: dict[str, tuple[list[float], list[float]]] = {
    # área: (valores dos passos, valores do fecho)
    "seguradora/fiscal": ([1_000_000, MES["rendimento_tributavel"], MES["deducoes"], MES["tributo"], MES["credito_usado"]], [MES["a_recolher"], MES["hoje"]]),
    "seguradora/contabilidade": ([*caso("responsabilidade", "cobrado"), CONTRATOS["responsabilidade"]["etapas"][2]["acumulado_novo"], *movimentos("responsabilidade", "sinistro", "novo"), *caso("responsabilidade", "novo")], caso("responsabilidade", "ajuste_da_estimativa")),
    "seguradora/financeiro": ([*caso("residencial", "cobrado"), *movimentos("residencial", "premio", "novo"), *movimentos("residencial", "comissao", "novo"), *movimentos("residencial", "rendimento", "novo")], caso("residencial", "novo", "cobrado")),
    "seguradora/produtos": (caso("garantia", "cliente_hoje", "cobrado", "cliente_novo", "novo"), []),
    "seguradora/sinistros": ([*movimentos("automovel", "premio", "novo"), *movimentos("automovel", "sinistro", "novo"), *movimentos("automovel", "salvados", "novo"), tributo(1920 - 120, 0.1085)], []),
    "seguradora/comissoes": ([*movimentos("transporte", "comissao", "novo"), *movimentos("transporte", "estorno_comissao", "novo"), tributo(2400 - 300, 0.1085)], []),
    "seguradora/comercial": ([*caso("empresarial", "cliente_hoje", "cliente_novo", "credito_do_cliente"), 8000], [r2(CONTRATOS["empresarial"]["cliente_hoje"] - 8000)]),
    "seguradora/resseguro": ([*movimentos("agricola", "resseguro", "pis_cofins"), *movimentos("agricola", "resseguro", "novo"), *movimentos("agricola", "sinistro", "novo"), *movimentos("agricola", "recuperacao", "novo")], [-CONTRATOS["agricola"]["base"]]),
    "seguradora/compras": ([110_500, credito_de_compras(110_500, 1)["total"], 104_000, r2(104_000 * DAS["aliquota_ibs_cbs"])], [100_000, r2(104_000 * (1 - DAS["aliquota_ibs_cbs"]))]),
    "seguradora/sistemas": ([*movimentos("prestamista", "premio"), *movimentos("prestamista", "comissao"), *movimentos("prestamista", "restituicao"), *movimentos("prestamista", "estorno_comissao"), *caso("prestamista", "novo")], []),
    "seguradora/juridico": ([*caso("vida-em-grupo", "cliente_hoje", "cliente_novo"), r2(CONTRATOS["vida-em-grupo"]["cliente_novo"] - CONTRATOS["vida-em-grupo"]["cliente_hoje"])], []),
    "resseguradora/contratos": ([*movimentos("quota-parte", "premio_aceito"), *movimentos("quota-parte", "retrocessao"), *caso("quota-parte", "hoje", "credito")], [CONTRATOS["quota-parte"]["hoje"], CONTRATOS["quota-parte"]["credito"], -CONTRATOS["quota-parte"]["diferenca"]]),
    "resseguradora/fiscal": ([(m := credito_de_compras(110_500, 1)["cbs"]), 1.5 * m, (s := credito_de_compras(331_500, 1)["cbs"]), 1.5 * m, s - 1.5 * m], [s]),
    "resseguradora/contabilidade": ([33_150, 33_150 - (c := credito_de_compras(33_150, 1))["total"], c["cbs"], c["ibs"]], [c["total"]]),
    "resseguradora/financeiro": ([*caso("excedente", "credito"), *caso("stop-loss", "credito"), CONTRATOS["excedente"]["credito"] + CONTRATOS["stop-loss"]["credito"]], []),
    "corretora/emissao": ([NOTA["valor"], NOTA["iss"], NOTA["cbs"], NOTA["ibs"], NOTA["total"]], [r2(NOTA["cbs"] + NOTA["ibs"])]),
    "corretora/financeiro": ([320, PRESTAMISTA[0], 186.67, PRESTAMISTA[1], r2(PRESTAMISTA[0] - PRESTAMISTA[1])], [r2(320 - 186.67), PRESTAMISTA[1]]),
    "corretora/comercial": ([*caso("empresarial", "cliente_hoje", "cliente_novo", "credito_do_cliente"), 8000, r2(NOTA["cbs"] + NOTA["ibs"])], [r2(CONTRATOS["empresarial"]["cliente_novo"] - CONTRATOS["empresarial"]["cliente_hoje"]), r2(CONTRATOS["empresarial"]["cliente_hoje"] - 8000)]),
    "corretora/gestao": ([REGIME["simples"]["guia"], REGIME["simples"]["liquido"], REGIME["hibrido"]["guia"], REGIME["hibrido"]["liquido"], HIBRIDO_POR_DENTRO["liquido"]], [r2(REGIME["hibrido"]["liquido"] - REGIME["simples"]["liquido"]), r2(REGIME["simples"]["liquido"] - HIBRIDO_POR_DENTRO["liquido"])]),
}


def test_toda_area_tem_o_caso_conferido() -> None:
    assert {f"{f}/{a['id']}" for f, areas in COLABORADOR.items() for a in areas} == CASOS.keys()


@pytest.mark.parametrize("onde", CASOS)
def test_caso_resolvido_da_area_sai_do_motor(onde: str) -> None:
    frente, area = onde.split("/")
    x = next(a for a in COLABORADOR[frente] if a["id"] == area)["exemplo"]
    passos, fecho = CASOS[onde]
    escritos = [v for p in x["passos"] if p["valor"] for v in em_reais(p["valor"])]
    assert escritos == pytest.approx(passos, abs=0.001)
    for v in fecho:
        assert any(abs(v) == pytest.approx(e, abs=0.5 if e == int(e) else 0.001) for e in em_reais(x["fim"])), (v, x["fim"])


def test_datas_do_ressarcimento() -> None:
    """Pedido em 30/09/2027: resposta em 60 ou 180 dias e depósito nos 15 dias seguintes."""
    x = next(a for a in COLABORADOR["resseguradora"] if a["id"] == "financeiro")["exemplo"]
    pedido = date(2027, 9, 30)
    for passo, dias in zip(x["passos"][-2:], (60, 180)):
        for d in (pedido + timedelta(days=dias), pedido + timedelta(days=dias + 15)):
            assert f"{d:%d/%m/%Y}" in passo["texto"], (dias, d)


# ---------- A prosa. Um valor escrito fora dos casos só pode ser limite da lei, dado do exemplo ou conta do motor.

PARAMETROS = carregar_autonomo()
HOJE = carregar_aliquotas()["regra_atual"]
IR, INSS, MINIMO = PARAMETROS["irpf"], PARAMETROS["inss"], PARAMETROS["salario_minimo"]
MIL = {iss: calcular_nota(1000, "presumido", aliquota_iss=iss) for iss in (0.02, 0.05)}
OITO = {modo: comparar_autonomo(8000, 2027, modo=modo, contador=300) for modo in ("fora", "dentro")}
COM_PRO_LABORE = comparar_autonomo(8000, 2027, pro_labore=5000, contador=300)["simples"]


def do_das(comissao: float, por_mes: float) -> float:
    """Fatia de IBS e CBS que a nota de quem está no DAS informa."""
    return r2(comissao * simples_nacional(12 * por_mes, 2027)["aliquota_ibs_cbs"])


LEI_EM_REAIS = {
    55_000,  # receita que tira da lista do MEI, LC 214, art. 26
    3_600_000, 4_800_000,  # sublimite e teto do Simples, LC 123. O primeiro também vale para o produtor rural
    IR["reducao"]["ate"], PARAMETROS["lucro"]["isento_ate"], MINIMO["2026"], MINIMO["2027"], r2(INSS["pessoa"] * INSS["teto"]),
}
#: Valores que o texto escolhe para ilustrar uma conta.
DO_EXEMPLO = {100, 300, 500, 1000, 1105, 2080, 3000, 5000, 6000, 8000, 22_100, 50_000, 110_500, 180_000}
CONTAS_DA_PROSA = {
    # companhia
    tributo(100, 0.1085), r2(100 * 0.1085 / 1.1085), tributo(1000, 0.0465), tributo(650, 0.0738), *caso("residencial", "cobrado"), *caso("garantia", "hoje", "novo"),
    *caso("vida-em-grupo", "cliente_hoje", "cliente_novo"), *caso("automovel", "cliente_hoje", "cliente_novo"),
    # compras
    *(credito_de_compras(v, 1)["total"] for v in (1105, 22_100, 110_500)), credito_de_compras(22_100, 0.8)["total"], credito_de_compras(1105, 1)["cbs"], 100_000,
    6 * credito_de_compras(110_500, 1)["total"], 2 * credito_de_compras(110_500, 1)["total"],
    # resseguradora e corretora
    1000 * HOJE["pis_cofins_importacao"] * HOJE["base_do_resseguro_no_exterior"],
    *caso("quota-parte", "hoje"), MIL[0.05]["total"], *(r2(x["cbs"] + x["ibs"]) for x in MIL.values()), calcular_nota(1000, "presumido", modo="dentro")["valor"],
    REGIME["simples"]["guia"], REGIME["presumido"]["destaque"], REGIME["presumido"]["liquido"], calcular_corretor(50_000, "presumido", 2026)["liquido"], calcular_corretor(50_000, "presumido", 2027, modo="dentro")["liquido"],
    r2(REGIME["simples"]["liquido"] - HIBRIDO_POR_DENTRO["liquido"]), r2(NOTA["cbs"] + NOTA["ibs"]), do_das(2080, 50_000),
    # autônomo
    *(calcular_corretor(3000, "pf", 2027, modo="dentro")[k] for k in ("valor", "destaque")), do_das(3000, 3000), r2(3000 * (0.2 + 0.025)),  # Lei 8.212, art. 22, III e § 1º
    virada_autonomo(2027, contador=300), virada_autonomo(2027, contador=500), virada_autonomo(2027, modo="dentro", contador=300),
    *(r2(INSS["pessoa"] * v) for v in (MINIMO["2026"], MINIMO["2027"], 5000)), OITO["fora"]["pf"]["ibs_cbs"], OITO["fora"]["pf"]["ir"], COM_PRO_LABORE["sobra"],
    *(OITO["fora"][c]["sobra"] for c in ("pf", "simples")), OITO["dentro"]["hibrido"]["sobra"], r2(OITO["fora"]["pf"]["sobra"] - OITO["dentro"]["pf"]["sobra"]),
    r2(OITO["fora"]["hibrido"]["sobra"] - OITO["fora"]["simples"]["sobra"]), r2(OITO["fora"]["simples"]["sobra"] - OITO["dentro"]["hibrido"]["sobra"]),
    calcular_corretor(8000, "simples", 2027)["guia"], calcular_corretor(8000, "hibrido", 2027)["guia"], calcular_corretor(1000, "pf", 2027, servico="comum")["destaque"],
}
PROSA = [(f"{nome}{onde}", t) for nome in ("colaborador", "autonomo", "executivo", "perguntas", "historia") for onde, t in textos(ler(f"dados/{nome}.json")) if ".exemplo" not in onde]


def test_todo_valor_em_reais_da_prosa_tem_origem() -> None:
    permitidos = {r2(v) for v in LEI_EM_REAIS | DO_EXEMPLO | CONTAS_DA_PROSA}
    sem_origem = {(onde, v) for onde, t in PROSA for v in em_reais(t) if r2(v) not in permitidos}
    assert not sem_origem
    # E o contrário: conta que o texto deixou de citar sai daqui também.
    escritos = {r2(v) for _, t in PROSA for v in em_reais(t)}
    assert {r2(v) for v in CONTAS_DA_PROSA} <= escritos, {r2(v) for v in CONTAS_DA_PROSA} - escritos


def folhas(x: Any) -> Iterator[float]:
    if isinstance(x, dict | list):
        for v in x.values() if isinstance(x, dict) else x:
            yield from folhas(v)
    elif isinstance(x, int | float) and not isinstance(x, bool):
        yield x


def test_toda_porcentagem_da_prosa_tem_origem() -> None:
    regras = carregar_aliquotas()
    da_regra = {round(100 * v, 4) for v in (*folhas(regras), *folhas(PARAMETROS)) if v <= 1}
    da_regra |= {round(100 * aliquota_corretagem(ano), 4) for ano in ANOS} | {8.75}  # 8,85% menos 0,10% de IBS
    da_regra |= {30, 7.35}  # LC 214, art. 127: 30% a menos sobre 10,5%
    da_regra |= {30, 40}  # queda do ISS em 2031 e 2032
    da_regra |= {150, 28, 2.5}  # média do ressarcimento, fator R do Simples e adicional de INSS da companhia
    da_regra |= {r2(100 * HOJE["pis_cofins_importacao"] * HOJE["base_do_resseguro_no_exterior"])}  # 1,39% do resseguro cedido ao exterior
    contratos = {round(100 * v, 4) for p in VIDAS["seguradora"] for v in (p["iof"], p["margem_estimada"])}
    cedido = {round(100 * movimentos(p, "resseguro")[0] / movimentos(p, "premio")[0]) for p in ("garantia", "agricola")}
    sem_origem = {(onde, v) for onde, t in PROSA for v in em_porcentagem(t) if v not in da_regra | contratos | cedido}
    assert not sem_origem
