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
    FUNCOES, calcular_carteira, calcular_companhia, calcular_corretor, calcular_reajuste, calcular_seguradora, calcular_vida, calcular_vida_corretor, comparar_autonomo, dere_do_ano, dere_do_mes,
    fechar_base, ir_do_mes, rendimento_apurado, simples_nacional, valor_apurado, virada_autonomo,
)
from motor.corretor import REGIMES
from motor.dere import carregar_dere

RAIZ = Path(__file__).resolve().parent.parent
OURO = json.loads((RAIZ / "testes/casos.json").read_text(encoding="utf-8"))
COMPANHIA = json.loads((RAIZ / "dados/companhia.json").read_text(encoding="utf-8"))
RITMO = json.loads((RAIZ / "dados/dere.json").read_text(encoding="utf-8"))
VIDAS = json.loads((RAIZ / "dados/vidas.json").read_text(encoding="utf-8"))
# A parte do rendimento que cobre provisões sai das aplicações da DeRE. O valor da companhia serve para conferir.
PREMISSAS = {k: v for k, v in COMPANHIA["premissas"].items() if k != "fracao_do_rendimento"}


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


def test_cem_reais_de_sinistro_ou_comissao_reduzem_9_79() -> None:
    """O total recebido já está fechado, então a dedução também é dividida por 1,1085."""
    base = calcular_seguradora(1000, sinistros_sem_credito=500, comissoes=200)["tributo"]
    assert r2(base - calcular_seguradora(1000, sinistros_sem_credito=600, comissoes=200)["tributo"]) == 9.79
    assert r2(base - calcular_seguradora(1000, sinistros_sem_credito=500, comissoes=300)["tributo"]) == 9.79
    assert calcular_seguradora(1000, sinistros_com_credito=500, comissoes=200)["tributo"] == calcular_seguradora(1000, comissoes=200)["tributo"]


def test_emitir_muda_so_a_regra_de_hoje_e_receber_so_a_nova() -> None:
    """O ponto central da norma: PIS e Cofins pela competência, IBS e CBS pelo caixa."""
    mes = calcular_seguradora(1000, premios_emitidos=1000, aumento_ppng=600)
    emitiu_mais = calcular_seguradora(1000, premios_emitidos=1500, aumento_ppng=600)
    recebeu_mais = calcular_seguradora(1500, premios_emitidos=1000, aumento_ppng=600)
    assert emitiu_mais["tributo"] == mes["tributo"] and emitiu_mais["hoje"]["tributo"] == r2(mes["hoje"]["tributo"] + 23.25)
    assert recebeu_mais["hoje"] == mes["hoje"] and recebeu_mais["tributo"] == fechar_base(1500, 0)["tributo"] > mes["tributo"]


def test_base_negativa_so_abate_o_mesmo_grupo() -> None:
    """Sinistro de quem não toma crédito não reduz o tributo do contrato de empresa, nem no mês nem depois."""
    x = calcular_seguradora(1000, parte_com_credito=0.4, sinistros_sem_credito=900)
    assert x["sem_credito"]["tributo"] == 0 and x["sem_credito"]["negativa_cbs"] == r2(300 / 1.1085)
    assert x["tributo"] == x["com_credito"]["tributo"] == fechar_base(400, 0)["tributo"]
    seguinte = calcular_seguradora(1000, parte_com_credito=0.4, base_negativa_anterior=x["sem_credito"]["negativa_cbs"])
    assert seguinte["com_credito"]["tributo"] == x["com_credito"]["tributo"]
    assert seguinte["sem_credito"]["apurada_cbs"] == pytest.approx(300 / 1.1085, abs=0.01)


