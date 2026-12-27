"""Um ano da companhia inteira: a carteira por tipo de cliente, o resultado e o balanço, nas duas regras."""
from __future__ import annotations

from typing import Any

from motor.apuracao import calcular_seguradora
from motor.base import r2
from motor.regras import aliquota_financeira
from motor.vida import _com_sinal

GRUPOS = (("pf", False), ("pj_sem_credito", False), ("pj_com_credito", True))
# Contas que acompanham o preço. A comissão é uma porcentagem do prêmio.
SEGUEM_O_PREMIO = ("premios_emitidos", "aumento_ppng", "aumento_premios_a_receber", "comissoes", "aumento_comissao_diferida")


def _repartir(total: float, pesos: list[float]) -> list[float]:
    """Divide o total pelos pesos. Os centavos que sobram ficam na maior parte."""
    soma = sum(pesos)
    if soma <= 0:
        raise ValueError("Os pesos precisam somar mais que zero")
    partes = [r2(total * p / soma) for p in pesos]
    maior = pesos.index(max(pesos))
    partes[maior] = r2(total - sum(p for i, p in enumerate(partes) if i != maior))
    return partes


def calcular_carteira(
    premios: float,
    sinistros: float,
    comissoes: float,
    salvados: float = 0.0,
    rendimento_reservas: float = 0.0,
    participacao_pj: float = 0.35,
    pj_com_credito: float = 0.6,
    indenizacao_pj: float = 1.0,
    comissao_pj: float = 1.0,
    iof: float = 0.0738,
    ano: int = 2027,
) -> dict[str, Any]:
    """Divide a carteira entre pessoa física, PJ sem crédito e PJ com crédito.

    indenizacao_pj e comissao_pj comparam o cliente PJ com o PF, por real de prêmio: 1 é igual, 1,2 é 20% a mais.
    """
    if not (0 <= participacao_pj <= 1 and 0 <= pj_com_credito <= 1 and indenizacao_pj > 0 and comissao_pj > 0):
        raise ValueError("Fatores fora do intervalo")
    partes = [1 - participacao_pj, participacao_pj * (1 - pj_com_credito), participacao_pj * pj_com_credito]
    risco = [p * f for p, f in zip(partes, (1, indenizacao_pj, indenizacao_pj))]
    venda = [p * f for p, f in zip(partes, (1, comissao_pj, comissao_pj))]
    colunas = zip(_repartir(premios, partes), _repartir(sinistros, risco), _repartir(salvados, risco), _repartir(comissoes, venda), _repartir(rendimento_reservas, partes))
    aliquota = aliquota_financeira(ano)["total"]
    grupos = []
    for (nome, credita), (premio, sinistro, salvado, comissao, rendimento) in zip(GRUPOS, colunas):
        dedutivel = 0.0 if credita else r2(sinistro - salvado)
        base = r2(premio - comissao - dedutivel + (0.0 if credita else rendimento))
        tributo = _com_sinal(base, aliquota)
        concedido = max(0.0, tributo) if credita else 0.0
        iof_hoje = _com_sinal(premio, iof)
        grupos.append({
            "grupo": nome, "premio": premio, "sinistro": sinistro, "salvados": salvado, "comissao": comissao, "rendimento": rendimento,
            "sinistro_dedutivel": dedutivel, "base": base, "tributo": tributo, "credito_concedido": concedido,
            "custo_hoje": r2(premio + iof_hoje), "custo_novo": r2(premio + tributo - concedido),
        })
    return {"grupos": grupos, "credito_concedido": r2(sum(g["credito_concedido"] for g in grupos))}


def _demonstrar(c: dict[str, float], tributos: float, compras: float, ir_efetivo: float) -> dict[str, float]:
    """Resultado do ano. Despesa aparece com sinal negativo."""
    d = {
        "premios_ganhos": r2(c["premios_emitidos"] - c["aumento_ppng"]),
        "sinistros": r2(c["salvados_e_ressarcimentos"] - c["indenizacoes"] - c["assistencia_e_despesas"] - c["aumento_ibnr"]),
        "comissoes": r2(c["aumento_comissao_diferida"] - c["comissoes"]),
        "resseguro": r2(c["recuperacao_resseguro"] - c["resseguro_cedido"]),
        "outras_operacionais": -c["outras_operacionais"],
        "pessoal": -c["pessoal"],
        "compras": -compras,
        "diversas": -c["diversas"],
        "tributos": -r2(c["outros_tributos"] + tributos),
        "financeiro": r2(c["receitas_financeiras"] - c["despesas_financeiras"]),
    }
    antes = r2(sum(d.values()))
    ir = r2(max(0.0, antes - c["participacoes"]) * ir_efetivo)
    return {**d, "antes_do_ir": antes, "participacoes": -c["participacoes"], "ir": -ir, "lucro": r2(antes - c["participacoes"] - ir)}


