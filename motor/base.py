"""Primitivas de arredondamento, rateio e partidas dobradas.

A regra é a de ArredondamentoUtils.java, da Receita (licença MIT): metade exata vai para o par.
"""
from __future__ import annotations

from decimal import ROUND_HALF_EVEN, Decimal
from typing import Any

CENTAVO = Decimal("0.01")
Partida = list[Any]  # [conta, valor]


def arredondar(valor: float | int | Decimal, casas: int) -> float:
    """Arredonda para o número de casas pedido, com metade exata para o par (HALF_EVEN)."""
    return float(Decimal(str(valor)).quantize(Decimal(1).scaleb(-casas), rounding=ROUND_HALF_EVEN)) + 0.0


def r2(valor: float | int | Decimal) -> float:
    """Arredonda para centavos."""
    return arredondar(valor, 2)


def tributo(valor: float, aliquota: float) -> float:
    """Valor em centavos vezes alíquota com até seis casas, em aritmética exata."""
    exato = Decimal(str(r2(valor))) * Decimal(str(aliquota)).quantize(Decimal("0.000001"))
    return float(exato.quantize(CENTAVO, rounding=ROUND_HALF_EVEN)) + 0.0


def repartir(total: float, pesos: list[float]) -> list[float]:
    """Divide o total pelos pesos. Os centavos que sobram ficam na maior parte."""
    soma = sum(pesos)
    if soma <= 0:
        raise ValueError("Os pesos precisam somar mais que zero")
    partes = [r2(total * p / soma) for p in pesos]
    maior = pesos.index(max(pesos))
    partes[maior] = r2(total - sum(p for i, p in enumerate(partes) if i != maior))
    return partes


def lancamento(evento: str, base: str, debitos: list[Partida], creditos: list[Partida]) -> dict[str, Any]:
    """Monta um lançamento e descarta linhas sem valor."""

    def limpar(lado: list[Partida]) -> list[Partida]:
        return [[conta, r2(v)] for conta, v in lado if r2(v) != 0]

    return {"evento": evento, "base": base, "debitos": limpar(debitos), "creditos": limpar(creditos)}


def diario(itens: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Retira do diário os eventos que ficaram sem nenhuma linha."""
    return [x for x in itens if x["debitos"] or x["creditos"]]


def totais(itens: list[dict[str, Any]]) -> tuple[float, float]:
    """Soma de débitos e soma de créditos, calculadas em separado."""
    debito = r2(sum(v for x in itens for _, v in x["debitos"]))
    credito = r2(sum(v for x in itens for _, v in x["creditos"]))
    return debito, credito


def desequilibrados(itens: list[dict[str, Any]]) -> list[str]:
    """Eventos em que débito e crédito não batem."""
    return [x["evento"] for x in itens if len(set(totais([x]))) != 1]
