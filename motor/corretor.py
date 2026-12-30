"""Contas do corretor nos cinco regimes, por mês."""
from __future__ import annotations

from typing import Any

from motor.base import diario, lancamento, r2, tributo
from motor.regras import aliquota_corretagem, aliquota_do_servico, aliquota_financeira, carregar_aliquotas, fracao_iss, ibs_fora_do_das

REGIMES = ("pf", "simples", "hibrido", "presumido", "real")
MODOS = ("fora", "dentro")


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


def _separar(valor: float, total: float, do_ibs: float | None) -> tuple[float | None, float | None]:
    """Divide o tributo em CBS e IBS só quando a divisão está na norma. O IBS são duas metades iguais, do estado e do município."""
    if do_ibs is None:
        return None, None
    ibs = r2(2 * r2(valor * do_ibs / 2 / total))
    return r2(valor - ibs), ibs


def calcular_corretor(
    comissao: float,
    regime: str = "simples",
    ano: int = 2027,
    aliquota_iss: float = 0.05,
    modo: str = "fora",
    credito_compras: float = 0.0,
    credito_pis_cofins: float = 0.0,
    estorno: float = 0.0,
    servico: str = "corretagem",
) -> dict[str, Any] | None:
    """Um mês de comissão. ano=2026 representa a regra atual, que vale até fevereiro de 2027.

    modo "fora": a companhia soma o tributo à comissão. modo "dentro": o total pago não muda.
    estorno é a parte da comissão que voltou para a companhia no mês. A conta usa o que ficou.
    servico troca a alíquota de quem não vive de corretagem, como vistoriador e perito. O anexo do Simples muda com
    o serviço, e a alíquota geral só está fixada para 2027. Por isso ele só vale fora do Simples e até esse ano.
    Devolve None quando a receita não cabe no Simples.
    """
    if regime not in REGIMES:
        raise ValueError(f"Regime desconhecido: {regime}")
    if modo not in MODOS:
        raise ValueError(f"Modo desconhecido: {modo}")
    if comissao <= 0 or not 0 <= aliquota_iss <= 0.05:
        raise ValueError("Comissão deve ser positiva e ISS deve ficar entre 0 e 5%")
    if not 0 <= estorno < comissao:
        raise ValueError("O estorno não pode ser negativo nem chegar à comissão do mês")
    comissao = r2(comissao - estorno)
    regras = carregar_aliquotas()
    atual = ano < 2027
    no_simples = regime in ("simples", "hibrido")
    if servico != "corretagem" and (no_simples or ano > 2027):
        raise ValueError("Fora da corretagem, a conta só existe fora do Simples e até 2027")
    aliq, do_ibs = aliquota_do_servico(servico, max(ano, 2027))
    receita = 12 * comissao

    faixa: int | None = None
    efetiva = 0.0
    iss_fora = aliquota_iss * fracao_iss(ano)
    iss_da_base = iss_fora
    guia = 0.0
    credito_das = 0.0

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
            ibs_extra = ibs_fora_do_das(ano) * (1 - iss_fora) if s["iss_fora"] else 0.0
            guia = efetiva + ibs_extra
            credito_das = s["aliquota_ibs_cbs"] + ibs_extra
        destaca = not atual and regime == "hibrido"
    elif regime == "pf":
        # A dispensa por receita baixa só vale para ocupação da lista do MEI, e a corretagem não está nela.
        destaca = not atual
    else:
        if atual:
            guia = regras["regra_atual"][f"pis_cofins_{regime}"] * (1 - iss_fora)
        destaca = not atual

    fator = aliq * (1 - iss_da_base) if destaca else 0.0

    def abrir(total: float) -> tuple[float, float]:
        """Comissão e tributo. Por dentro, o tributo sai do próprio total."""
        if destaca and modo == "dentro":
            sem_tributo = r2(total / (1 + fator))
            return sem_tributo, r2(total - sem_tributo)
        return r2(total), r2(total * fator)

    valor, destaque = abrir(comissao)
    devolvido, tributo_devolvido = abrir(estorno)
    iss = r2(valor * iss_fora)
    guia_valor = r2(valor * guia)
    if atual and regime == "real":
        guia_valor = r2(max(0.0, guia_valor - credito_pis_cofins))
    usado = r2(min(destaque, credito_compras)) if destaca else 0.0
    recolhe = r2(destaque - usado)
    # O crédito das compras já foi pago ao fornecedor. Usá-lo devolve esse dinheiro ao corretor.
    liquido = r2(valor - iss - guia_valor + usado)
    credito_cliente = destaque if destaca else r2(valor * credito_das)
    cbs, ibs = _separar(destaque, aliq, do_ibs) if destaca else (0.0, 0.0)

    saida = {
        "regime": regime,
        "ano": ano,
        "modo": modo,
        "valor": valor,
        "estorno": devolvido,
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
        "lancamentos": [],
    }
    if regime != "pf":
        saida["lancamentos"] = _diario_corretor(saida, tributo_devolvido, bool(credito_pis_cofins))
    return saida


