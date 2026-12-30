"""Um ano da companhia inteira: a carteira por tipo de cliente, o resultado e o balanço, nas duas regras."""
from __future__ import annotations

from typing import Any

from motor.apuracao import fechar_base
from motor.base import r2, repartir, tributo
from motor.dere import dere_do_ano, partes_da_carteira

CLIENTES = (("pf", False), ("pj_sem_credito", False), ("pj_com_credito", True))
# Contas que acompanham o preço. A comissão é uma porcentagem do prêmio.
SEGUEM_O_PREMIO = ("premios_emitidos", "aumento_ppng", "aumento_premios_a_receber", "comissoes", "aumento_comissao_diferida")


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
    reajuste: float = 0.0,
) -> dict[str, Any]:
    """Divide a carteira entre pessoa física, PJ sem crédito e PJ com crédito.

    premios é o total que o cliente paga na regra nova, com IBS e CBS dentro. Hoje ele pagava esse prêmio sem o reajuste, mais o IOF.
    """
    if reajuste <= -1:
        raise ValueError("O reajuste não pode zerar o prêmio")
    partes = partes_da_carteira(participacao_pj, pj_com_credito, indenizacao_pj, comissao_pj)
    colunas = zip(repartir(premios, partes["premio"]), repartir(sinistros, partes["sinistro"]), repartir(salvados, partes["sinistro"]), repartir(comissoes, partes["comissao"]), repartir(rendimento_reservas, partes["premio"]))
    grupos = []
    for (nome, credita), (premio, sinistro, salvado, comissao, rendimento) in zip(CLIENTES, colunas):
        dedutivel = 0.0 if credita else r2(sinistro - salvado)
        margem = r2(premio - comissao - dedutivel + (0.0 if credita else rendimento))
        # Pessoa física e PJ sem crédito somam na mesma base, então a parte de cada um pode ser negativa.
        x = fechar_base(abs(margem), 0.0, ano)
        devido = x["tributo"] if margem >= 0 else -x["tributo"] + 0.0
        concedido = max(0.0, devido) if credita else 0.0
        hoje = r2(premio / (1 + reajuste))
        iof_hoje = tributo(hoje, iof)
        grupos.append({
            "grupo": nome, "premio": premio, "sinistro": sinistro, "salvados": salvado, "comissao": comissao, "rendimento": rendimento, "sinistro_dedutivel": dedutivel,
            "margem": margem, "tributo": devido, "credito_concedido": concedido, "iof_hoje": iof_hoje, "custo_hoje": r2(hoje + iof_hoje), "custo_novo": r2(premio - concedido),
        })
    return {"grupos": grupos, "credito_concedido": r2(sum(g["credito_concedido"] for g in grupos)), "iof_hoje": r2(sum(g["iof_hoje"] for g in grupos))}


def _demonstrar(c: dict[str, float], no_premio: float, na_despesa: float, credito: float, ir_efetivo: float) -> dict[str, float]:
    """Resultado do ano. Despesa aparece com sinal negativo. No premio é o tributo que sai antes da receita, e na despesa o que passa por ela."""
    d = {
        "premios_ganhos": r2(c["premios_emitidos"] - c["aumento_ppng"] - no_premio),
        "sinistros": r2(c["salvados_e_ressarcimentos"] - c["indenizacoes"] - c["assistencia_e_despesas"] - c["aumento_ibnr"]),
        "comissoes": r2(c["aumento_comissao_diferida"] - c["comissoes"]),
        "resseguro": r2(c["recuperacao_resseguro"] - c["resseguro_cedido"]),
        "outras_operacionais": -c["outras_operacionais"],
        "pessoal": -c["pessoal"],
        "compras": r2(credito - c["servicos_de_terceiros"] - c["instalacoes"] - c["publicidade"]),
        "diversas": -c["diversas"],
        "tributos": -r2(c["outros_tributos"] + na_despesa),
        "financeiro": r2(c["receitas_financeiras"] - c["despesas_financeiras"]),
    }
    antes = r2(sum(d.values()))
    ir = r2(max(0.0, antes - c["participacoes"]) * ir_efetivo)
    return {**d, "antes_do_ir": antes, "participacoes": -c["participacoes"], "ir": -ir, "lucro": r2(antes - c["participacoes"] - ir)}