@pytest.mark.parametrize("frente", ["seguradora", "resseguradora"])
def test_vida_soma_as_etapas_e_fecha_o_diario(frente: str) -> None:
    for p in VIDAS[frente]:
        x = calcular_vida(frente, p["perfil"], p["etapas"], p.get("iof", 0), p.get("margem_estimada", 1.0))
        assert x["etapas"][-1]["acumulado_hoje"] == x["hoje"] and x["etapas"][-1]["acumulado_novo"] == x["liquido"], p["id"]
        assert x["liquido"] == r2(x["novo"] - x["credito"]) and x["diferenca"] == r2(x["liquido"] - x["hoje"]), p["id"]
        itens = [y for e in x["etapas"] for y in e["lancamentos"]]
        assert desequilibrados(itens) == [], p["id"]
        saldo = saldos_do_diario(itens)
        assert saldo["recolher" if x["novo"] else "ppng"] == -x["novo"], p["id"]
        assert saldo.get("estimado", 0) == -x["ajuste_da_estimativa"], p["id"]


@pytest.mark.parametrize("frente", ["seguradora", "resseguradora"])
def test_no_fim_do_contrato_todo_o_premio_foi_ganho(frente: str) -> None:
    """A vigência de cada exemplo precisa fechar: o que entrou, menos o que voltou, vira prêmio ganho, e a provisão zera."""
    for p in VIDAS[frente]:
        x = calcular_vida(frente, p["perfil"], p["etapas"], p.get("iof", 0), p.get("margem_estimada", 1.0))
        ganho = r2(sum(m["valor"] for e in x["etapas"] for m in e["movimentos"] if m["classe"] == "vigencia"))
        assert ganho == x["entradas"], p["id"]
        assert saldos_do_diario([y for e in x["etapas"] for y in e["lancamentos"]])["ppng"] == 0, p["id"]


def saldos_do_diario(itens: list[dict]) -> dict[str, float]:
    """Saldo de cada conta. Devedor é positivo."""
    saldos: dict[str, float] = {}
    for x in itens:
        for sinal, lado in ((1, "debitos"), (-1, "creditos")):
            for conta, valor in x[lado]:
                saldos[conta] = r2(saldos.get(conta, 0) + sinal * valor)
    return saldos


def test_diferenca_da_estimativa_fica_na_conta_estimada() -> None:
    """Automóvel, feito à mão: 81,44 estimados menos 93,00 aferidos deixam 11,56 a cobrir nas estimativas seguintes."""
    p = next(x for x in VIDAS["seguradora"] if x["id"] == "automovel")
    x = calcular_vida("seguradora", p["perfil"], p["etapas"], p["iof"], p["margem_estimada"])
    saldo = saldos_do_diario([y for e in x["etapas"] for y in e["lancamentos"]])
    assert (saldo["estimado"], saldo["recolher"], x["ajuste_da_estimativa"]) == (11.56, -93.0, -11.56)


@pytest.mark.parametrize("etapas", [[{"ano": 2027, "movimentos": [["inexistente", 10]]}], [{"ano": 2034, "movimentos": [["premio", 10]]}]])
def test_vida_recusa_movimento_e_ano_que_nao_existem(etapas: list) -> None:
    with pytest.raises((ValueError, KeyError)):
        calcular_vida("seguradora", "sem_credito", etapas)


def test_comissao_devolvida_desfaz_o_tributo() -> None:
    x = calcular_vida_corretor([{"ano": 2027, "movimentos": [1000]}, {"ano": 2028, "movimentos": [-1000]}], "presumido", 50000)
    assert (x["comissao"], x["hoje"], x["novo"], x["diferenca"]) == (0, 0, 0, 0)


def test_vida_recusa_vigencia_impossivel() -> None:
    with pytest.raises(ValueError):
        calcular_vida("seguradora", "sem_credito", [{"ano": 2027, "corrido": [5, 4], "movimentos": [["premio", 10]]}])


def test_resseguradora_fecha_o_diario() -> None:
    x = FUNCOES["calcular_resseguradora"](premios_aceitos=5e5, retrocessao=1.2e5, sinistros=2.1e5, comissoes=6e4, compras_pagas=33333.33)
    debito, credito = totais(x["lancamentos"])
    assert debito == credito > 0
    assert desequilibrados(x["lancamentos"]) == []


