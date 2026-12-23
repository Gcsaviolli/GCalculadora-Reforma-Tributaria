"""Apuração mensal de quem paga sobre a margem ou opera com alíquota zero."""
from __future__ import annotations

from typing import Any

from motor.base import diario, lancamento, r2
from motor.regras import aliquota_financeira, carregar_aliquotas, carregar_regra_vertical


def credito_de_compras(compras_pagas: float, fracao_regular: float) -> dict[str, float]:
    """Tributo contido nas compras, à alíquota geral. O valor pago já inclui IBS e CBS."""
    g = carregar_aliquotas()["aliquota_geral"]
    pago = compras_pagas * fracao_regular
    total = r2(pago * g["total"] / (1 + g["total"]))
    ibs = r2(pago * g["ibs"] / (1 + g["total"]))
    return {"cbs": r2(total - ibs), "ibs": ibs, "total": total}


def _apurar(receitas: float, deducoes: float, ano: int, credito: dict[str, float], base_negativa: float = 0.0) -> dict[str, Any]:
    """Base, tributo e compensação. CBS só abate CBS e IBS só abate IBS quando a divisão é conhecida."""
    a = aliquota_financeira(ano)
    margem = r2(receitas - deducoes - base_negativa)
    base = max(0.0, margem)
    tributo = r2(base * a["total"])
    if a["ibs"] is None:
        cbs = ibs = None
        usado = min(tributo, credito["total"])
    else:
        ibs = r2(base * a["ibs"])
        cbs = r2(tributo - ibs)
        usado = r2(min(cbs, credito["cbs"]) + min(ibs, credito["ibs"]))
    return {
        "receitas": r2(receitas), "deducoes": r2(deducoes), "margem": margem, "base": base,
        "base_negativa_a_transportar": r2(max(0.0, -margem)), "tributo": tributo, "cbs": cbs, "ibs": ibs,
        "credito_compras": credito["total"], "credito_usado": usado,
        "a_recolher": r2(tributo - usado), "saldo_credor": r2(credito["total"] - usado),
    }


def _fechamento(a: dict[str, Any], compras: float) -> list[dict[str, Any]]:
    """Compras, compensação e recolhimento, iguais nas quatro entidades."""
    credito = a["credito_compras"]
    return [
        lancamento("Compras do mês", "O tributo da nota vira direito e não entra na despesa.", [["despesas", r2(compras - credito)], ["recuperar", credito]], [["bancos", compras]]),
        lancamento("Compensação", "Crédito abate o débito do mesmo tributo.", [["recolher", a["credito_usado"]]], [["recuperar", a["credito_usado"]]]),
        lancamento("Recolhimento", "No mês seguinte.", [["recolher", a["a_recolher"]]], [["bancos", a["a_recolher"]]]),
    ]


def _comparar(a: dict[str, Any], hoje: float, denominador: float) -> dict[str, float]:
    efeito = r2(a["tributo"] - a["credito_compras"])
    return {"hoje": hoje, "efeito_liquido": efeito, "diferenca": r2(efeito - hoje), "percentual": a["tributo"] / denominador if denominador > 0 else 0.0}


