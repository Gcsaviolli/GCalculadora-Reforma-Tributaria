"""Motor Python: casos feitos à mão, arredondamento, partidas dobradas e limites de cada regra."""
from __future__ import annotations

import itertools
import json
from pathlib import Path
from typing import Any

import pytest

from motor.base import desequilibrados, r2, totais, tributo
from motor.regras import ANOS, aliquota_corretagem, aliquota_do_servico, aliquota_financeira
from motor.autonomo import CAMINHOS
from motor.registro import (
    FUNCOES, calcular_carteira, calcular_companhia, calcular_corretor, calcular_repasse, calcular_seguradora, calcular_vida, calcular_vida_corretor, comparar_autonomo, ir_do_mes, simples_nacional,
    virada_autonomo,
)
from motor.corretor import REGIMES

RAIZ = Path(__file__).resolve().parent.parent
OURO = json.loads((RAIZ / "testes/casos.json").read_text(encoding="utf-8"))
COMPANHIA = json.loads((RAIZ / "dados/companhia.json").read_text(encoding="utf-8"))
VIDAS = json.loads((RAIZ / "dados/vidas.json").read_text(encoding="utf-8"))


def achar(x: Any, campo: str) -> Any:
    """Lê "grupos.2.tributo" dentro do resultado."""
    for parte in campo.split("."):
        x = x[int(parte)] if isinstance(x, list) else x[parte]
    return x


@pytest.mark.parametrize("caso", OURO["casos"], ids=lambda c: c["id"])
def test_caso_feito_a_mao(caso: dict) -> None:
    obtido, esperado = FUNCOES[caso["funcao"]](**caso["entrada"]), caso["esperado"]
    folga = caso.get("tolerancia", OURO["tolerancia"])
    if not isinstance(esperado, dict):
        assert obtido == (esperado if esperado is None else pytest.approx(esperado, abs=1e-9))
        return
    for campo, valor in esperado.items():
        assert achar(obtido, campo) == pytest.approx(valor, abs=folga), campo


def test_toda_conta_tem_caso_feito_a_mao() -> None:
    assert {c["funcao"] for c in OURO["casos"]} == FUNCOES.keys()
    assert all(c["conta"] for c in OURO["casos"])
    assert len({c["id"] for c in OURO["casos"]}) == len(OURO["casos"])


@pytest.mark.parametrize(("valor", "esperado"), [(2.005, 2.00), (2.015, 2.02), (224.774999995, 224.77), (-2.005, -2.00), (0, 0)])
def test_metade_exata_vai_para_o_centavo_par(valor: float, esperado: float) -> None:
    assert r2(valor) == esperado


def test_aliquotas_do_artigo_233() -> None:
    assert [aliquota_financeira(a)["total"] for a in ANOS] == [0.1085, 0.1085, 0.11, 0.1115, 0.113, 0.115, 0.125]
    assert [aliquota_corretagem(a) for a in ANOS] == [0.0885, 0.0885, 0.092, 0.0955, 0.099, 0.103, 0.125]
    with pytest.raises(ValueError):
        aliquota_financeira(2034)


@pytest.mark.parametrize("regime", REGIMES)
def test_diario_do_corretor_fecha_em_todos_os_cenarios(regime: str) -> None:
    for ano, modo, iss, comissao in itertools.product((2026, *ANOS), ("fora", "dentro"), (0, 0.02, 0.05), (0.01, 3374.99, 50000, 399999.99)):
        estorno = r2(comissao * 0.1)
        x = calcular_corretor(comissao, regime, ano, iss, modo, credito_compras=comissao * 0.03, credito_pis_cofins=comissao * 0.01, estorno=estorno)
        assert x is not None
        assert desequilibrados(x["lancamentos"]) == [], (ano, modo, iss, comissao)
        assert x["carga"] >= 0 and x["total_pago"] == r2(x["valor"] + x["destaque"])
        if modo == "dentro":
            assert x["total_pago"] == r2(comissao - estorno)


@pytest.mark.parametrize("regime", REGIMES)
def test_comissao_devolvida_e_comissao_que_nao_entrou(regime: str) -> None:
    """O tributo acompanha o que ficou. O resto da conta é o de quem recebeu só essa parte."""
    for ano, modo in itertools.product((2026, 2027, 2033), ("fora", "dentro")):
        com, sem = (calcular_corretor(c, regime, ano, modo=modo, estorno=e) for c, e in ((50_000, 1_234.56), (48_765.44, 0)))
        iguais = com.keys() - {"estorno", "lancamentos"}
        assert {k: com[k] for k in iguais} == {k: sem[k] for k in iguais}