@pytest.mark.parametrize(("lado", "debito", "credito", "ajustes", "esperado"), [("D", 100_000, 0, (15_000, 0), 85_000), ("C", 100, 150, (0, 20), 130)])
def test_valor_apurado_repete_os_exemplos_do_manual(lado: str, debito: float, credito: float, ajustes: tuple[float, float], esperado: float) -> None:
    assert valor_apurado(lado, debito, credito, *ajustes) == esperado


@pytest.mark.parametrize("entrada", [("X", 1, 1), ("D", 10, 0, 11), ("C", 0, 10, 0, 11), ("C", 0, 10, -1)])
def test_valor_apurado_recusa_ajuste_maior_que_o_movimento(entrada: tuple) -> None:
    with pytest.raises(ValueError):
        valor_apurado(*entrada)


@pytest.mark.parametrize(("ganho", "cobertura", "carteira", "esperado"), [(5000, 41, 52, 3942.31), (13_200, 79, 110, 9480), (1000, 0, 30, 0)])
def test_rendimento_conta_so_o_tempo_em_que_cobriu_provisoes(ganho: float, cobertura: int, carteira: int, esperado: float) -> None:
    assert rendimento_apurado(0, ganho, cobertura, carteira) == esperado
    with pytest.raises(ValueError):
        rendimento_apurado(0, ganho, carteira + 1, carteira)


@pytest.fixture(scope="module", params=[False, True], ids=["ano-cheio", "primeiro-ano"])
def ano_da_dere(request: pytest.FixtureRequest) -> dict:
    return dere_do_ano(COMPANHIA["contas"], RITMO, **COMPANHIA["clientes"], fracao_regular=COMPANHIA["premissas"]["fracao_regular"], transicao=request.param)


def test_cada_mes_da_dere_fecha_em_partidas_dobradas(ano_da_dere: dict) -> None:
    for x in ano_da_dere["meses"]:
        debito, credito = totais(x["lancamentos"])
        assert debito == credito > 0 and desequilibrados(x["lancamentos"]) == [], x["mes"]
        assert r2(sum(c["debito"] for c in x["balancete"])) == r2(sum(c["credito"] for c in x["balancete"])) == debito, x["mes"]
        assert r2(sum(x["saldos"].values())) == r2(sum(x["saldos_iniciais"].values())) == 0, x["mes"]
        assert {c["conta"]: c["saldo_final"] for c in x["balancete"] if c["saldo_final"]} == x["saldos"], x["mes"]


def test_os_doze_meses_somam_o_ano_da_companhia(ano_da_dere: dict) -> None:
    c, meses = COMPANHIA["contas"], ano_da_dere["meses"]

    def soma(ler: Any) -> float:
        return r2(sum(ler(x["fatos"][g]) for x in meses for g in ("sem", "com")))

    assert soma(lambda f: f["emitido"] - f["cancelado"] - f["restituido"]) == c["premios_emitidos"]
    assert soma(lambda f: f["recebido"] + f["antigo"] - f["restituido"]) == r2(c["premios_emitidos"] - c["aumento_premios_a_receber"]) == ano_da_dere["total"]["recebido"]
    assert soma(lambda f: f["aumento_ppng"]) == c["aumento_ppng"]
    assert soma(lambda f: f["avisado"]) == r2(c["indenizacoes"] + c["assistencia_e_despesas"])
    assert soma(lambda f: f["avisado"] - f["pago"]) == c["aumento_sinistros_a_pagar"]
    assert soma(lambda f: f["comissao"]) == soma(lambda f: f["comissao_paga"]) == c["comissoes"]
    assert soma(lambda f: f["salvados"] + f["ressarcimentos"]) == c["salvados_e_ressarcimentos"]
    assert r2(sum(a["rendimento"] for x in meses for a in x["fatos"]["aplicacoes"])) == c["receitas_financeiras"]


