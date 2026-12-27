"""A vida de um contrato, da contratação ao encerramento, nas duas regras.

Cada etapa traz movimentos de caixa. O arquivo regras/movimentos.json diz se o movimento soma na base, reduz ou não entra.
O tributo de uma etapa pode ser negativo: a lei apura pelo total do mês da companhia, e a dedução abate o de outros contratos.
"""
from __future__ import annotations

import json
from functools import lru_cache
from typing import Any

from motor.apuracao import credito_de_compras, importacao_no_resseguro
from motor.base import diario, lancamento, r2, tributo
from motor.corretor import calcular_corretor
from motor.regras import RAIZ, aliquota_financeira, carregar_aliquotas, carregar_regra_vertical

Etapa = dict[str, Any]


@lru_cache(maxsize=1)
def carregar_movimentos() -> dict[str, Any]:
    return json.loads((RAIZ / "regras/movimentos.json").read_text(encoding="utf-8"))


def _com_sinal(valor: float, aliquota: float) -> float:
    """Tributo com arredondamento simétrico para valores que reduzem a base."""
    t = tributo(abs(valor), aliquota)
    return -t if valor < 0 and t else t


def _somar(itens: list[dict[str, Any]], campo: str) -> float:
    return r2(sum(x[campo] for x in itens))


def _registrar_tributo(novo: float, cobrado: float, estimado: bool) -> list[dict[str, Any]]:
    """Manual da SUSEP, 4.2.1.5: o tributo entra na conta estimada, e a aferição leva o valor efetivo para a conta a recolher."""
    def par(debito: str, credito: str, valor: float) -> tuple[list[Any], list[Any]]:
        return ([[debito, valor]], [[credito, valor]]) if valor > 0 else ([[credito, -valor]], [[debito, -valor]])

    evento, base = ("IBS e CBS cobrados do cliente", "Estimativa somada ao prêmio. Fica no passivo.") if estimado else ("IBS e CBS da etapa", "Somados ao preço. Ficam no passivo, fora da receita.")
    return [
        lancamento(evento, base, *par("bancos", "estimado", cobrado)),
        lancamento("Aferição da etapa", "O valor efetivo passa para a conta a recolher.", *par("estimado", "recolher", novo)),
    ]


