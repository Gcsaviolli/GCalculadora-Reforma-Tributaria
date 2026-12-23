"""Contas da companhia: por ramo, por contrato, por apólice e por mês."""
from __future__ import annotations

from typing import Any

from motor.base import diario, lancamento, r2
from motor.regras import aliquota_corretagem, aliquota_financeira, carregar_aliquotas, fracao_iss
from motor.corretor import simples_nacional


def ramo_hoje(indices: list[float], iof: float, com_corretor: bool = False) -> dict[str, float]:
    """Regra atual, em fração do prêmio. indices = sinistro, aquisição, cessão, recuperação, reserva."""
    sinistro, aquisicao, cessao, recuperacao, _ = indices
    atual = carregar_aliquotas()["regra_atual"]
    pis_cofins = max(0.0, 1 - cessao - (sinistro - recuperacao)) * atual["pis_cofins_companhia"]
    iss = atual["iss_padrao"]
    corretor = max(0.0, aquisicao) * (iss + (1 - iss) * atual["pis_cofins_presumido"]) if com_corretor else 0.0
    return {"iof": iof, "pis_cofins": pis_cofins, "corretor": corretor, "total": iof + pis_cofins + corretor}


def ramo_novo(indices: list[float], ano: int = 2027, credito: bool = False, reserva: bool = True, com_corretor: bool = False) -> dict[str, float]:
    """Regra nova, em fração do prêmio. credito indica segurado que recupera o tributo."""
    sinistro, aquisicao, cessao, _, provisao = indices
    regras = carregar_aliquotas()
    deduz_sinistro = 0.0 if credito else max(0.0, sinistro)
    comissao = max(0.0, aquisicao)
    rendimento = 0.0 if credito or not reserva else provisao * max(0.0, 1 - cessao) * regras["estimativas"]["rendimento_anual_das_reservas"]
    margem = 1 + rendimento - deduz_sinistro - comissao
    base = max(0.0, margem)
    tributo = base * aliquota_financeira(ano)["total"]
    iss = regras["regra_atual"]["iss_padrao"] * fracao_iss(ano)
    corretor = comissao * (iss + (1 - iss) * aliquota_corretagem(ano)) if com_corretor else 0.0
    return {"rendimento": rendimento, "sinistro": deduz_sinistro, "comissao": comissao, "margem": margem, "base": base, "tributo": tributo, "corretor": corretor, "total": tributo + corretor}


def simular_contrato(
    premio: float,
    sinistro: float,
    comissao: float,
    segurado_com_credito: bool = False,
    identificado: bool = True,
    corretor_regular: bool = True,
    reparo: bool = False,
) -> dict[str, float]:
    """Quem deduz e quem credita em um contrato de 2027. Comissão e sinistro entram pelo total pago."""
    regras = carregar_aliquotas()
    iss = regras["regra_atual"]["iss_padrao"]
    por_dentro = aliquota_corretagem(2027) * (1 - iss)
    if corretor_regular:
        tributo_comissao = r2(comissao * por_dentro / (1 + por_dentro))
    else:
        s = simples_nacional(regras["estimativas"]["receita_anual_corretora_simples"], 2027)
        tributo_comissao = r2(comissao * s["aliquota_ibs_cbs"])
    deduz_sinistro = 0.0 if segurado_com_credito else sinistro
    deduz_comissao = comissao if not segurado_com_credito or identificado else 0.0
    margem = r2(premio - deduz_sinistro - deduz_comissao)
    base = max(0.0, margem)
    debito = r2(base * aliquota_financeira(2027)["total"])
    credito_companhia = 0.0 if deduz_comissao or not segurado_com_credito or identificado else tributo_comissao
    geral = regras["aliquota_geral"]["total"]
    credito_reparo = r2(sinistro * geral / (1 + geral)) if segurado_com_credito and reparo else 0.0
    volta = r2(debito + (tributo_comissao if identificado else 0.0)) if segurado_com_credito else 0.0
    return {
        "deduz_sinistro": r2(deduz_sinistro),
        "deduz_comissao": r2(deduz_comissao),
        "margem": margem,
        "base": r2(base),
        "debito": debito,
        "tributo_comissao": tributo_comissao,
        "credito_companhia": credito_companhia,
        "credito_reparo_em_discussao": credito_reparo,
        "a_recolher": r2(debito - credito_companhia),
        "sobra": r2(premio - sinistro - comissao + credito_companhia),
        "segurado_paga": r2(premio + debito),
        "segurado_credita": volta,
        "custo_segurado": r2(premio + debito - volta),
    }


def calcular_apolice(premio: float, indices: list[float], iof: float, credito: bool = False) -> dict[str, Any]:
    """Apólice de exemplo com os índices médios do ramo, da emissão ao recolhimento."""
    h, n = ramo_hoje(indices, iof), ramo_novo(indices, 2027, credito=credito)
    trib = r2(n["tributo"] * premio)
    sinistro = r2(max(0.0, indices[0]) * premio)
    comissao = r2(max(0.0, indices[1]) * premio)
    resseguro = r2((indices[2] - indices[3]) * premio)
    pis_cofins, iof_valor = r2(h["pis_cofins"] * premio), r2(h["iof"] * premio)
    sobra = r2(premio - sinistro - comissao - resseguro)
    cobrado = r2(premio + trib)
    pago = r2(sinistro + comissao)
    lancs = diario([
        lancamento("Emissão", "Tributo destacado fica no passivo, fora da receita. A conta 21167 é proposta da SUSEP.", [["113111", cobrado]], [["3111111", premio], ["21167", trib]]),
        lancamento("Constituição da PPNG", "Pelo prêmio sem tributo.", [["3118111", premio]], [["2161111", premio]]),
        lancamento("Comissão", "Pelo valor sem o tributo do corretor.", [["3141111", comissao]], [["2125111", comissao]]),
        lancamento("Recebimento", "É aqui que o tributo passa a ser devido.", [["11131", cobrado]], [["113111", cobrado]]),
        lancamento("Vigência decorrida", "O prêmio vira receita ganha.", [["2161111", premio]], [["3118111", premio]]),
        lancamento("Sinistro avisado", "Sinistro médio do ramo.", [["3131111", sinistro]], [["2161511", sinistro]]),
        lancamento("Pagamento de sinistro e comissão", "Reduz a base de IBS e CBS só na parte da comissão." if credito else "Reduz a base de IBS e CBS.", [["2161511", sinistro], ["2125111", comissao]], [["11131", pago]]),
        lancamento("Apuração", "Aferido igual ao estimado, para simplificar.", [["21167", trib]], [["21127", trib]]),
        lancamento("Recolhimento", "No mês seguinte.", [["21127", trib]], [["11131", trib]]),
    ])
    return {
        "premio": r2(premio), "tributo": trib, "iof": iof_valor, "pis_cofins": pis_cofins, "sinistro": sinistro, "comissao": comissao,
        "resseguro_liquido": resseguro, "rendimento": r2(n["rendimento"] * premio), "base": r2(n["base"] * premio),
        "sobra_hoje": r2(sobra - pis_cofins), "sobra_nova": sobra, "lancamentos": lancs,
    }
