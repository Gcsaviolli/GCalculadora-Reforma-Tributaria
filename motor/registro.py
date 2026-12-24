"""Porta de entrada das contas. O mesmo registro existe em painel/src/motor/registro.ts."""
from __future__ import annotations

from typing import Any, Callable

from motor.apuracao import calcular_previdencia, calcular_resseguradora, calcular_seguradora, credito_de_compras
from motor.base import r2, tributo
from motor.corretor import calcular_corretor, calcular_nota, simples_nacional
from motor.vida import calcular_vida, calcular_vida_corretor

FUNCOES: dict[str, Callable[..., Any]] = {
    f.__name__: f
    for f in (
        r2, tributo, simples_nacional, calcular_corretor, calcular_nota, credito_de_compras,
        calcular_seguradora, calcular_resseguradora, calcular_previdencia, calcular_vida, calcular_vida_corretor,
    )
}

__all__ = [*FUNCOES, "FUNCOES"]
