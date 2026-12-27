"""Quanto sobra no mês para quem vive de comissão ou de serviço: pessoa física, Simples, Simples híbrido e lucro presumido.

Põe IR, INSS e contador por cima de calcular_corretor, que já dá ISS, DAS, PIS, Cofins, IBS e CBS.
"""
from __future__ import annotations

import json
from functools import lru_cache
from typing import Any

from motor.base import r2
from motor.corretor import calcular_corretor
from motor.regras import RAIZ

CAMINHOS = ("pf", "simples", "hibrido", "presumido")
ATE_ONDE_PROCURA = 60_000


@lru_cache(maxsize=1)
def carregar_autonomo() -> dict[str, Any]:
    return json.loads((RAIZ / "regras/autonomo.json").read_text(encoding="utf-8"))


def ir_do_mes(rendimento: float, inss: float = 0.0, despesas: float = 0.0) -> dict[str, float | bool]:
    """Tabela do mês. Desconta o maior entre INSS mais despesas e o desconto simplificado, e depois aplica a redução."""
    p = carregar_autonomo()["irpf"]
    reais = inss + despesas
    deducao = max(reais, p["desconto_simplificado"])
    base = max(0.0, rendimento - deducao)
    faixa = next(f for f in p["faixas"] if f["ate"] is None or base <= f["ate"])
    cheio = max(0.0, base * faixa["aliquota"] - faixa["deduzir"])
    red = p["reducao"]
    if rendimento <= red["ate"]:
        reducao = min(cheio, red["maximo"])
    elif rendimento <= red["fim"]:
        reducao = min(cheio, max(0.0, red["fixo"] - red["fator"] * rendimento))
    else:
        reducao = 0.0
    return {"imposto": r2(cheio - reducao), "base": r2(base), "deducao": r2(deducao), "reducao": r2(reducao), "simplificado": deducao > reais}


def _caminho(caminho: str, comissao: float, ano: int, aliquota_iss: float, modo: str, pro_labore: float, contador: float, credito_compras: float, servico: str = "corretagem") -> dict[str, Any] | None:
    if caminho == "hibrido" and ano < 2027:
        return None
    if servico != "corretagem" and caminho in ("simples", "hibrido"):
        return None
    x = calcular_corretor(comissao, caminho, ano, aliquota_iss, modo, credito_compras, servico=servico)
    if x is None:
        return None
    p = carregar_autonomo()
    inss, valor, destaque = p["inss"], x["valor"], x["destaque"]
    # Somado, o tributo entra e sai. Por dentro, ele já saiu do valor da nota.
    da_nota = r2(x["guia"] + (destaque if modo == "dentro" else 0.0) - x["credito_usado"])
    irpj = csll = da_empresa = do_lucro = lucro = que_volta = 0.0
    if caminho == "pf":
        base_do_inss = min(valor, inss["teto"])
        do_dono = r2(inss["pessoa"] * base_do_inss)
        ir = ir_do_mes(valor, do_dono)
        # A companhia não tira o ISS antes de descontar o IR. Ele entra na declaração do ano, pelo livro-caixa.
        que_volta = r2(ir["imposto"] - ir_do_mes(valor, do_dono, x["iss"])["imposto"])
        custo = 0.0
    else:
        base_do_inss = min(pro_labore, inss["teto"])
        do_dono = r2(inss["pessoa"] * base_do_inss)
        ir = ir_do_mes(pro_labore, do_dono)
        custo = r2(contador)
        if caminho == "presumido":
            pr = p["presumido"]
            presumido = pr["presuncao"] * valor
            irpj = r2(pr["irpj"] * presumido + pr["adicional"] * max(0.0, presumido - pr["adicional_acima_de"]))
            csll = r2(pr["csll"] * presumido)
            da_empresa = r2(inss["empresa"] * pro_labore)
        lucro = r2(valor - x["iss"] - x["guia"] + x["credito_usado"] - irpj - csll - da_empresa - custo - pro_labore)
        if lucro > p["lucro"]["isento_ate"]:
            do_lucro = r2(p["lucro"]["retencao"] * lucro)
    ir_total = r2(ir["imposto"] + irpj + csll + do_lucro)
    inss_total = r2(do_dono + da_empresa)
    return {
        "caminho": caminho,
        "comissao": r2(comissao),
        "valor_da_nota": valor,
        "ibs_cbs": destaque,
        "pago_pela_companhia": x["total_pago"],
        "iss": x["iss"],
        "da_nota": da_nota,
        "ir": ir_total,
        "inss": inss_total,
        "contador": custo,
        "sobra": r2(comissao - x["iss"] - da_nota - ir_total - inss_total - custo),
        "base_do_inss": r2(base_do_inss),
        "ir_da_pessoa": ir["imposto"],
        "ir_que_volta": que_volta,
        "irpj": irpj,
        "csll": csll,
        "ir_do_lucro": do_lucro,
        "inss_da_empresa": da_empresa,
        "lucro": lucro,
        "desconto_simplificado": ir["simplificado"],
        "aliquota_efetiva": x["aliquota_efetiva"],
    }


def _pro_labore(pro_labore: float | None, ano: int) -> float:
    minimo = carregar_autonomo()["salario_minimo"]
    return minimo["2026" if ano < 2027 else "2027"] if pro_labore is None else pro_labore


def comparar_autonomo(comissao: float, ano: int = 2027, aliquota_iss: float = 0.05, modo: str = "fora", pro_labore: float | None = None, contador: float = 0.0, credito_compras: float = 0.0, servico: str = "corretagem") -> dict[str, dict[str, Any] | None]:
    """Um mês comum nos quatro caminhos. Devolve None no caminho que não existe ou não cabe no Simples.

    ano=2026 é a regra de hoje. Sem pró-labore informado, usa um salário mínimo.
    Fora da corretagem, o Simples fica de fora, porque o anexo depende do serviço e da folha.
    """
    if ano not in (2026, 2027):
        raise ValueError("A comparação só existe para a regra de hoje e para 2027")
    retirada = _pro_labore(pro_labore, ano)
    if retirada < 0 or contador < 0:
        raise ValueError("Pró-labore e contador não podem ser negativos")
    return {c: _caminho(c, comissao, ano, aliquota_iss, modo, retirada, contador, credito_compras, servico) for c in CAMINHOS}


def virada_autonomo(ano: int = 2027, aliquota_iss: float = 0.05, modo: str = "fora", pro_labore: float | None = None, contador: float = 0.0, de: str = "pf", para: str = "simples") -> int | None:
    """Primeira comissão, em reais inteiros, em que `para` deixa mais que `de`. Procura de 100 em 100 e depois de 1 em 1."""
    retirada = _pro_labore(pro_labore, ano)

    def ganha(comissao: int) -> bool:
        a, b = (_caminho(c, comissao, ano, aliquota_iss, modo, retirada, contador, 0.0) for c in (de, para))
        return a is not None and b is not None and b["sobra"] > a["sobra"]

    for teto in range(100, ATE_ONDE_PROCURA + 1, 100):
        if ganha(teto):
            return next(v for v in range(teto - 99, teto + 1) if ganha(v))
    return None
