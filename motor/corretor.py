"""Contas do corretor nos cinco regimes, por mês."""
from __future__ import annotations

from typing import Any

from motor.base import diario, lancamento, r2, tributo
from motor.regras import aliquota_corretagem, aliquota_financeira, carregar_aliquotas, fracao_iss

REGIMES = ("pf", "simples", "hibrido", "presumido", "real")
MODOS = ("fora", "dentro")
FRACAO_ESTORNO = 0.02


def simples_nacional(receita_anual: float, ano: int) -> dict[str, Any] | None:
    """Anexo III. Devolve None acima do teto do Simples."""
    regra = carregar_aliquotas()["simples_anexo_iii"]
    indice = next((i for i, f in enumerate(regra["faixas"]) if receita_anual <= f["teto"]), None)
    if indice is None or receita_anual <= 0:
        return None
    f = regra["faixas"][indice]
    nominal = f["aliquota_2026"] if ano < 2027 else f["aliquota_2027"]
    efetiva = (nominal * receita_anual - f["deducao"]) / receita_anual
    iss_cheio = efetiva * f["iss"]
    iss = min(iss_cheio, regra["teto_iss"])
    # O ISS acima de 5% é repartido entre os tributos federais, na proporção de cada um.
    excesso = iss_cheio - iss
    novo = 0.0 if ano < 2027 else efetiva * (f["cbs"] + f["ibs"]) + excesso * f["cbs"] / (1 - f["iss"] - f["ibs"])
    return {
        "faixa": indice + 1,
        "aliquota_efetiva": efetiva,
        "aliquota_iss": iss,
        "aliquota_ibs_cbs": novo,
        "iss_fora": indice == len(regra["faixas"]) - 1,
    }


def _separar(valor: float, ano: int) -> tuple[float | None, float | None]:
    """Divide o tributo em CBS e IBS só quando a divisão está na norma."""
    a = aliquota_financeira(ano)
    if a["ibs"] is None:
        return None, None
    ibs = r2(valor * a["ibs"] / aliquota_corretagem(ano))
    return r2(valor - ibs), ibs


def calcular_corretor(
    comissao: float,
    regime: str = "simples",
    ano: int = 2027,
    aliquota_iss: float = 0.05,
    modo: str = "fora",
    credito_compras: float = 0.0,
    credito_pis_cofins: float = 0.0,
) -> dict[str, Any] | None:
    """Um mês de comissão. ano=2026 representa a regra atual, que vale até fevereiro de 2027.

    modo "fora": a companhia soma o tributo à comissão. modo "dentro": o total pago não muda.
    Devolve None quando a receita não cabe no Simples.
    """
    if regime not in REGIMES:
        raise ValueError(f"Regime desconhecido: {regime}")
    if modo not in MODOS:
        raise ValueError(f"Modo desconhecido: {modo}")
    if comissao <= 0 or not 0 <= aliquota_iss <= 0.05:
        raise ValueError("Comissão deve ser positiva e ISS deve ficar entre 0 e 5%")
    regras = carregar_aliquotas()
    atual = ano < 2027
    aliq = 0.0 if atual else aliquota_corretagem(ano)
    no_simples = regime in ("simples", "hibrido")
    receita = 12 * comissao

    faixa: int | None = None
    efetiva = 0.0
    iss_fora = aliquota_iss * fracao_iss(ano)
    iss_da_base = iss_fora
    guia = 0.0
    credito_das = 0.0
    nano = duvida = False

    if no_simples:
        s = simples_nacional(receita, ano)
        if s is None:
            return None
        faixa, efetiva = s["faixa"], s["aliquota_efetiva"]
        iss_fora = iss_fora if s["iss_fora"] else 0.0
        iss_da_base = iss_fora + s["aliquota_iss"]
        guia = efetiva
        if not atual and regime == "hibrido":
            guia = efetiva - s["aliquota_ibs_cbs"]
        elif not atual:
            ibs_extra = regras["simples_anexo_iii"]["ibs_fora_sexta_faixa"] * (1 - iss_fora) if s["iss_fora"] else 0.0
            guia = efetiva + ibs_extra
            credito_das = s["aliquota_ibs_cbs"] + ibs_extra
        destaca = not atual and regime == "hibrido"
    elif regime == "pf":
        pf = regras["pessoa_fisica"]
        nano = not atual and receita < pf["limite_condicionado"]
        duvida = nano and receita >= pf["limite_certo"]
        destaca = not atual and not nano
    else:
        if atual:
            guia = regras["regra_atual"][f"pis_cofins_{regime}"] * (1 - iss_fora)
        destaca = not atual

    fator = aliq * (1 - iss_da_base) if destaca else 0.0
    if destaca and modo == "dentro":
        valor = r2(comissao / (1 + fator))
        destaque = r2(comissao - valor)
    else:
        valor = r2(comissao)
        destaque = r2(comissao * fator)
    iss = r2(valor * iss_fora)
    guia_valor = r2(valor * guia)
    if atual and regime == "real":
        guia_valor = r2(max(0.0, guia_valor - credito_pis_cofins))
    usado = r2(min(destaque, credito_compras)) if destaca else 0.0
    recolhe = r2(destaque - usado)
    # O crédito das compras já foi pago ao fornecedor. Usá-lo devolve esse dinheiro ao corretor.
    liquido = r2(valor - iss - guia_valor + usado)
    credito_cliente = destaque if destaca else r2(valor * credito_das)
    cbs, ibs = _separar(destaque, ano) if destaca else (0.0, 0.0)

    saida = {
        "regime": regime,
        "ano": ano,
        "modo": modo,
        "valor": valor,
        "destaque": destaque,
        "cbs": cbs,
        "ibs": ibs,
        "total_pago": r2(valor + destaque),
        "iss": iss,
        "guia": guia_valor,
        "credito_usado": usado,
        "recolhe": recolhe,
        "liquido": liquido,
        "credito_cliente": credito_cliente,
        "carga": r2(iss + guia_valor + recolhe),
        "faixa": faixa,
        "aliquota_efetiva": efetiva,
        "iss_da_base": iss_da_base,
        "nano": nano,
        "duvida": duvida,
        "lancamentos": [],
    }
    if regime != "pf":
        saida["lancamentos"] = _diario_corretor(saida, credito_pis_cofins)
    return saida