def test_o_mes_de_muito_sinistro_deixa_base_negativa_so_em_um_grupo() -> None:
    meses = {x["mes"]: x for x in dere_do_ano(COMPANHIA["contas"], RITMO, **COMPANHIA["clientes"])["meses"]}
    novembro, dezembro = meses["2027-11"], meses["2027-12"]
    assert novembro["sem"]["tributo"] == 0 < novembro["com"]["tributo"]
    assert novembro["negativas"]["sem"]["cbs"] == dezembro["sem"]["usada_cbs"] > 0
    assert novembro["negativas"]["com"] == {"ibs": 0, "cbs": 0}
    # Hoje o sinistro também derruba PIS e Cofins, mas o que passa de zero se perde.
    assert novembro["hoje"]["tributo"] < 0.2 * meses["2027-10"]["hoje"]["tributo"]


def test_janeiro_recomeca_as_contas_de_resultado() -> None:
    meses = dere_do_ano(COMPANHIA["contas"], RITMO, **COMPANHIA["clientes"])["meses"]
    resultado = {c["id"] for c in carregar_dere()["contas"] if c["tipo"] in ("receita", "despesa")}
    for x in meses:
        abertas = resultado & x["saldos_iniciais"].keys()
        assert bool(abertas) == (x["mes"] not in ("2027-03", "2028-01")), x["mes"]


def test_credito_que_sobra_passa_para_o_mes_seguinte() -> None:
    """Sem cliente que credita, novembro não tem débito. O crédito das compras fica no ativo e abate dezembro."""
    meses = {x["mes"]: x for x in dere_do_ano(COMPANHIA["contas"], RITMO, participacao_pj=0)["meses"]}
    novembro, dezembro = meses["2027-11"], meses["2027-12"]
    assert novembro["apuracao"]["a_recolher"] == 0 < novembro["apuracao"]["saldo_credor"] == novembro["saldos"]["recuperar"]
    assert dezembro["credito_inicial"] == novembro["apuracao"]["saldo"]
    assert dezembro["apuracao"]["credito_usado"] == r2(novembro["apuracao"]["saldo_credor"] + dezembro["apuracao"]["credito_compras"])


def test_premio_emitido_na_dere_so_muda_a_regra_de_hoje() -> None:
    """A mesma prova de caixa contra competência, agora com o balancete inteiro."""
    mes = dere_do_ano(COMPANHIA["contas"], RITMO, **COMPANHIA["clientes"])["meses"][4]
    fatos = json.loads(json.dumps(mes["fatos"]))
    fatos["sem"]["emitido"] = r2(fatos["sem"]["emitido"] * 0.01)
    x = dere_do_mes(fatos, mes["saldos_iniciais"], 2027, mes["negativas_iniciais"], mes["credito_inicial"])
    assert x["apuracao"] == mes["apuracao"] and x["hoje"]["tributo"] < mes["hoje"]["tributo"]


def test_dere_e_calculadora_do_mes_chegam_ao_mesmo_tributo() -> None:
    """Dois caminhos: um escritura, tira o balancete e lê os códigos da DeRE. O outro parte dos totais de dinheiro do mês."""
    for x in dere_do_ano(COMPANHIA["contas"], RITMO)["meses"]:
        f, s, c = x["fatos"], x["fatos"]["sem"], x["fatos"]["com"]
        recebido = s["recebido"] + c["recebido"]
        y = calcular_seguradora(
            recebido, premios_emitidos=s["emitido"] + c["emitido"] - s["cancelado"] - c["cancelado"], aumento_ppng=s["aumento_ppng"] + c["aumento_ppng"],
            parte_com_credito=c["recebido"] / recebido, sinistros_sem_credito=s["pago"], sinistros_com_credito=c["pago"], salvados=s["salvados"] + s["ressarcimentos"],
            comissoes=s["comissao_paga"] + c["comissao_paga"], restituicoes=s["restituido"] + c["restituido"], resseguro_cedido=f["resseguro"],
            # Na conta de hoje, o salvado do sinistro de quem credita também abate a indenização.
            recuperacao_resseguro=f["recuperacao"] + c["salvados"] + c["ressarcimentos"],
            rendimento_reservas=x["rendimento"], base_negativa_anterior=x["negativas_iniciais"]["sem"]["cbs"], compras_pagas=f["compras"], fracao_regular=f["fracao_regular"],
        )
        for grupo, nome in (("sem", "sem_credito"), ("com", "com_credito")):
            assert y[nome]["base_cbs"] == pytest.approx(x[grupo]["base_cbs"], abs=0.1), x["mes"]
        assert y["a_recolher"] == pytest.approx(x["apuracao"]["a_recolher"], abs=0.05), x["mes"]
        assert y["hoje"]["tributo"] == pytest.approx(x["hoje"]["tributo"], abs=0.05), x["mes"]