def _diario_corretor(x: dict[str, Any], tributo_devolvido: float, com_credito_de_pis: bool) -> list[dict[str, Any]]:
    """Mês da corretora. O resultado dos lançamentos é o que a conta do mês diz que fica, antes do crédito das compras."""
    atual = x["ano"] < 2027
    no_simples = x["regime"] in ("simples", "hibrido")
    valor, devolvido, destaque, iss, guia = x["valor"], x["estorno"], x["destaque"], x["iss"], x["guia"]
    fracao_ibs = 0.0 if x["ibs"] is None or not destaque else x["ibs"] / destaque

    def partir(v: float) -> tuple[float, float]:
        ibs = r2(v * fracao_ibs)
        return ibs, r2(v - ibs)

    ibs, cbs = partir(destaque)
    dev_ibs, dev_cbs = partir(tributo_devolvido)
    cred_ibs, cred_cbs = partir(x["credito_usado"])
    pagar_ibs, pagar_cbs = r2(ibs - cred_ibs), r2(cbs - cred_cbs)
    das_notas = r2(valor + devolvido + destaque + tributo_devolvido)
    recebido = x["total_pago"]

    if destaque:
        nota = "Tributo destacado vai para o passivo e não é receita."
    elif no_simples and not atual:
        nota = "No DAS, a receita fica pelo valor total, com IBS e CBS dentro."
    else:
        nota = "Receita pelo valor da nota."
    conta_guia = ("ds", "sn") if no_simples else ("dp", "pc")
    evento_guia = ("DAS dos demais tributos" if x["regime"] == "hibrido" and not atual else "DAS do mês") if no_simples else "PIS e Cofins do mês"
    base_guia = "Já descontado o crédito do mês." if com_credito_de_pis and not no_simples else "Sobre a comissão que ficou."
    return diario([
        lancamento("Notas de comissão emitidas", nota, [["cr", das_notas]], [["sv", r2(valor + devolvido)], ["ib", r2(ibs + dev_ibs)], ["cb", r2(cbs + dev_cbs)]]),
        lancamento("Estorno de comissão", "Desconto no extrato. O tributo da nota volta junto.", [["dv", devolvido], ["ib", dev_ibs], ["cb", dev_cbs]], [["cr", r2(devolvido + tributo_devolvido)]]),
        lancamento(evento_guia, base_guia, [[conta_guia[0], guia]], [[conta_guia[1], guia]]),
        lancamento("ISS do mês", "Continua até 2032.", [["di", iss]], [["mu", iss]]),
        lancamento("Recebimento das companhias", "O total das notas, menos o que foi devolvido." if devolvido else "O total das notas.", [["cx", recebido]], [["cr", recebido]]),
        lancamento("Crédito nas compras", "Tributo destacado pelo fornecedor, separado da despesa.", [["ri", cred_ibs], ["rc", cred_cbs]], [["fo", x["credito_usado"]]]),
        lancamento("Compensação", "Crédito abate o débito.", [["ib", cred_ibs], ["cb", cred_cbs]], [["ri", cred_ibs], ["rc", cred_cbs]]),
        lancamento("Pagamento dos tributos", "No mês seguinte.", [[conta_guia[1], guia], ["mu", iss], ["ib", pagar_ibs], ["cb", pagar_cbs]], [["cx", r2(guia + iss + pagar_ibs + pagar_cbs)]]),
    ])


def calcular_nota(comissao: float, regime: str, ano: int = 2027, aliquota_iss: float = 0.05, modo: str = "fora", iss_da_base: float | None = None, destaca: bool = True) -> dict[str, float]:
    """Uma nota de comissão, com cada tributo arredondado como no código da Receita."""
    a = aliquota_financeira(ano)
    if a["ibs_com_iss"] is None:
        raise ValueError("A nota pede CBS e IBS separados, e a divisão só vai até 2028")
    fracao = aliquota_iss * fracao_iss(ano) if iss_da_base is None else iss_da_base
    valor = r2(comissao)
    if destaca and modo == "dentro":
        valor = r2(comissao / (1 + aliquota_corretagem(ano) * (1 - fracao)))
    iss = 0.0 if regime == "simples" else tributo(valor, fracao)
    base = r2(valor - iss)
    # O IBS do estado e o do município ocupam campos próprios na nota, cada um com o seu arredondamento.
    metade = tributo(base, a["ibs_com_iss"] / 2) if destaca else 0.0
    ibs = r2(2 * metade)
    if not destaca:
        cbs = 0.0
    elif modo == "dentro":
        cbs = r2(comissao - valor - ibs)
    else:
        cbs = tributo(base, a["cbs_com_iss"])
    return {"valor": valor, "iss": iss, "base": base, "cbs": cbs, "ibs": ibs, "ibs_estadual": metade, "ibs_municipal": metade, "total": r2(valor + cbs + ibs)}