def _diario_corretor(x: dict[str, Any], credito_pis_cofins: float) -> list[dict[str, Any]]:
    """Mês da corretora, com 2% das apólices canceladas como exemplo."""
    atual = x["ano"] < 2027
    no_simples = x["regime"] in ("simples", "hibrido")
    valor, destaque, iss = x["valor"], x["destaque"], x["iss"]
    fracao_ibs = 0.0 if x["ibs"] is None or not destaque else x["ibs"] / destaque

    def partir(v: float) -> tuple[float, float]:
        ibs = r2(v * fracao_ibs)
        return ibs, r2(v - ibs)

    ibs, cbs = partir(destaque)
    est = r2(valor * FRACAO_ESTORNO)
    est_trib = r2(destaque * FRACAO_ESTORNO)
    est_ibs, est_cbs = partir(est_trib)
    guia = r2(x["guia"] * (1 - FRACAO_ESTORNO))
    iss_mes = r2(iss * (1 - FRACAO_ESTORNO))
    credito = r2(min(x["credito_usado"], destaque - est_trib))
    cred_ibs, cred_cbs = partir(credito)
    a_receber = r2(valor + destaque)
    recebido = r2(a_receber - est - est_trib)
    pagar_ibs = r2(ibs - est_ibs - cred_ibs)
    pagar_cbs = r2(cbs - est_cbs - cred_cbs)

    if destaque:
        nota = "Tributo destacado vai para o passivo e não é receita."
    elif no_simples and not atual:
        nota = "No DAS, a receita fica pelo valor total, com IBS e CBS dentro."
    else:
        nota = "Receita pelo valor da nota."
    conta_guia = ("ds", "sn") if no_simples else ("dp", "pc")
    evento_guia = ("DAS dos demais tributos" if x["regime"] == "hibrido" and not atual else "DAS do mês") if no_simples else "PIS e Cofins do mês"
    base_guia = "Já sem os estornos e líquido de créditos." if credito_pis_cofins and not no_simples else "Já sem os estornos."
    return diario([
        lancamento("Notas de comissão emitidas", nota, [["cr", a_receber]], [["sv", valor], ["ib", ibs], ["cb", cbs]]),
        lancamento("Estorno de comissão", "Exemplo: 2% das apólices canceladas. Reduz também o tributo destacado.", [["dv", est], ["ib", est_ibs], ["cb", est_cbs]], [["cr", r2(est + est_trib)]]),
        lancamento(evento_guia, base_guia, [[conta_guia[0], guia]], [[conta_guia[1], guia]]),
        lancamento("ISS do mês", "Continua até 2032.", [["di", iss_mes]], [["mu", iss_mes]]),
        lancamento("Recebimento das companhias", "Líquido dos estornos.", [["cx", recebido]], [["cr", recebido]]),
        lancamento("Crédito nas compras", "Tributo destacado pelo fornecedor, separado da despesa.", [["ri", cred_ibs], ["rc", cred_cbs]], [["fo", credito]]),
        lancamento("Compensação", "Crédito abate o débito.", [["ib", cred_ibs], ["cb", cred_cbs]], [["ri", cred_ibs], ["rc", cred_cbs]]),
        lancamento("Pagamento dos tributos", "No mês seguinte.", [[conta_guia[1], guia], ["mu", iss_mes], ["ib", pagar_ibs], ["cb", pagar_cbs]], [["cx", r2(guia + iss_mes + pagar_ibs + pagar_cbs)]]),
    ])