def test_corretor_pessoa_fisica_paga_com_qualquer_receita() -> None:
    """A dispensa por receita baixa só vale para ocupação da lista do MEI, e a corretagem não está nela."""
    for comissao in (100, 3374.99, 3375, 13500):
        assert calcular_corretor(comissao, "pf", 2026)["destaque"] == 0
        assert calcular_corretor(comissao, "pf", 2027, 0)["destaque"] == tributo(comissao, 0.0885)
        assert calcular_corretor(comissao, "pf", 2027)["credito_cliente"] == calcular_corretor(comissao, "presumido", 2027)["credito_cliente"]


@pytest.mark.parametrize(("ano", "modo", "iss"), list(itertools.product((2026, 2027), ("fora", "dentro"), (0.02, 0.05))))
def test_a_comissao_do_autonomo_se_divide_sem_sobrar_nem_faltar(ano: int, modo: str, iss: float) -> None:
    for comissao, contador in itertools.product((1500, 8000, 60_000), (0, 300)):
        caminhos = comparar_autonomo(comissao, ano, iss, modo, contador=contador)
        assert list(caminhos) == list(CAMINHOS)
        assert (caminhos["hibrido"] is None) == (ano == 2026)
        for x in filter(None, caminhos.values()):
            assert r2(sum(x[k] for k in ("iss", "da_nota", "ir", "inss", "contador", "sobra"))) == comissao, x["caminho"]
            assert x["ir"] == r2(x["ir_da_pessoa"] + x["irpj"] + x["csll"] + x["ir_do_lucro"]), x["caminho"]
            if modo == "dentro":
                assert x["pago_pela_companhia"] == comissao, x["caminho"]


def test_servico_fora_da_corretagem_paga_a_aliquota_geral() -> None:
    """Vistoria e perícia pagam 10,5%, e profissão com conselho, 30% a menos. O ISS sai da base nos dois casos."""
    for servico, aliquota in (("comum", 0.105), ("com_conselho", 0.0735)):
        assert aliquota_do_servico(servico, 2027)[0] == aliquota
        for modo, iss in itertools.product(("fora", "dentro"), (0.02, 0.05)):
            caminhos = comparar_autonomo(3000, 2027, iss, modo, servico=servico)
            assert caminhos["simples"] is None and caminhos["hibrido"] is None
            x = caminhos["pf"]
            assert r2(sum(x[k] for k in ("iss", "da_nota", "ir", "inss", "contador", "sobra"))) == 3000
            assert x["ibs_cbs"] == pytest.approx(x["valor_da_nota"] * (1 - iss) * aliquota, abs=0.01)
        nota = calcular_corretor(1000, "pf", servico=servico)
        assert r2(nota["cbs"] + nota["ibs"]) == nota["destaque"] == r2(950 * aliquota)
    # Até fevereiro nada muda, seja qual for o serviço.
    assert comparar_autonomo(3000, 2026, servico="comum")["pf"] == comparar_autonomo(3000, 2026)["pf"]


@pytest.mark.parametrize("comissao", [1000, 5000, 5400, 6000, 7400, 12_000, 40_000])
def test_a_companhia_desconta_o_ir_sem_tirar_o_iss(comissao: float) -> None:
    com, sem = (comparar_autonomo(comissao, 2027, iss) for iss in (0.05, 0.0))
    assert com["pf"]["ir"] == sem["pf"]["ir"]
    assert sem["pf"]["ir_que_volta"] == 0
    assert 0 <= com["pf"]["ir_que_volta"] <= com["pf"]["ir"]
    assert all(com[c]["ir_que_volta"] == 0 for c in ("simples", "hibrido", "presumido"))


def test_ir_do_mes_segue_a_tabela_e_a_reducao() -> None:
    assert [ir_do_mes(x)["imposto"] for x in (1621, 3036, 5000)] == [0, 0, 0]
    # Acima de R$ 7.350 não há redução. A curva não tem degrau nem cai quando a renda sobe.
    assert ir_do_mes(7350.01)["reducao"] == 0
    valores = [ir_do_mes(x)["imposto"] for x in range(1000, 12_000, 50)]
    assert valores == sorted(valores)
    assert max(b - a for a, b in itertools.pairwise(valores)) < 25


def test_virada_e_a_primeira_comissao_em_que_o_outro_caminho_ganha() -> None:
    v = virada_autonomo(2027, contador=300)
    antes, depois = (comparar_autonomo(x, 2027, contador=300) for x in (v - 1, v))
    assert antes["simples"]["sobra"] <= antes["pf"]["sobra"] and depois["simples"]["sobra"] > depois["pf"]["sobra"]
    assert virada_autonomo(2026, de="pf", para="hibrido") is None


@pytest.mark.parametrize("entrada", [{"ano": 2028}, {"pro_labore": -1}, {"contador": -1}, {"modo": "meio"}, {"servico": "outro"}])
def test_comparacao_do_autonomo_recusa_entrada_invalida(entrada: dict) -> None:
    with pytest.raises(ValueError):
        comparar_autonomo(5000, **entrada)


