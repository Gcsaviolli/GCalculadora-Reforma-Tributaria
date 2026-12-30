"""A vida de um contrato, da contratação ao encerramento, nas duas regras.

O arquivo regras/movimentos.json diz o que cada movimento faz na base. Hoje o prêmio conta aos poucos, conforme o risco corre. Na regra
nova ele conta inteiro quando é recebido. O tributo de uma etapa pode ser negativo: a lei apura pelo total do mês da companhia, e a dedução
abate o de outros contratos.
"""
from __future__ import annotations

import json
from functools import lru_cache
from typing import Any

from motor.apuracao import credito_de_compras, importacao_no_resseguro
from motor.base import Partida, diario, lancamento, r2, tributo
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


def _registrar(evento: str, base: str, debito: list[Partida], credito: list[Partida]) -> dict[str, Any]:
    """Lançamento em que o valor negativo troca de lado."""
    positivo = sum(v for _, v in debito) >= 0
    return lancamento(evento, base, debito, credito) if positivo else lancamento(evento, base, [[c, -v] for c, v in credito], [[c, -v] for c, v in debito])


def calcular_vida(frente: str, perfil: str, etapas: list[Etapa], iof: float = 0.0, margem_estimada: float = 1.0) -> dict[str, Any]:
    """Soma, etapa por etapa, o que a companhia paga pelo contrato na regra de hoje e na regra nova.

    corrido, na etapa, traz os meses que correram desde a anterior e os que faltavam. É por ele que o prêmio vira prêmio ganho, a medida de
    PIS e Cofins. Quando os dois números são iguais, a etapa fecha a vigência e o que resta é ganho nela.
    margem_estimada é a parte do prêmio que a companhia espera ver na base. Ela separa, no recebimento, o tributo da receita.
    O IOF é do segurado e o PIS e a Cofins de importação são da cedente. Ficam fora do tributo da companhia.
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
    a_ganhar = provisao = acumulado_novo = acumulado_hoje = peso_do_preco = 0.0
    for etapa in etapas:
        aliquota = 0.0 if frente == "resseguradora" else aliquota_financeira(etapa["ano"])["total"]
        correram, faltavam = etapa.get("corrido", (0, 1))
        if not 0 <= correram <= faltavam:
            raise ValueError("Os meses que correram não podem passar dos que faltavam")
        itens = [list(x) for x in etapa["movimentos"]]
        if correram:
            itens.insert(0 if correram < faltavam else len(itens), ["vigencia", correram / faltavam])
        movimentos, lancs = [], []
        entrada = estimado = 0.0
        for classe, valor in itens:
            m = regra["movimentos"][classe]
            if classe == "vigencia":
                valor, liberado = r2(a_ganhar * valor), r2(provisao * valor)
                a_ganhar, provisao = r2(a_ganhar - valor), r2(provisao - liberado)
                if not valor:
                    continue
                lancs.append(_registrar(m["nome"], "O risco correu, e o prêmio guardado vira resultado.", [["ppng", liberado]], [["variacao_ppng", liberado]]))
            credito = credito_de_compras(valor, 1.0)["total"] if m["compra"] and toma_credito else 0.0
            margem, base_hoje, do_cliente = r2(valor * (m["nova"][perfil] if isinstance(m["nova"], dict) else m["nova"])), r2(valor * m["hoje"]), r2(valor * m["entrada"])
            base = r2(margem / (1 + aliquota))
            movimentos.append({
                "classe": classe, "valor": r2(valor), "margem": margem, "base": base, "novo": _com_sinal(base, aliquota), "credito": credito, "base_hoje": base_hoje,
                "hoje": _com_sinal(base_hoje, pis_cofins), "iof": _com_sinal(do_cliente, iof), "importacao": importacao_no_resseguro(do_cliente) if cedente_importa else 0.0,
            })
            peso_do_preco += valor * m["preco"] / (1 + aliquota)
            if m["entrada"]:
                # O prêmio entra líquido do tributo estimado, que fica no passivo, e vai inteiro para a provisão.
                parte = _com_sinal(r2(do_cliente * margem_estimada / (1 + aliquota)), aliquota)
                liquido = r2(do_cliente - parte)
                entrada, estimado, a_ganhar, provisao = r2(entrada + do_cliente), r2(estimado + parte), r2(a_ganhar + do_cliente), r2(provisao + liquido)
                lancs.append(_registrar(m["nome"], "O tributo que está dentro do prêmio vai para o passivo, por estimativa." if parte else "", [["bancos", do_cliente]], [["premios", liquido], ["estimado", parte]]))
                lancs.append(_registrar("Provisão de prêmios não ganhos", "O dinheiro entrou, mas o risco ainda vai correr.", [["variacao_ppng", liquido]], [["ppng", liquido]]))
            elif classe != "vigencia":
                lancs.append(lancamento(m["nome"], "O tributo da nota vira direito." if credito else "", [[m["debito"], r2(valor - credito)], ["recuperar", credito]], [[m["credito"], valor]]))
        novo, credito, hoje = _somar(movimentos, "novo"), _somar(movimentos, "credito"), _somar(movimentos, "hoje")
        lancs.append(_registrar("Aferição da etapa", "O valor apurado sai da conta estimada e vai para a conta a recolher.", [["estimado", novo]], [["recolher", novo]]))
        acumulado_novo, acumulado_hoje = r2(acumulado_novo + novo - credito), r2(acumulado_hoje + hoje)
        saida.append({
            "ano": etapa["ano"], "aliquota": aliquota, "movimentos": movimentos, "entrada": entrada, "margem": _somar(movimentos, "margem"), "base": _somar(movimentos, "base"),
            "novo": novo, "credito": credito, "hoje": hoje, "estimado": estimado, "acumulado_novo": acumulado_novo, "acumulado_hoje": acumulado_hoje, "lancamentos": diario(lancs),
        })
    todos = [m for e in saida for m in e["movimentos"]]
    entradas, estimado, novo, do_iof, importacao = _somar(saida, "entrada"), _somar(saida, "estimado"), _somar(saida, "novo"), _somar(todos, "iof"), _somar(todos, "importacao")
    diferenca = r2(acumulado_novo - acumulado_hoje)
    return {
        "etapas": saida, "hoje": acumulado_hoje, "margem": _somar(saida, "margem"), "base": _somar(saida, "base"), "novo": novo, "credito": _somar(saida, "credito"),
        "liquido": acumulado_novo, "diferenca": diferenca, "estimado": estimado, "ajuste_da_estimativa": r2(estimado - novo),
        "entradas": entradas, "iof": do_iof, "importacao": importacao, "cliente_hoje": r2(entradas + do_iof + importacao), "cliente_novo": entradas,
        "credito_do_cliente": max(0.0, novo) if perfil == "com_credito" else 0.0,
        # O reajuste do prêmio que devolve a companhia ao que ela tem hoje. A comissão acompanha o prêmio.
        "reajuste_neutro": diferenca / peso_do_preco if peso_do_preco > 0 else None,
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