def test_hipoteses_da_dere_combinam_com_as_da_companhia() -> None:
    """A parte das aplicações que cobre provisões é a mesma nas duas telas, e cada conta tem código da DeRE."""
    assert sum(a["parte"] for a in RITMO["aplicacoes"]) == pytest.approx(1)
    for transicao in (False, True):
        ano = dere_do_ano(COMPANHIA["contas"], RITMO, transicao=transicao)
        assert ano["total"]["rendimento"] == r2(COMPANHIA["contas"]["receitas_financeiras"] * COMPANHIA["premissas"]["fracao_do_rendimento"])
    regra = carregar_dere()
    assert {c["codTrib"] for c in regra["contas"]} == regra["codigos"].keys()
    assert {a["conta"] for a in RITMO["aplicacoes"]} <= {c["id"] for c in regra["contas"]}


def test_tributo_usa_aliquota_com_seis_casas() -> None:
    assert tributo(950, 0.0875) == 83.12


@pytest.mark.parametrize(("pj", "credita"), list(itertools.product((0, 0.35, 1), (0, 0.6, 1))))
def test_companhia_fecha_com_qualquer_carteira(pj: float, credita: float) -> None:
    for ano, risco in itertools.product((2027, 2029, 2033), (0.5, 1, 2)):
        clientes = {"participacao_pj": pj, "pj_com_credito": credita, "indenizacao_pj": risco, "comissao_pj": 0.85}
        x = calcular_companhia(COMPANHIA["contas"], RITMO, **clientes, **PREMISSAS, ano=ano)
        a, grupos = x["apuracao"], x["carteira"]["grupos"]
        assert x["hoje"]["diferenca_do_balanco"] == x["nova"]["diferenca_do_balanco"] == 0
        assert x["inicio"]["passivo"]["patrimonio"] > 0
        # A soma dos clientes é o tributo da companhia. O mês com base negativa se compensa dentro do ano.
        assert sum(g["tributo"] for g in grupos) == pytest.approx(a["tributo"], abs=1)
        # O lucro muda só pelo tributo que passa pelo resultado, menos o IR. O IOF não entra.
        muda = (x["hoje"]["tributo_no_resultado"] - x["nova"]["tributo_no_resultado"]) * (1 - COMPANHIA["premissas"]["ir_efetivo"])
        assert x["nova"]["dre"]["lucro"] - x["hoje"]["dre"]["lucro"] == pytest.approx(muda, abs=0.02)
        assert r2(x["nova"]["tributo_no_resultado"] + x["nova"]["tributo_na_provisao"]) == a["liquido"]


def test_com_o_mesmo_premio_o_tributo_da_seguradora_sobe() -> None:
    """A seguradora de exemplo paga mais na regra nova. O IOF que acaba é do cliente e não entra nessa comparação."""
    x = calcular_companhia(COMPANHIA["contas"], RITMO, **COMPANHIA["clientes"], **PREMISSAS)
    a = x["apuracao"]
    assert a["liquido"] > a["pis_cofins_hoje"] and x["nova"]["dre"]["lucro"] < x["hoje"]["dre"]["lucro"]
    sem_iof = calcular_companhia(COMPANHIA["contas"], RITMO, **COMPANHIA["clientes"], **{**PREMISSAS, "iof": 0})
    assert sem_iof["hoje"] == x["hoje"] and sem_iof["nova"] == x["nova"]


