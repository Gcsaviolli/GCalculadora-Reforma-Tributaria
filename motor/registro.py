"""Porta de entrada das contas. O mesmo registro existe em painel/src/motor/registro.ts."""
from __future__ import annotations

from typing import Any, Callable

from motor.apuracao import calcular_resseguradora, calcular_seguradora, credito_de_compras, fechar_base, pis_cofins_do_mes
from motor.autonomo import comparar_autonomo, ir_do_mes, virada_autonomo
from motor.base import r2, tributo
from motor.companhia import calcular_carteira, calcular_companhia, calcular_reajuste
from motor.corretor import calcular_corretor, calcular_nota, simples_nacional
from motor.dere import dere_do_ano, dere_do_mes, rendimento_apurado, valor_apurado
from motor.vida import calcular_vida, calcular_vida_corretor

FUNCOES: dict[str, Callable[..., Any]] = {
    f.__name__: f
    for f in (
        r2, tributo, simples_nacional, calcular_corretor, calcular_nota, credito_de_compras,
        fechar_base, pis_cofins_do_mes, valor_apurado, rendimento_apurado, dere_do_mes, dere_do_ano,
        calcular_seguradora, calcular_resseguradora, calcular_vida, calcular_vida_corretor,
        calcular_carteira, calcular_companhia, calcular_reajuste, ir_do_mes, comparar_autonomo, virada_autonomo,
    )
}

__all__ = [*FUNCOES, "FUNCOES"]