def calcular_seguradora(
    premios: float,
    sinistros_sem_credito: float,
    sinistros_com_credito: float = 0.0,
    salvados: float = 0.0,
    comissoes: float = 0.0,
    restituicoes: float = 0.0,
    cosseguro_cedido: float = 0.0,
    resseguro_cedido: float = 0.0,
    recuperacao_resseguro: float = 0.0,
    rendimento_reservas: float = 0.0,
    fracao_sem_credito: float = 1.0,
    base_negativa_anterior: float = 0.0,
    compras_pagas: float = 0.0,
    fracao_regular: float = 0.8,
    iof: float = 0.0738,
    ano: int = 2027,
) -> dict[str, Any]:
    """Art. 223 da LC 214. Um mês da companhia, pelo caixa."""
    pis_cofins = carregar_aliquotas()["regra_atual"]["pis_cofins_companhia"]
    rendimento = r2(rendimento_reservas * fracao_sem_credito)
    sinistro_dedutivel = r2(max(0.0, sinistros_sem_credito - salvados))
    deducoes = r2(sinistro_dedutivel + comissoes + restituicoes + cosseguro_cedido)
    a = _apurar(r2(premios + rendimento), deducoes, ano, credito_de_compras(compras_pagas, fracao_regular), base_negativa_anterior)
    sinistros = r2(sinistros_sem_credito + sinistros_com_credito)
    base_hoje = max(0.0, premios - restituicoes - cosseguro_cedido - resseguro_cedido - max(0.0, sinistros - salvados - recuperacao_resseguro))
    pc_hoje, iof_hoje = r2(base_hoje * pis_cofins), r2(max(0.0, premios - restituicoes) * iof)
    t = a["tributo"]
    lancs = diario([
        lancamento("Prêmios recebidos", "O tributo entra junto e fica no passivo.", [["bancos", r2(premios + t)]], [["premios", premios], ["recolher", t]]),
        lancamento("Rendimento das reservas", "Receita financeira. Só parte dela entra na base.", [["bancos", rendimento_reservas]], [["financeiro", rendimento_reservas]]),
        lancamento("Sinistros pagos", "Todos passam pelo resultado. Só deduz o de quem não toma crédito.", [["sinistros", sinistros]], [["bancos", sinistros]]),
        lancamento("Salvados vendidos", "Reduz o sinistro.", [["bancos", salvados]], [["sinistros", salvados]]),
        lancamento("Comissões pagas", "Com nota do corretor.", [["comissoes", comissoes]], [["bancos", comissoes]]),
        lancamento("Prêmios restituídos", "Cancelamento devolve prêmio.", [["premios", restituicoes]], [["bancos", restituicoes]]),
        lancamento("Cosseguro cedido", "Parte da outra companhia.", [["cedido", cosseguro_cedido]], [["bancos", cosseguro_cedido]]),
        lancamento("Resseguro, líquido", "Não deduz da base nova.", [["cedido", resseguro_cedido], ["bancos", recuperacao_resseguro]], [["bancos", resseguro_cedido], ["sinistros", recuperacao_resseguro]]),
        *_fechamento(a, compras_pagas),
    ])
    return {**a, "rendimento_tributavel": rendimento, "sinistro_dedutivel": sinistro_dedutivel, "iof_hoje": iof_hoje, "pis_cofins_hoje": pc_hoje, **_comparar(a, r2(iof_hoje + pc_hoje), premios), "lancamentos": lancs}


def calcular_resseguradora(
    premios_aceitos: float,
    retrocessao: float = 0.0,
    sinistros: float = 0.0,
    comissoes: float = 0.0,
    compras_pagas: float = 0.0,
    fracao_regular: float = 0.8,
    tipo: str = "local",
) -> dict[str, Any]:
    """Art. 223, § 4º: alíquota zero. Art. 52: o crédito das compras é mantido."""
    tipos = carregar_regra_vertical("resseguradoras")["parametros"]["tipos"]
    if tipo not in tipos:
        raise ValueError(f"Tipo de resseguradora desconhecido: {tipo}")
    cfg = tipos[tipo]
    credito = credito_de_compras(compras_pagas, fracao_regular)["total"] if cfg["credito_no_pais"] else 0.0
    retido = r2(max(0.0, premios_aceitos - retrocessao))
    hoje = r2(max(0.0, retido - sinistros) * cfg["pis_cofins"])
    lancs = diario([
        lancamento("Prêmios aceitos", "Alíquota zero, sem tributo destacado.", [["bancos", premios_aceitos]], [["premios", premios_aceitos]]),
        lancamento("Retrocessão", "Também com alíquota zero.", [["cedido", retrocessao]], [["bancos", retrocessao]]),
        lancamento("Sinistros pagos", "Parte da resseguradora.", [["sinistros", sinistros]], [["bancos", sinistros]]),
        lancamento("Comissões pagas às cedentes", "Integra o contrato de resseguro.", [["comissoes", comissoes]], [["bancos", comissoes]]),
        lancamento("Compras do mês", "O crédito fica como direito até a devolução.", [["despesas", r2(compras_pagas - credito)], ["recuperar", credito]], [["bancos", compras_pagas]]),
    ])
    return {
        "premio_retido": retido, "resultado_tecnico": r2(retido - sinistros - comissoes), "tributo": 0.0, "a_recolher": 0.0,
        "credito_compras": credito, "saldo_credor": credito, "hoje": hoje, "efeito_liquido": r2(-credito), "diferenca": r2(-credito - hoje),
        "lancamentos": lancs,
    }


