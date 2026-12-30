"""Apuração do mês: a base da seguradora na DeRE, a de PIS e Cofins de hoje e a alíquota zero da resseguradora."""
from __future__ import annotations

from typing import Any

from motor.base import diario, lancamento, r2, tributo
from motor.regras import aliquota_financeira, carregar_aliquotas, carregar_regra_vertical

SEM_CREDITO = {"cbs": 0.0, "ibs": 0.0, "total": 0.0}


def credito_de_compras(compras_pagas: float, fracao_regular: float) -> dict[str, float]:
    """Tributo contido nas compras, à alíquota geral. O valor pago já inclui IBS e CBS."""
    g = carregar_aliquotas()["aliquota_geral"]
    pago = compras_pagas * fracao_regular
    total = r2(pago * g["total"] / (1 + g["total"]))
    ibs = r2(pago * g["ibs"] / (1 + g["total"]))
    return {"cbs": r2(total - ibs), "ibs": ibs, "total": total}


def fechar_base(
    receitas: float,
    deducoes: float,
    ano: int = 2027,
    transicao: float = 0.0,
    aplicacoes: float = 0.0,
    negativa_ibs: float = 0.0,
    negativa_cbs: float = 0.0,
) -> dict[str, Any]:
    """Tabela 12 do Anexo I da DeRE, códigos de base 3010 e 3020, e Decreto 12.955, art. 274.

    O valor recebido já traz o tributo, por isso a diferença é dividida por 1 mais as alíquotas. transicao é o prêmio que já pagou
    PIS e Cofins e só paga IBS. Dedução maior que a receita vira base negativa, que só abate a base dos meses seguintes.
    """
    a = aliquota_financeira(ano)
    total, ibs = a["total"], a["ibs"]
    if transicao and ibs is None:
        raise ValueError("Sem a divisão da alíquota não há como separar o prêmio que só paga IBS")
    diferenca = receitas + transicao - deducoes
    na_transicao = diferenca * transicao / (receitas + transicao) if receitas + transicao else 0.0
    bruta = diferenca - na_transicao + aplicacoes
    base_cbs = r2(bruta / (1 + total))
    base_ibs = r2(bruta / (1 + total) + na_transicao / (1 + ibs)) if transicao else base_cbs
    usada_ibs, usada_cbs = min(max(base_ibs, 0.0), negativa_ibs), min(max(base_cbs, 0.0), negativa_cbs)
    apurada_ibs, apurada_cbs = r2(max(base_ibs, 0.0) - usada_ibs), r2(max(base_cbs, 0.0) - usada_cbs)
    if ibs is None:
        cbs = metade = None
        devido = tributo(apurada_cbs, total)
    else:
        # Em 2027 e 2028 o IBS se divide ao meio entre o estado e o município.
        cbs, metade = tributo(apurada_cbs, a["cbs"]), tributo(apurada_ibs, ibs / 2)
        devido = r2(cbs + 2 * metade)
    return {
        "receitas": r2(receitas), "transicao": r2(transicao), "aplicacoes": r2(aplicacoes), "deducoes": r2(deducoes), "margem": r2(diferenca + aplicacoes),
        "base_ibs": base_ibs, "base_cbs": base_cbs, "usada_ibs": usada_ibs, "usada_cbs": usada_cbs, "apurada_ibs": apurada_ibs, "apurada_cbs": apurada_cbs,
        "cbs": cbs, "ibs_estadual": metade, "ibs_municipal": metade, "tributo": devido,
        "negativa_ibs": r2(negativa_ibs - usada_ibs + max(-base_ibs, 0.0)), "negativa_cbs": r2(negativa_cbs - usada_cbs + max(-base_cbs, 0.0)),
    }