def test_simples_respeita_o_teto_e_separa_ibs_e_cbs() -> None:
    assert simples_nacional(4_800_000.01, 2027) is None
    assert simples_nacional(600_000, 2026)["aliquota_ibs_cbs"] == 0
    assert simples_nacional(600_000, 2027)["aliquota_ibs_cbs"] > 0


@pytest.mark.parametrize("entrada", [{"comissao": 0}, {"comissao": 100, "aliquota_iss": 0.06}, {"comissao": 100, "regime": "mei"}, {"comissao": 100, "modo": "meio"}, {"comissao": 100, "estorno": 100}, {"comissao": 100, "estorno": -1}, {"comissao": 100, "servico": "comum"}, {"comissao": 100, "regime": "pf", "ano": 2028, "servico": "comum"}])
def test_corretor_recusa_entrada_invalida(entrada: dict) -> None:
    with pytest.raises(ValueError):
        calcular_corretor(**entrada)


def test_cem_reais_de_sinistro_ou_comissao_deduzem_10_85() -> None:
    base = calcular_seguradora(1000, 500, comissoes=200)["tributo"]
    assert r2(base - calcular_seguradora(1000, 600, comissoes=200)["tributo"]) == 10.85
    assert r2(base - calcular_seguradora(1000, 500, comissoes=300)["tributo"]) == 10.85
    assert calcular_seguradora(1000, 0, 500, comissoes=200)["tributo"] == r2(base + 54.25)


@pytest.mark.parametrize("frente", ["seguradora", "resseguradora"])
def test_vida_soma_as_etapas_e_fecha_o_diario(frente: str) -> None:
    for p in VIDAS[frente]:
        etapas = [{"ano": e["ano"], "movimentos": e["movimentos"]} for e in p["etapas"]]
        x = calcular_vida(frente, p["perfil"], etapas, p.get("iof", 0), p.get("margem_estimada"))
        assert x["etapas"][-1]["acumulado_hoje"] == x["hoje"] and x["etapas"][-1]["acumulado_novo"] == x["liquido"], p["id"]
        assert x["liquido"] == r2(x["novo"] - x["credito"]) and x["diferenca"] == r2(x["liquido"] - x["hoje"]), p["id"]
        for e in x["etapas"]:
            assert desequilibrados(e["lancamentos"]) == [], p["id"]


def test_diferenca_da_estimativa_fica_na_conta_estimada() -> None:
    """Automóvel, feito à mão: 90,27 cobrados menos 103,08 aferidos deixam 12,81 a recuperar nas estimativas seguintes."""
    p = next(x for x in VIDAS["seguradora"] if x["id"] == "automovel")
    x = calcular_vida("seguradora", p["perfil"], p["etapas"], p["iof"], p["margem_estimada"])
    itens = [y for e in x["etapas"] for y in e["lancamentos"]]
    saldo = {k: r2(sum(v for y in itens for c, v in y["creditos"] if c == k) - sum(v for y in itens for c, v in y["debitos"] if c == k)) for k in ("estimado", "recolher")}
    assert saldo == {"estimado": -12.81, "recolher": 103.08}
    assert x["ajuste_da_estimativa"] == -12.81


@pytest.mark.parametrize("etapas", [[{"ano": 2027, "movimentos": [["inexistente", 10]]}], [{"ano": 2034, "movimentos": [["premio", 10]]}]])
def test_vida_recusa_movimento_e_ano_que_nao_existem(etapas: list) -> None:
    with pytest.raises((ValueError, KeyError)):
        calcular_vida("seguradora", "sem_credito", etapas)


def test_comissao_devolvida_desfaz_o_tributo() -> None:
    x = calcular_vida_corretor([{"ano": 2027, "movimentos": [1000]}, {"ano": 2028, "movimentos": [-1000]}], "presumido", 50000)
    assert (x["comissao"], x["hoje"], x["novo"], x["diferenca"]) == (0, 0, 0, 0)


def test_seguradora_transporta_margem_negativa() -> None:
    x = calcular_seguradora(premios=100, sinistros_sem_credito=300)
    assert (x["base"], x["tributo"], x["base_negativa_a_transportar"]) == (0, 0, 200)