def _balanco(c: dict[str, float], dre: dict[str, float] | None, a_recolher: float, a_compensar: float = 0.0) -> dict[str, Any]:
    """Saldos do fim do ano ou, sem resultado, os do início. As aplicações recebem o caixa do ano."""
    fim = 1 if dre else 0
    ativo = {
        "caixa": c["caixa"],
        "aplicacoes": c["aplicacoes"],
        "premios_a_receber": r2(c["premios_a_receber"] + fim * c["aumento_premios_a_receber"]),
        "creditos_de_resseguro": c["creditos_de_resseguro"],
        "tributo_a_compensar": a_compensar,
        "outros_creditos": c["outros_creditos"],
        "salvados_em_estoque": c["salvados_em_estoque"],
        "comissao_diferida": r2(c["comissao_diferida"] + fim * c["aumento_comissao_diferida"]),
        "imobilizado_e_intangivel": c["imobilizado_e_intangivel"],
    }
    passivo = {
        "contas_a_pagar": c["contas_a_pagar"],
        "tributos_a_recolher": a_recolher,
        "debitos_operacionais": c["debitos_operacionais"],
        "depositos": c["depositos"],
        "ppng": r2(c["ppng"] + fim * c["aumento_ppng"]),
        "sinistros_a_pagar": r2(c["sinistros_a_pagar"] + fim * c["aumento_sinistros_a_pagar"]),
        "ibnr": r2(c["ibnr"] + fim * c["aumento_ibnr"]),
        "outros_debitos": c["outros_debitos"],
    }
    return {"ativo": ativo, "passivo": passivo}