def compensar(bases: list[dict[str, Any]], credito: dict[str, float], anterior: dict[str, float] = SEM_CREDITO) -> dict[str, Any]:
    """Apuração assistida: o débito das bases contra o crédito das compras. CBS só abate CBS e IBS só abate IBS.

    anterior é o crédito que sobrou do mês passado. O que sobra deste mês sai em "saldo", para o próximo.
    """
    devido = r2(sum(b["tributo"] for b in bases))
    tem = {k: r2(credito[k] + anterior[k]) for k in SEM_CREDITO}
    if any(b["cbs"] is None for b in bases):
        # De 2029 em diante a divisão da alíquota não saiu. Só o total faz sentido.
        cbs = ibs = None
        tem |= {"cbs": 0.0, "ibs": 0.0}
        usado = {"cbs": 0.0, "ibs": 0.0, "total": min(devido, tem["total"])}
    else:
        cbs, ibs = r2(sum(b["cbs"] for b in bases)), r2(sum(b["ibs_estadual"] + b["ibs_municipal"] for b in bases))
        usado = {"cbs": min(cbs, tem["cbs"]), "ibs": min(ibs, tem["ibs"])}
        usado["total"] = r2(usado["cbs"] + usado["ibs"])
    saldo = {k: r2(tem[k] - usado[k]) for k in SEM_CREDITO}
    return {
        "tributo": devido, "cbs": cbs, "ibs": ibs, "credito_compras": credito["total"], "credito_usado": usado["total"], "a_recolher": r2(devido - usado["total"]),
        "saldo": saldo, "saldo_credor": saldo["total"], "liquido": r2(devido - credito["total"]),
    }


def pis_cofins_do_mes(emitidos: float, aumento_ppng: float, indenizacoes: float, cedidos: float = 0.0) -> dict[str, float]:
    """IN RFB 2.121, art. 736. Pela competência: prêmio emitido, sem a parcela que foi para a provisão e sem o cedido.

    indenizacoes é o sinistro pago menos salvados, ressarcimentos e a parte do resseguro. Não foi localizada regra que leve mês negativo adiante.
    """
    base = r2(max(0.0, emitidos - aumento_ppng - cedidos - indenizacoes))
    return {
        "emitidos": r2(emitidos), "aumento_ppng": r2(aumento_ppng), "cedidos": r2(cedidos), "indenizacoes": r2(indenizacoes), "base": base,
        "tributo": tributo(base, carregar_aliquotas()["regra_atual"]["pis_cofins_companhia"]),
    }


def calcular_seguradora(
    premios_recebidos: float,
    premios_emitidos: float | None = None,
    aumento_ppng: float = 0.0,
    parte_com_credito: float = 0.0,
    sinistros_sem_credito: float = 0.0,
    sinistros_com_credito: float = 0.0,
    salvados: float = 0.0,
    comissoes: float = 0.0,
    restituicoes: float = 0.0,
    cosseguro_cedido: float = 0.0,
    resseguro_cedido: float = 0.0,
    recuperacao_resseguro: float = 0.0,
    rendimento_reservas: float = 0.0,
    base_negativa_anterior: float = 0.0,
    compras_pagas: float = 0.0,
    fracao_regular: float = 0.8,
    ano: int = 2027,
) -> dict[str, Any]:
    """Um mês da companhia nas duas regras: PIS e Cofins pela competência, IBS e CBS pelo caixa.

    premios_recebidos é o total que entrou no banco, com o tributo dentro. parte_com_credito é a fração desse prêmio que veio de segurado
    que toma crédito. Comissão, devolução e cosseguro seguem essa fração, e o salvado é o de sinistro que reduz a base.
    """
    if not 0 <= parte_com_credito <= 1:
        raise ValueError("A parte com crédito precisa ficar entre 0 e 1")
    emitidos = premios_recebidos if premios_emitidos is None else premios_emitidos
    com, comuns = r2(premios_recebidos * parte_com_credito), r2(comissoes + restituicoes + cosseguro_cedido)
    comuns_com = r2(comuns * parte_com_credito)
    rendimento = r2(rendimento_reservas * (1 - parte_com_credito)) if premios_recebidos else 0.0
    grupo_com = fechar_base(com, comuns_com, ano)
    grupo_sem = fechar_base(r2(premios_recebidos - com + salvados), r2(comuns - comuns_com + sinistros_sem_credito), ano, 0.0, rendimento, base_negativa_anterior, base_negativa_anterior)
    a = compensar([grupo_sem, grupo_com], credito_de_compras(compras_pagas, fracao_regular))
    indenizacoes = r2(sinistros_sem_credito + sinistros_com_credito - salvados - recuperacao_resseguro)
    hoje = pis_cofins_do_mes(r2(emitidos - restituicoes), aumento_ppng, indenizacoes, r2(cosseguro_cedido + resseguro_cedido))
    return {"sem_credito": grupo_sem, "com_credito": grupo_com, **a, "hoje": hoje, "diferenca": r2(a["liquido"] - hoje["tributo"])}


