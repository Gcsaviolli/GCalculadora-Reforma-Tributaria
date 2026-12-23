"""Porta de entrada das contas. O mesmo registro existe em painel/src/motor/registro.ts."""
from __future__ import annotations

from typing import Any, Callable

from motor.base import dividir, r2, tributo
from motor.corretor import calcular_corretor, calcular_estorno, calcular_mes_pessoa_fisica, calcular_nota, simples_nacional
from motor.apuracao import calcular_capitalizacao, calcular_previdencia, calcular_resseguradora, calcular_seguradora, credito_de_compras
from motor.companhia import calcular_apolice, ramo_hoje, ramo_novo, simular_contrato

FUNCOES: dict[str, Callable[..., Any]] = {
    f.__name__: f
    for f in (
        r2, tributo, dividir, simples_nacional, calcular_corretor, calcular_nota, calcular_estorno,
        calcular_mes_pessoa_fisica, ramo_hoje, ramo_novo, simular_contrato,
        calcular_apolice, credito_de_compras, calcular_seguradora, calcular_resseguradora, calcular_previdencia, calcular_capitalizacao,
    )
}

__all__ = [*FUNCOES, "FUNCOES"]
