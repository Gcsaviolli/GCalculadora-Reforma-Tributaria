"""Primitivas de arredondamento, rateio e partidas dobradas.

A regra é a de ArredondamentoUtils.java, da Receita (licença MIT): metade exata vai para o par.
"""
from __future__ import annotations

from decimal import ROUND_HALF_EVEN, Decimal
from typing import Any

CENTAVO = Decimal("0.01")
Partida = list[Any]  # [conta, valor]


def r2(valor: float | int | Decimal) -> float:
    """Arredonda para centavos, com metade exata para o par (HALF_EVEN)."""
    return float(Decimal(str(valor)).quantize(CENTAVO, rounding=ROUND_HALF_EVEN)) + 0.0


def tributo(valor: float, aliquota: float) -> float:
    """Valor em centavos vezes alíquota com até seis casas, em aritmética exata."""
    exato = Decimal(str(r2(valor))) * Decimal(str(aliquota)).quantize(Decimal("0.000001"))
    return float(exato.quantize(CENTAVO, rounding=ROUND_HALF_EVEN)) + 0.0


def dividir(valor: float, partes: int) -> list[float]:
    """Divide em parcelas iguais. Os centavos que sobram vão um a um às primeiras."""
    if partes < 1:
        raise ValueError("O número de partes deve ser maior que zero")
    centavos = int(Decimal(str(r2(valor))) * 100)
    base, sobra = divmod(centavos, partes)
    return [(base + (1 if i < sobra else 0)) / 100 for i in range(partes)]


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