def calcular_vida(frente: str, perfil: str, etapas: list[Etapa], iof: float = 0.0, margem_estimada: float | None = None) -> dict[str, Any]:
    """Soma, etapa por etapa, o que o contrato paga pela regra de hoje e pela regra nova.

    margem_estimada é a parte do prêmio sobre a qual a companhia cobra o tributo do cliente antes de conhecer os sinistros.
    Sem ela, o cliente paga o próprio tributo da etapa.
    O tributo de hoje soma tudo o que o contrato paga, seja quem for: o IOF do cliente, o PIS e a Cofins de quem assume o risco e os de importação, da cedente.
    """
    regra = carregar_movimentos().get(frente)
    if regra is None:
        raise ValueError(f"Frente desconhecida: {frente}")
    if perfil not in regra["perfis"]:
        raise ValueError(f"Perfil desconhecido: {perfil}")
    pis_cofins = carregar_aliquotas()["regra_atual"]["pis_cofins_companhia"]
    toma_credito, cedente_importa = True, False
    if frente == "resseguradora":
        tipo = carregar_regra_vertical("resseguradoras")["parametros"]["tipos"][perfil]
        pis_cofins, toma_credito, cedente_importa = tipo["pis_cofins"], tipo["credito_no_pais"], tipo["cedente_importa"]

    saida: list[dict[str, Any]] = []
    acumulado_novo = acumulado_hoje = 0.0
    for etapa in etapas:
        aliquota = 0.0 if frente == "resseguradora" else aliquota_financeira(etapa["ano"])["total"]
        movimentos = []
        lancs = []
        entrada = 0.0
        for classe, valor in etapa["movimentos"]:
            m = regra["movimentos"][classe]
            sinal = m["nova"][perfil] if isinstance(m["nova"], dict) else m["nova"]
            credito = credito_de_compras(valor, 1.0)["total"] if m["compra"] and toma_credito else 0.0
            base, base_hoje = r2(valor * sinal), r2(valor * m["hoje"])
            entrada = r2(entrada + valor * m["entrada"])
            movimentos.append({
                "classe": classe, "valor": r2(valor), "base": base, "novo": _com_sinal(base, aliquota), "credito": credito,
                "base_hoje": base_hoje, "pis_cofins": _com_sinal(base_hoje, pis_cofins), "iof": _com_sinal(r2(valor * m["iof"]), iof),
                "importacao": importacao_no_resseguro(r2(valor * m["entrada"])) if cedente_importa else 0.0,
            })
            lancs.append(lancamento(m["nome"], "O tributo da nota vira direito." if credito else "", [[m["debito"], r2(valor - credito)], ["recuperar", credito]], [[m["credito"], valor]]))
        novo, credito = _somar(movimentos, "novo"), _somar(movimentos, "credito")
        hoje = r2(_somar(movimentos, "pis_cofins") + _somar(movimentos, "iof") + _somar(movimentos, "importacao"))
        cobrado = novo if margem_estimada is None else _com_sinal(r2(entrada * margem_estimada), aliquota)
        acumulado_novo, acumulado_hoje = r2(acumulado_novo + novo - credito), r2(acumulado_hoje + hoje)
        saida.append({
            "ano": etapa["ano"], "aliquota": aliquota, "movimentos": movimentos, "entrada": entrada, "base": _somar(movimentos, "base"),
            "novo": novo, "credito": credito, "hoje": hoje, "cobrado": cobrado,
            "acumulado_novo": acumulado_novo, "acumulado_hoje": acumulado_hoje,
            "lancamentos": diario([*lancs, *_registrar_tributo(novo, cobrado, margem_estimada is not None)]),
        })
    todos = [m for e in saida for m in e["movimentos"]]
    entradas, cobrado, iof_total = _somar(saida, "entrada"), _somar(saida, "cobrado"), _somar(todos, "iof")
    novo = _somar(saida, "novo")
    return {
        "etapas": saida, "iof": iof_total, "pis_cofins": _somar(todos, "pis_cofins"), "importacao": _somar(todos, "importacao"), "hoje": acumulado_hoje,
        "base": _somar(saida, "base"), "novo": novo, "credito": _somar(saida, "credito"), "liquido": acumulado_novo,
        "diferenca": r2(acumulado_novo - acumulado_hoje), "entradas": entradas, "cobrado": cobrado, "ajuste_da_estimativa": r2(cobrado - novo),
        "cliente_hoje": r2(entradas + iof_total), "cliente_novo": r2(entradas + cobrado),
        "credito_do_cliente": cobrado if perfil == "com_credito" else 0.0,
    }


def calcular_vida_corretor(etapas: list[Etapa], regime: str = "simples", receita_mensal: float = 50000.0, aliquota_iss: float = 0.05, modo: str = "fora") -> dict[str, Any] | None:
    """A comissão de um contrato, da venda ao encerramento. As alíquotas saem do mês inteiro do corretor.

    Em "fora" a companhia soma o tributo à comissão. Em "dentro" ela paga o mesmo total, e o tributo sai da comissão.
    Devolve None quando a receita não cabe no Simples.
    """
    atual = calcular_corretor(receita_mensal, regime, 2026, aliquota_iss)
    if atual is None:
        return None
    saida: list[dict[str, Any]] = []
    acumulado_hoje = acumulado_novo = 0.0
    for etapa in etapas:
        mes = calcular_corretor(receita_mensal, regime, etapa["ano"], aliquota_iss, modo)
        if mes is None:
            return None
        comissao = r2(sum(etapa["movimentos"]))
        parte = comissao / receita_mensal
        hoje, novo, destaque = r2(parte * atual["carga"]), r2(parte * mes["carga"]), r2(parte * mes["destaque"])
        pago = comissao if modo == "dentro" else r2(comissao + destaque)
        fica_hoje, fica_novo = r2(comissao - hoje), r2(pago - novo)
        acumulado_hoje, acumulado_novo = r2(acumulado_hoje + fica_hoje), r2(acumulado_novo + fica_novo)
        saida.append({"ano": etapa["ano"], "comissao": comissao, "hoje": hoje, "novo": novo, "destaque": destaque, "pago": pago, "fica_hoje": fica_hoje, "fica_novo": fica_novo, "acumulado_hoje": acumulado_hoje, "acumulado_novo": acumulado_novo, "credito_cliente": r2(parte * mes["credito_cliente"])})
    return {
        "etapas": saida, **{k: _somar(saida, k) for k in ("comissao", "hoje", "novo", "destaque", "pago", "credito_cliente")},
        "fica_hoje": acumulado_hoje, "fica_novo": acumulado_novo, "diferenca": r2(acumulado_novo - acumulado_hoje),
    }
