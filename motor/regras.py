"""Leitura e validação das regras declarativas em regras/*.json."""
from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path
from typing import Any

import jsonschema

RAIZ = Path(__file__).resolve().parent.parent
ANOS = tuple(range(2027, 2034))
SERVICOS = ("corretagem", "comum", "com_conselho")


@lru_cache(maxsize=4)
def carregar_aliquotas(raiz: Path = RAIZ) -> dict[str, Any]:
    return json.loads((raiz / "regras/aliquotas.json").read_text(encoding="utf-8"))


@lru_cache(maxsize=8)
def carregar_regra_vertical(vertical: str, raiz: Path = RAIZ) -> dict[str, Any]:
    schema = json.loads((raiz / "regras/schema.json").read_text(encoding="utf-8"))
    dados = json.loads((raiz / f"regras/verticais/{vertical}.json").read_text(encoding="utf-8"))
    jsonschema.validate(instance=dados, schema=schema)
    return dados


def validar_aliquotas(dados: dict[str, Any]) -> None:
    """Coerência interna de regras/aliquotas.json. Levanta ValueError no primeiro problema."""
    cronograma = dados["regime_financeiro"]["cronograma"]
    if tuple(cronograma) != tuple(str(a) for a in ANOS):
        raise ValueError("O cronograma do regime financeiro precisa cobrir 2027 a 2033")
    for ano, a in cronograma.items():
        if not 0 <= a["reducao_iss"] < a["total"] < 1:
            raise ValueError(f"Alíquota ou redução fora do intervalo em {ano}")
        for cbs, ibs, soma in ((a["cbs"], a["ibs"], a["total"]), (a["cbs_com_iss"], a["ibs_com_iss"], a["total"] - a["reducao_iss"])):
            if (cbs is None) != (ibs is None):
                raise ValueError(f"CBS e IBS precisam vir juntos em {ano}")
            if cbs is not None and abs(cbs + ibs - soma) > 1e-9:
                raise ValueError(f"CBS mais IBS não fecham com a soma em {ano}")
    geral = dados["aliquota_geral"]
    if abs(geral["cbs"] + geral["ibs"] - geral["total"]) > 1e-9:
        raise ValueError("CBS mais IBS não fecham com a alíquota geral")
    if not 0 < dados["profissao_com_conselho"]["reducao"] < 1:
        raise ValueError("Redução da profissão com conselho fora do intervalo de 0 a 1")
    if not all(0 <= f <= 1 for f in dados["iss_transicao"]["fracao"].values()):
        raise ValueError("Fração do ISS fora do intervalo de 0 a 1")


def aliquota_financeira(ano: int) -> dict[str, float | None]:
    """Soma, redução da corretagem e a divisão entre CBS e IBS, sem ISS e com ISS. A divisão só existe até 2028."""
    cronograma = carregar_aliquotas()["regime_financeiro"]["cronograma"]
    if str(ano) not in cronograma:
        raise ValueError(f"Ano {ano} fora do cronograma de regras/aliquotas.json")
    return cronograma[str(ano)]


def aliquota_corretagem(ano: int) -> float:
    """Art. 233, § 10: a alíquota cai enquanto a corretagem também paga ISS."""
    a = aliquota_financeira(ano)
    return round(a["total"] - a["reducao_iss"], 6)


def aliquota_do_servico(servico: str, ano: int) -> tuple[float, float | None]:
    """Soma de IBS e CBS e, dentro dela, a parte do IBS.

    A corretagem tem alíquota própria. Outro serviço paga a geral, com 30% a menos na profissão com conselho.
    """
    if servico not in SERVICOS:
        raise ValueError(f"Serviço desconhecido: {servico}")
    if servico == "corretagem":
        return aliquota_corretagem(ano), aliquota_financeira(ano)["ibs_com_iss"]
    regras = carregar_aliquotas()
    geral = regras["aliquota_geral"]
    fator = 1 - regras["profissao_com_conselho"]["reducao"] if servico == "com_conselho" else 1
    return round(geral["total"] * fator, 6), round(geral["ibs"] * fator, 6)


def ibs_fora_do_das(ano: int) -> float:
    """IBS da corretagem pago fora do Simples, na sexta faixa. Sem divisão publicada, a conta repete a última."""
    return aliquota_financeira(min(ano, 2028))["ibs_com_iss"]


def fracao_iss(ano: int) -> float:
    return carregar_aliquotas()["iss_transicao"]["fracao"][str(ano)]