def test_verticais_fecham_o_diario() -> None:
    entradas = {
        "calcular_seguradora": {"premios": 1e6, "sinistros_sem_credito": 4e5, "sinistros_com_credito": 8e4, "salvados": 1e4, "comissoes": 1.8e5, "restituicoes": 5e3, "cosseguro_cedido": 2e4, "resseguro_cedido": 4e4, "recuperacao_resseguro": 1.5e4, "rendimento_reservas": 6e4},
        "calcular_resseguradora": {"premios_aceitos": 5e5, "retrocessao": 1.2e5, "sinistros": 2.1e5, "comissoes": 6e4},
    }
    for nome, entrada in entradas.items():
        x = FUNCOES[nome](**entrada, compras_pagas=33333.33)
        debito, credito = totais(x["lancamentos"])
        assert debito == credito > 0, nome
        assert desequilibrados(x["lancamentos"]) == [], nome


def test_tributo_usa_aliquota_com_seis_casas() -> None:
    assert tributo(950, 0.0875) == 83.12


@pytest.mark.parametrize(("pj", "credita"), list(itertools.product((0, 0.35, 1), (0, 0.6, 1))))
def test_companhia_fecha_com_qualquer_carteira(pj: float, credita: float) -> None:
    for ano, risco in itertools.product((2027, 2029, 2033), (0.5, 1, 2)):
        clientes = {"participacao_pj": pj, "pj_com_credito": credita, "indenizacao_pj": risco, "comissao_pj": 0.85}
        x = calcular_companhia(COMPANHIA["contas"], **clientes, **COMPANHIA["premissas"], ano=ano)
        a, grupos = x["apuracao"], x["carteira"]["grupos"]
        assert x["hoje"]["diferenca_do_balanco"] == x["nova"]["diferenca_do_balanco"] == 0
        assert x["inicio"]["passivo"]["patrimonio"] > 0
        # A soma dos clientes é a base da companhia. O tributo de cada um arredonda em separado.
        assert r2(sum(g["base"] for g in grupos)) == a["margem"]
        assert sum(g["tributo"] for g in grupos) == pytest.approx(a["tributo"], abs=0.02)
        # A diferença de lucro é PIS e Cofins que saem da despesa mais o crédito tomado, menos o IR.
        ganho = (a["pis_cofins_hoje"] + a["credito_compras"]) * (1 - COMPANHIA["premissas"]["ir_efetivo"])
        assert x["nova"]["dre"]["lucro"] - x["hoje"]["dre"]["lucro"] == pytest.approx(ganho, abs=0.02)


def test_quanto_mais_cliente_credita_maior_o_tributo_e_o_credito_concedido() -> None:
    x = [calcular_companhia(COMPANHIA["contas"], pj_com_credito=c) for c in (0, 0.5, 1)]
    assert x[0]["carteira"]["credito_concedido"] == 0
    assert x[0]["apuracao"]["tributo"] < x[1]["apuracao"]["tributo"] < x[2]["apuracao"]["tributo"]
    assert x[1]["carteira"]["credito_concedido"] < x[2]["carteira"]["credito_concedido"]


@pytest.mark.parametrize(("ano", "credita"), list(itertools.product((2027, 2033), (0, 0.6, 1))))
def test_repasse_vai_do_premio_cheio_ate_o_lucro_de_hoje(ano: int, credita: float) -> None:
    outros = {**COMPANHIA["premissas"], **COMPANHIA["clientes"], "pj_com_credito": credita, "ano": ano}
    x = [calcular_repasse(COMPANHIA["contas"], r, **outros) for r in (0, 0.5, 1)]
    cheio = calcular_companhia(COMPANHIA["contas"], **outros)
    assert x[0]["companhia"] == cheio
    assert 0 < x[0]["reducao_limite"] < 0.1
    assert x[2]["companhia"]["nova"]["dre"]["lucro"] == pytest.approx(cheio["hoje"]["dre"]["lucro"], abs=1)
    for r in x:
        c = r["companhia"]
        # O lado de hoje não depende do preço novo, e o balanço fecha nos dois.
        assert c["hoje"] == cheio["hoje"] and c["inicio"] == cheio["inicio"]
        assert c["nova"]["diferenca_do_balanco"] == 0
    # Mais repasse, mais ganho para o cliente e menos para a companhia.
    assert x[0]["ganho_dos_clientes"] < x[1]["ganho_dos_clientes"] < x[2]["ganho_dos_clientes"]
    assert x[0]["ganho_da_companhia"] > x[1]["ganho_da_companhia"] > x[2]["ganho_da_companhia"]


def test_repasse_recusa_valor_fora_do_intervalo() -> None:
    for r in (-0.1, 1.1):
        with pytest.raises(ValueError):
            calcular_repasse(COMPANHIA["contas"], r)


@pytest.mark.parametrize("entrada", [{"participacao_pj": 1.1}, {"pj_com_credito": -0.1}, {"indenizacao_pj": 0}, {"comissao_pj": 0}])
def test_carteira_recusa_fator_invalido(entrada: dict) -> None:
    with pytest.raises(ValueError):
        calcular_carteira(1000, 500, 200, **entrada)