def calcular_nota(comissao: float, regime: str, ano: int = 2027, aliquota_iss: float = 0.05, modo: str = "fora", iss_da_base: float | None = None, destaca: bool = True) -> dict[str, float]:
    """Uma nota de comissão, com cada tributo arredondado como no código da Receita."""
    a = aliquota_financeira(ano)
    if a["ibs"] is None:
        raise ValueError("A nota pede CBS e IBS separados, e a divisão só foi localizada até 2028")
    fracao = aliquota_iss * fracao_iss(ano) if iss_da_base is None else iss_da_base
    aliq_cbs = round(aliquota_corretagem(ano) - a["ibs"], 6)
    valor = r2(comissao)
    if destaca and modo == "dentro":
        valor = r2(comissao / (1 + aliquota_corretagem(ano) * (1 - fracao)))
    iss = 0.0 if regime == "simples" else tributo(valor, fracao)
    base = r2(valor - iss)
    ibs = tributo(base, a["ibs"]) if destaca else 0.0
    if not destaca:
        cbs = 0.0
    elif modo == "dentro":
        cbs = r2(comissao - valor - ibs)
    else:
        cbs = tributo(base, aliq_cbs)
    return {"valor": valor, "iss": iss, "base": base, "cbs": cbs, "ibs": ibs, "total": r2(valor + cbs + ibs)}


def calcular_estorno(comissao: float, meses_de_vigencia: float, iss_da_base: float = 0.05, ano: int = 2027) -> dict[str, float]:
    """Apólice cancelada antes de doze meses: comissão devolvida e tributo pago a mais até o ajuste."""
    if not 0 <= meses_de_vigencia <= 12:
        raise ValueError("Os meses de vigência devem ficar entre 0 e 12")
    aliq = aliquota_corretagem(ano)

    def destacado(valor: float) -> float:
        return tributo(r2(valor - tributo(valor, iss_da_base)), aliq)

    devolvida = r2(comissao * (12 - meses_de_vigencia) / 12)
    original = destacado(comissao)
    restante = destacado(r2(comissao - devolvida))
    return {"comissao_devolvida": devolvida, "tributo_original": original, "tributo_restante": restante, "pago_a_mais": r2(original - restante)}


def calcular_mes_pessoa_fisica(comissao: float, ano: int = 2027, aliquota_iss: float = 0.05, modo: str = "fora") -> dict[str, float]:
    """Do recebido ao que sobra, com INSS e imposto de renda retidos. A redução do IR segue a Lei 15.270."""
    x = calcular_corretor(comissao, "pf", ano, aliquota_iss, modo)
    regra = carregar_aliquotas()["pessoa_fisica"]["retencoes"]
    inss = r2(min(x["valor"], regra["teto_inss"]) * regra["inss"])
    base = max(0.0, x["valor"] - max(inss, regra["desconto_simplificado"]))
    faixa = next(f for f in regra["ir"] if f["ate"] is None or base <= f["ate"])
    imposto = max(0.0, base * faixa["aliquota"] - faixa["deducao"])
    red = regra["reducao_ir"]
    if x["valor"] <= red["isento_ate"]:
        imposto = 0.0
    elif x["valor"] <= red["ate"]:
        imposto = max(0.0, imposto - (red["constante"] - red["fator"] * x["valor"]))
    ir = r2(imposto)
    return {
        "recebido": x["total_pago"],
        "iss": x["iss"],
        "ibs_cbs": x["recolhe"],
        "inss": inss,
        "ir": ir,
        "sobra": r2(x["liquido"] - inss - ir),
    }