def test_pis_e_cofins_do_ano_seguem_o_premio_ganho() -> None:
    """(453,03 emitidos − 63,79 da provisão − 3,55 de resseguro − 153,93 de sinistro) × 4,65%, em milhões."""
    c = COMPANHIA["contas"]
    pago = c["indenizacoes"] + c["assistencia_e_despesas"] - c["aumento_sinistros_a_pagar"] - c["salvados_e_ressarcimentos"] - c["recuperacao_resseguro"]
    base = c["premios_emitidos"] - c["aumento_ppng"] - c["resseguro_cedido"] - pago
    assert calcular_companhia(COMPANHIA["contas"], RITMO)["apuracao"]["pis_cofins_hoje"] == pytest.approx(base * 0.0465, abs=0.1)


def test_quanto_mais_cliente_credita_maior_o_tributo_e_o_credito_concedido() -> None:
    x = [calcular_companhia(COMPANHIA["contas"], RITMO, pj_com_credito=c) for c in (0, 0.5, 1)]
    assert x[0]["carteira"]["credito_concedido"] == 0
    assert x[0]["apuracao"]["tributo"] < x[1]["apuracao"]["tributo"] < x[2]["apuracao"]["tributo"]
    assert x[1]["carteira"]["credito_concedido"] < x[2]["carteira"]["credito_concedido"]


@pytest.mark.parametrize(("ano", "credita"), list(itertools.product((2027, 2033), (0, 0.6, 1))))
def test_reajuste_neutro_devolve_o_lucro_de_hoje(ano: int, credita: float) -> None:
    outros = {**PREMISSAS, **COMPANHIA["clientes"], "pj_com_credito": credita, "ano": ano}
    cheio = calcular_reajuste(COMPANHIA["contas"], RITMO, **outros)
    neutro = cheio["reajuste_neutro"]
    assert cheio["companhia"] == calcular_companhia(COMPANHIA["contas"], RITMO, **outros)
    assert 0 < neutro < 0.0738 and cheio["ganho_da_companhia"] < 0
    x = [cheio, *(calcular_reajuste(COMPANHIA["contas"], RITMO, r, **outros) for r in (neutro / 2, neutro, 0.0738))]
    assert x[2]["ganho_da_companhia"] == pytest.approx(0, abs=5)
    for r in x:
        # O lado de hoje não depende do preço novo, e o balanço fecha nos dois.
        assert r["companhia"]["hoje"] == cheio["companhia"]["hoje"] and r["companhia"]["inicio"] == cheio["companhia"]["inicio"]
        assert r["companhia"]["nova"]["diferenca_do_balanco"] == 0
    # Mais reajuste, mais lucro para a companhia e menos ganho para o cliente.
    assert [r["ganho_da_companhia"] for r in x] == sorted(r["ganho_da_companhia"] for r in x)
    assert [r["ganho_dos_clientes"] for r in x] == sorted((r["ganho_dos_clientes"] for r in x), reverse=True)


def test_reajuste_recusa_valor_fora_do_intervalo() -> None:
    for r in (-1, 1):
        with pytest.raises(ValueError):
            calcular_reajuste(COMPANHIA["contas"], RITMO, r)


@pytest.mark.parametrize("entrada", [{"participacao_pj": 1.1}, {"pj_com_credito": -0.1}, {"indenizacao_pj": 0}, {"comissao_pj": 0}])
def test_carteira_recusa_fator_invalido(entrada: dict) -> None:
    with pytest.raises(ValueError):
        calcular_carteira(1000, 500, 200, **entrada)