def calcular_previdencia(
    contribuicoes: float,
    fracao_provisao: float = 0.98,
    encargo_fundo: float = 0.0,
    reversao_retida: float = 0.0,
    beneficios_risco: float = 0.0,
    restituicoes: float = 0.0,
    intermediacao: float = 0.0,
    compras_pagas: float = 0.0,
    fracao_regular: float = 0.8,
    modalidade: str = "vgbl",
    ano: int = 2027,
) -> dict[str, Any]:
    """Art. 224 da LC 214. O benefício de risco só deduz em previdência complementar."""
    modalidades = carregar_regra_vertical("previdencia_eapc")["parametros"]["modalidades"]
    if modalidade not in modalidades:
        raise ValueError(f"Modalidade desconhecida: {modalidade}")
    provisao = r2(contribuicoes * fracao_provisao)
    beneficio_dedutivel = 0.0 if modalidade == "vgbl" else r2(beneficios_risco)
    receitas = r2(contribuicoes + encargo_fundo + reversao_retida)
    a = _apurar(receitas, r2(provisao + beneficio_dedutivel + restituicoes + intermediacao), ano, credito_de_compras(compras_pagas, fracao_regular))
    hoje = r2(max(0.0, receitas - provisao - restituicoes) * carregar_aliquotas()["regra_atual"]["pis_cofins_companhia"])
    t = a["tributo"]
    lancs = diario([
        lancamento("Contribuições recebidas", "O tributo entra junto e fica no passivo.", [["bancos", r2(contribuicoes + t)]], [["contribuicoes", contribuicoes], ["recolher", t]]),
        lancamento("Constituição de provisão", "Reserva do participante, fora da base.", [["provisoes_resultado", provisao]], [["provisoes", provisao]]),
        lancamento("Encargo do fundo", "Taxa retida pela entidade.", [["bancos", encargo_fundo]], [["encargos", encargo_fundo]]),
        lancamento("Reversão retida", "Receita própria, dentro da base.", [["provisoes", reversao_retida]], [["reversao", reversao_retida]]),
        lancamento("Benefícios de risco pagos", "Pecúlio, pensão e invalidez.", [["beneficios", beneficios_risco]], [["bancos", beneficios_risco]]),
        lancamento("Restituições", "Valor devolvido que já tinha entrado como receita.", [["contribuicoes", restituicoes]], [["bancos", restituicoes]]),
        lancamento("Intermediação paga", "Com nota do intermediário.", [["comissoes", intermediacao]], [["bancos", intermediacao]]),
        *_fechamento(a, compras_pagas),
    ])
    return {**a, "provisao": provisao, "beneficio_dedutivel": beneficio_dedutivel, "credito_cliente": 0.0, **_comparar(a, hoje, contribuicoes), "lancamentos": lancs}


def calcular_capitalizacao(
    arrecadacao: float,
    cota_capitalizacao: float = 0.85,
    cota_sorteio: float = 0.05,
    prescricao_penalidades: float = 0.0,
    reversao_retida: float = 0.0,
    cancelamentos: float = 0.0,
    intermediacao: float = 0.0,
    compras_pagas: float = 0.0,
    fracao_regular: float = 0.8,
    cliente_com_credito: bool = False,
    ano: int = 2027,
) -> dict[str, Any]:
    """Art. 225 da LC 214."""
    if cota_capitalizacao < 0 or cota_sorteio < 0 or cota_capitalizacao + cota_sorteio > 1 + 1e-9:
        raise ValueError("As cotas não podem ser negativas nem passar de 100%")
    resgate, sorteio = r2(arrecadacao * cota_capitalizacao), r2(arrecadacao * cota_sorteio)
    provisao = r2(resgate + sorteio)
    proprias = r2(prescricao_penalidades + reversao_retida)
    receitas = r2(arrecadacao + proprias)
    a = _apurar(receitas, r2(provisao + cancelamentos + intermediacao), ano, credito_de_compras(compras_pagas, fracao_regular))
    hoje = r2(max(0.0, receitas - provisao - cancelamentos) * carregar_aliquotas()["regra_atual"]["pis_cofins_companhia"])
    t = a["tributo"]
    lancs = diario([
        lancamento("Arrecadação", "O tributo entra junto e fica no passivo.", [["bancos", r2(arrecadacao + t)]], [["contribuicoes", arrecadacao], ["recolher", t]]),
        lancamento("Provisões de resgate e de sorteio", "Fora da base.", [["provisoes_resultado", provisao]], [["provisoes", provisao]]),
        lancamento("Prescrição, penalidade e reversão", "Receita própria, dentro da base.", [["provisoes", proprias]], [["reversao", proprias]]),
        lancamento("Cancelamentos", "Valor devolvido que já tinha entrado como receita.", [["contribuicoes", cancelamentos]], [["bancos", cancelamentos]]),
        lancamento("Intermediação paga", "Com nota do intermediário.", [["comissoes", intermediacao]], [["bancos", intermediacao]]),
        *_fechamento(a, compras_pagas),
    ])
    return {**a, "resgate": resgate, "sorteio": sorteio, "provisao": provisao, "credito_cliente": t if cliente_com_credito else 0.0, **_comparar(a, hoje, arrecadacao), "lancamentos": lancs}