def calcular_companhia(
    contas: dict[str, float],
    ritmo: dict[str, Any],
    participacao_pj: float = 0.35,
    pj_com_credito: float = 0.6,
    indenizacao_pj: float = 1.0,
    comissao_pj: float = 1.0,
    iof: float = 0.0738,
    ir_efetivo: float = 0.35,
    fracao_regular: float = 0.8,
    ano: int = 2027,
    reajuste: float = 0.0,
) -> dict[str, Any]:
    """Doze meses com as mesmas operações, nas duas regras. Na nova, a carteira inteira já entrou nela, sem parcela de transição.

    Hoje a companhia paga PIS e Cofins pela competência. Na nova, IBS e CBS saem das doze DeREs do ano, pelo caixa.
    O IOF de hoje é do cliente. Passa pela companhia e fica fora do resultado e do balanço. O prêmio é o mesmo nas duas regras, salvo o
    reajuste, que muda só a nova: 0,03 sobe em 3% o prêmio e o que acompanha o prêmio, como a comissão.
    """
    if not -1 < reajuste < 1:
        raise ValueError("O reajuste precisa ficar entre -100% e 100%")
    fatores = {"participacao_pj": participacao_pj, "pj_com_credito": pj_com_credito, "indenizacao_pj": indenizacao_pj, "comissao_pj": comissao_pj}
    c = contas
    n = {**c, **{k: r2(c[k] * (1 + reajuste)) for k in SEGUEM_O_PREMIO}} if reajuste else c
    a = dere_do_ano(n, ritmo, **fatores, fracao_regular=fracao_regular, ano=ano)["total"]
    hoje = dere_do_ano(c, ritmo, **fatores, fracao_regular=fracao_regular, ano=ano)["total"]["hoje"] if reajuste else a["hoje"]
    compras = r2(c["servicos_de_terceiros"] + c["instalacoes"] + c["publicidade"])
    pago = r2(c["indenizacoes"] + c["assistencia_e_despesas"] - c["aumento_sinistros_a_pagar"])
    carteira = calcular_carteira(a["recebido"], pago, n["comissoes"], c["salvados_e_ressarcimentos"], a["rendimento"], **fatores, iof=iof, ano=ano, reajuste=reajuste)

    def embutido(saldo: float) -> float:
        """O prêmio a receber e a provisão ficam sem o tributo, que só nasce no recebimento."""
        return r2(saldo * a["tributo"] / a["recebido"]) if a["recebido"] else 0.0

    def saldos(x: dict[str, float], fim: int, nova: bool, a_recolher: float, credor: float) -> dict[str, Any]:
        """Saldos do começo ou do fim do ano, sem as aplicações e o patrimônio."""
        a_receber, ppng = r2(x["premios_a_receber"] + fim * x["aumento_premios_a_receber"]), r2(x["ppng"] + fim * x["aumento_ppng"])
        return {
            "ativo": {
                "caixa": x["caixa"], "aplicacoes": 0.0, "premios_a_receber": r2(a_receber - embutido(a_receber)) if nova else a_receber, "creditos_de_resseguro": x["creditos_de_resseguro"],
                "tributo_a_compensar": credor, "outros_creditos": x["outros_creditos"], "salvados_em_estoque": x["salvados_em_estoque"],
                "comissao_diferida": r2(x["comissao_diferida"] + fim * x["aumento_comissao_diferida"]), "imobilizado_e_intangivel": x["imobilizado_e_intangivel"],
            },
            "passivo": {
                "contas_a_pagar": x["contas_a_pagar"], "tributos_a_recolher": a_recolher, "debitos_operacionais": x["debitos_operacionais"], "depositos": x["depositos"],
                "ppng": r2(ppng - embutido(ppng)) if nova else ppng, "sinistros_a_pagar": r2(x["sinistros_a_pagar"] + fim * x["aumento_sinistros_a_pagar"]),
                "ibnr": r2(x["ibnr"] + fim * x["aumento_ibnr"]), "outros_debitos": x["outros_debitos"],
            },
        }

    def somar(b: dict[str, Any]) -> float:
        return r2(sum(b["ativo"].values()) - sum(b["passivo"].values()))

    def guardado(x: dict[str, float], fim: int) -> float:
        """O tributo que está fora da provisão, menos o que está fora do prêmio a receber."""
        cheio, liquido = saldos(x, fim, False, 0.0, 0.0), saldos(x, fim, True, 0.0, 0.0)
        return cheio["passivo"]["ppng"] - liquido["passivo"]["ppng"] - (cheio["ativo"]["premios_a_receber"] - liquido["ativo"]["premios_a_receber"])

    inicio = saldos(c, 0, False, r2(hoje / 12), 0.0)
    inicio["ativo"]["aplicacoes"] = c["aplicacoes"]
    patrimonio = inicio["passivo"]["patrimonio"] = somar(inicio)

    def cenario(x: dict[str, float], nova: bool, devido: float, credor: float) -> dict[str, Any]:
        a_recolher = r2(devido / 12)
        antes, depois = saldos(x, 0, nova, a_recolher, 0.0), saldos(x, 1, nova, a_recolher, credor)
        # As aplicações do começo são o que falta para o mesmo patrimônio. As do fim recebem o caixa do ano.
        aplicado = r2(patrimonio - somar(antes))
        na_provisao = r2(guardado(x, 1) - guardado(x, 0)) if nova else 0.0
        no_premio = r2(a["tributo"] - na_provisao) if nova else 0.0
        dre = _demonstrar(x, no_premio, 0.0 if nova else hoje, a["credito_compras"] if nova else 0.0, ir_efetivo)
        entradas = r2(x["premios_emitidos"] - x["aumento_premios_a_receber"]) + x["salvados_e_ressarcimentos"] + x["recuperacao_resseguro"] + x["receitas_financeiras"]
        saidas = (
            pago + x["comissoes"] + x["resseguro_cedido"] + x["outras_operacionais"] + x["pessoal"] + compras + x["diversas"] + x["outros_tributos"]
            + x["despesas_financeiras"] + x["participacoes"] - dre["ir"] + x["dividendos"] + devido
        )
        depois["ativo"]["aplicacoes"] = r2(aplicado + entradas - saidas)
        depois["passivo"]["patrimonio"] = r2(patrimonio + dre["lucro"] - x["dividendos"])
        return {"dre": dre, "balanco": depois, "tributo_no_resultado": r2(no_premio - a["credito_compras"]) if nova else hoje, "tributo_na_provisao": na_provisao, "caixa_do_ano": r2(entradas - saidas), "diferenca_do_balanco": somar(depois)}

    apuracao = {**{k: v for k, v in a.items() if k != "hoje"}, "pis_cofins_hoje": hoje, "iof_hoje": carteira["iof_hoje"], "diferenca": r2(a["liquido"] - hoje)}
    return {"carteira": carteira, "apuracao": apuracao, "inicio": inicio, "hoje": cenario(c, False, hoje, 0.0), "nova": cenario(n, True, a["a_recolher"], a["saldo_credor"])}


def calcular_reajuste(contas: dict[str, float], ritmo: dict[str, Any], reajuste: float = 0.0, **outros: Any) -> dict[str, Any]:
    """O reajuste do prêmio que devolve a companhia ao lucro de hoje e o efeito do reajuste escolhido.

    O lucro sobe em linha reta com o prêmio, então dois pontos bastam para achar o reajuste neutro.
    """
    cheio = calcular_companhia(contas, ritmo, **outros)
    lucro_hoje, lucro_cheio = cheio["hoje"]["dre"]["lucro"], cheio["nova"]["dre"]["lucro"]
    subida = calcular_companhia(contas, ritmo, **outros, reajuste=0.01)["nova"]["dre"]["lucro"] - lucro_cheio
    x = calcular_companhia(contas, ritmo, **outros, reajuste=reajuste) if reajuste else cheio
    return {
        "reajuste_neutro": 0.01 * (lucro_hoje - lucro_cheio) / subida if subida > 0 else None,
        "ganho_dos_clientes": r2(sum(g["custo_hoje"] - g["custo_novo"] for g in x["carteira"]["grupos"])),
        "ganho_da_companhia": r2(x["nova"]["dre"]["lucro"] - x["hoje"]["dre"]["lucro"]), "companhia": x,
    }