def calcular_companhia(
    contas: dict[str, float],
    participacao_pj: float = 0.35,
    pj_com_credito: float = 0.6,
    indenizacao_pj: float = 1.0,
    comissao_pj: float = 1.0,
    iof: float = 0.0738,
    ir_efetivo: float = 0.35,
    fracao_do_rendimento: float = 0.7,
    fracao_regular: float = 0.8,
    ano: int = 2027,
    reducao_do_premio: float = 0.0,
) -> dict[str, Any]:
    """Doze meses com as mesmas operações, pela regra de hoje e pela regra nova.

    Um doze avos do tributo do ano fica a recolher no fim. O balanço fecha pelas contas, e a diferença é devolvida para conferência.
    reducao_do_premio muda só a regra nova: 0,05 baixa em 5% o prêmio sem tributo e o que acompanha o prêmio, como a comissão.
    """
    if not -1 < reducao_do_premio < 1:
        raise ValueError("A redução do prêmio precisa ficar entre -100% e 100%")
    c = contas
    nova = {**c, **{k: r2(c[k] * (1 - reducao_do_premio)) for k in SEGUEM_O_PREMIO}} if reducao_do_premio else c
    pago = r2(c["indenizacoes"] + c["assistencia_e_despesas"] - c["aumento_sinistros_a_pagar"])
    rendimento = r2(c["receitas_financeiras"] * fracao_do_rendimento)
    compras = r2(c["servicos_de_terceiros"] + c["instalacoes"] + c["publicidade"])

    def apurar(x: dict[str, float]) -> tuple[float, dict[str, Any], dict[str, Any]]:
        recebido = r2(x["premios_emitidos"] - x["aumento_premios_a_receber"])
        carteira = calcular_carteira(recebido, pago, x["comissoes"], c["salvados_e_ressarcimentos"], rendimento, participacao_pj, pj_com_credito, indenizacao_pj, comissao_pj, iof, ano)
        sem = [g for g in carteira["grupos"] if g["grupo"] != "pj_com_credito"]
        com = carteira["grupos"][2]
        a = calcular_seguradora(
            premios=recebido, sinistros_sem_credito=r2(sum(g["sinistro"] for g in sem)), sinistros_com_credito=com["sinistro"],
            salvados=r2(sum(g["salvados"] for g in sem)), comissoes=x["comissoes"], resseguro_cedido=c["resseguro_cedido"],
            # Salvado de quem toma crédito só pesa na conta de hoje, onde reduz o sinistro como a recuperação do resseguro.
            recuperacao_resseguro=r2(c["recuperacao_resseguro"] + com["salvados"]),
            rendimento_reservas=r2(sum(g["rendimento"] for g in sem)), fracao_sem_credito=1.0,
            compras_pagas=compras, fracao_regular=fracao_regular, iof=iof, ano=ano,
        )
        return recebido, carteira, {k: v for k, v in a.items() if k != "lancamentos"}

    recebido, carteira, a = apurar(nova)
    recebido_hoje = recebido
    if nova is not c:
        # O lado de hoje continua com o prêmio cheio.
        recebido_hoje, de_hoje, h = apurar(c)
        for g, x in zip(carteira["grupos"], de_hoje["grupos"]):
            g["custo_hoje"] = x["custo_hoje"]
        a = {**a, **{k: h[k] for k in ("iof_hoje", "pis_cofins_hoje", "hoje")}, "diferenca": r2(a["efeito_liquido"] - h["hoje"])}

    inicio = _balanco(c, None, r2(a["hoje"] / 12))
    patrimonio = r2(sum(inicio["ativo"].values()) - sum(inicio["passivo"].values()))
    inicio["passivo"]["patrimonio"] = patrimonio

    def cenario(c: dict[str, float], recebido: float, na_despesa: float, compras_liquidas: float, cobrado: float, devido: float, saldo_credor: float) -> dict[str, Any]:
        dre = _demonstrar(c, na_despesa, compras_liquidas, ir_efetivo)
        a_recolher = r2(devido / 12)
        entradas = recebido + cobrado + c["salvados_e_ressarcimentos"] + c["recuperacao_resseguro"] + c["receitas_financeiras"]
        saidas = (
            pago + c["comissoes"] + c["resseguro_cedido"] + c["outras_operacionais"] + c["pessoal"] + compras + c["diversas"] + c["outros_tributos"]
            + c["despesas_financeiras"] + c["participacoes"] - dre["ir"] + c["dividendos"] + inicio["passivo"]["tributos_a_recolher"] + devido - a_recolher
        )
        b = _balanco(c, dre, a_recolher, saldo_credor)
        b["ativo"]["aplicacoes"] = r2(c["aplicacoes"] + entradas - saidas)
        b["passivo"]["patrimonio"] = r2(patrimonio + dre["lucro"] - c["dividendos"])
        return {"dre": dre, "balanco": b, "caixa_do_ano": r2(entradas - saidas), "diferenca_do_balanco": r2(sum(b["ativo"].values()) - sum(b["passivo"].values()))}

    return {
        "carteira": carteira, "apuracao": a, "inicio": inicio,
        "hoje": cenario(c, recebido_hoje, a["pis_cofins_hoje"], compras, a["iof_hoje"], a["hoje"], 0.0),
        "nova": cenario(nova, recebido, 0.0, r2(compras - a["credito_compras"]), a["tributo"], a["a_recolher"], a["saldo_credor"]),
    }


def calcular_repasse(contas: dict[str, float], repasse: float = 0.0, **outros: Any) -> dict[str, Any]:
    """Quanto do ganho da companhia vira preço menor.

    repasse 0 mantém o prêmio sem tributo. repasse 1 baixa o prêmio até o lucro voltar ao de hoje. O lucro cai em linha reta com o prêmio,
    então dois pontos bastam para achar esse limite.
    """
    if not 0 <= repasse <= 1:
        raise ValueError("O repasse precisa ficar entre 0 e 1")
    cheio = calcular_companhia(contas, **outros)
    lucro_hoje, lucro_cheio = cheio["hoje"]["dre"]["lucro"], cheio["nova"]["dre"]["lucro"]
    queda = lucro_cheio - calcular_companhia(contas, **outros, reducao_do_premio=0.01)["nova"]["dre"]["lucro"]
    limite = 0.01 * (lucro_cheio - lucro_hoje) / queda if queda > 0 else 0.0
    x = calcular_companhia(contas, **outros, reducao_do_premio=limite * repasse)
    clientes = r2(sum(g["custo_hoje"] - g["custo_novo"] for g in x["carteira"]["grupos"]))
    hoje, nova = x["hoje"]["dre"], x["nova"]["dre"]
    return {
        "reducao_limite": limite, "reducao_do_premio": limite * repasse,
        "ganho_dos_clientes": clientes, "ganho_da_companhia": r2(nova["lucro"] - hoje["lucro"]), "aumento_do_ir": r2(hoje["ir"] - nova["ir"]),
        "queda_da_comissao": r2(nova["comissoes"] - hoje["comissoes"]), "companhia": x,
    }