def importacao_no_resseguro(premio: float) -> float:
    """Lei 10.865, art. 7º, § 1º: PIS e Cofins de importação sobre 15% do prêmio cedido ao exterior. Paga quem cede."""
    regra = carregar_aliquotas()["regra_atual"]
    return tributo(r2(premio * regra["base_do_resseguro_no_exterior"]), regra["pis_cofins_importacao"])


def calcular_resseguradora(
    premios_aceitos: float,
    retrocessao: float = 0.0,
    sinistros: float = 0.0,
    comissoes: float = 0.0,
    compras_pagas: float = 0.0,
    fracao_regular: float = 0.8,
    tipo: str = "local",
    aumento_ppng: float = 0.0,
) -> dict[str, Any]:
    """Art. 223, § 4º: alíquota zero. Art. 52: o crédito das compras é mantido.

    Hoje, como na seguradora, a parte do prêmio que foi para a provisão ainda não conta (IN RFB 2.121, art. 736, III).
    importacao_hoje é o PIS e a Cofins de importação. Sai do caixa da cedente e não entra no resultado da resseguradora.
    """
    tipos = carregar_regra_vertical("resseguradoras")["parametros"]["tipos"]
    if tipo not in tipos:
        raise ValueError(f"Tipo de resseguradora desconhecido: {tipo}")
    cfg = tipos[tipo]
    credito = credito_de_compras(compras_pagas, fracao_regular)["total"] if cfg["credito_no_pais"] else 0.0
    retido = r2(max(0.0, premios_aceitos - retrocessao))
    hoje = r2(max(0.0, retido - aumento_ppng - sinistros) * cfg["pis_cofins"])
    guardado, voltou = max(0.0, aumento_ppng), max(0.0, -aumento_ppng)
    lancs = diario([
        lancamento("Prêmios aceitos", "Alíquota zero, sem tributo destacado.", [["bancos", premios_aceitos]], [["premios", premios_aceitos]]),
        lancamento("Retrocessão", "Também com alíquota zero.", [["cedido", retrocessao]], [["bancos", retrocessao]]),
        lancamento("Provisão de prêmios não ganhos", "O risco que ainda vai correr.", [["variacao_ppng", guardado], ["ppng", voltou]], [["ppng", guardado], ["variacao_ppng", voltou]]),
        lancamento("Sinistros pagos", "Parte da resseguradora.", [["sinistros", sinistros]], [["bancos", sinistros]]),
        lancamento("Comissões pagas às cedentes", "Integra o contrato de resseguro.", [["comissoes", comissoes]], [["bancos", comissoes]]),
        lancamento("Compras do mês", "O crédito fica como direito até a devolução.", [["despesas", r2(compras_pagas - credito)], ["recuperar", credito]], [["bancos", compras_pagas]]),
    ])
    return {
        "premio_retido": retido, "resultado_tecnico": r2(retido - aumento_ppng - sinistros - comissoes), "tributo": 0.0, "a_recolher": 0.0,
        "credito_compras": credito, "saldo_credor": credito, "hoje": hoje, "importacao_hoje": importacao_no_resseguro(premios_aceitos) if cfg["cedente_importa"] else 0.0,
        "efeito_liquido": r2(-credito), "diferenca": r2(-credito - hoje),
        "lancamentos": lancs,
    }
