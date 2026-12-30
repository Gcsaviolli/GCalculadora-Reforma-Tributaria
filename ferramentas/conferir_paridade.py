#!/usr/bin/env python3
"""Confere se os motores Python e TypeScript dão o mesmo resultado, campo a campo, em uma grade ampla."""
from __future__ import annotations

import itertools
import json
import random
import shutil
import subprocess
import sys
from collections import Counter
from pathlib import Path
from typing import Any

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ))

from motor.base import r2  # noqa: E402
from motor.regras import ANOS, SERVICOS, carregar_regra_vertical  # noqa: E402
from motor.registro import FUNCOES  # noqa: E402
from motor.corretor import REGIMES  # noqa: E402
from motor.vida import carregar_movimentos  # noqa: E402

TOLERANCIA = 1e-9
COMPANHIA = json.loads((RAIZ / "dados/companhia.json").read_text(encoding="utf-8"))["contas"]
RITMO = json.loads((RAIZ / "dados/dere.json").read_text(encoding="utf-8"))
#: Entradas que os dois motores precisam recusar.
INVALIDAS: list[tuple[str, dict[str, Any]]] = [
    *(("calcular_corretor", {"comissao": 100, **x}) for x in ({"comissao": 0}, {"aliquota_iss": 0.06}, {"aliquota_iss": -0.01}, {"estorno": 100}, {"estorno": -1}, {"ano": 2034}, {"servico": "comum"}, {"regime": "pf", "ano": 2028, "servico": "comum"})),
    *(("comparar_autonomo", {"comissao": 5000, **x}) for x in ({"comissao": 0}, {"ano": 2028}, {"pro_labore": -1}, {"contador": -1})),
    ("calcular_nota", {"comissao": 100, "regime": "pf", "ano": 2029}),
    *(("calcular_carteira", {"premios": 100, "sinistros": 50, "comissoes": 10, **x}) for x in ({"participacao_pj": 1.1}, {"pj_com_credito": -0.1}, {"indenizacao_pj": 0}, {"comissao_pj": 0}, {"reajuste": -1})),
    *(("valor_apurado", x) for x in ({"lado": "X", "debito": 1, "credito": 1}, {"lado": "D", "debito": 10, "credito": 0, "ajuste_debito": 11}, {"lado": "C", "debito": 0, "credito": 10, "ajuste_credito": 11})),
    *(("rendimento_apurado", {"recebido": 1, "resgatado": 1, **x}) for x in ({"dias_em_cobertura": 31, "dias_em_carteira": 30}, {"dias_em_cobertura": 0, "dias_em_carteira": 0}, {"dias_em_cobertura": -1, "dias_em_carteira": 30})),
    ("fechar_base", {"receitas": 100, "deducoes": 0, "ano": 2029, "transicao": 10}),
    *(("calcular_seguradora", {"premios_recebidos": 100, "parte_com_credito": x}) for x in (1.1, -0.1)),
    ("calcular_vida", {"frente": "seguradora", "perfil": "sem_credito", "etapas": [{"ano": 2027, "corrido": [2, 1], "movimentos": [["premio", 10]]}]}),
]


def montar_casos() -> list[dict[str, Any]]:
    """Grade fixa mais sorteio com semente fixa. O resultado é sempre o mesmo."""
    sorteio = random.Random(214)
    casos: list[dict[str, Any]] = []

    def caso(funcao: str, **entrada: Any) -> None:
        casos.append({"funcao": funcao, "entrada": entrada})

    def reais(teto: float) -> float:
        return round(sorteio.uniform(0, teto), 2)

    ouro = json.loads((RAIZ / "testes/casos.json").read_text(encoding="utf-8"))["casos"]
    casos += [{"funcao": c["funcao"], "entrada": c["entrada"]} for c in ouro]

    for v in (0, 0.005, 0.015, 1.005, 2.005, 2.015, 2.675, 224.774999995, 1e-7, 1234567.895, -2.005, -0.004):
        caso("r2", valor=v)
    for _ in range(300):
        caso("r2", valor=sorteio.uniform(-1e6, 1e6))
        caso("tributo", valor=reais(50000), aliquota=sorteio.choice([0.0875, 0.001, 0.0885, 0.05, 0.0337333333]))

    comissoes = (0.01, 1000, 3374.99, 3375, 4583.33, 4583.34, 15000, 15000.01, 50000, 150000, 300000, 399999.99, 400000, 400000.01)
    for regime, ano, modo, c, iss in itertools.product(REGIMES, (2026, *ANOS), ("fora", "dentro"), comissoes, (0, 0.02, 0.05)):
        caso("calcular_corretor", comissao=c, regime=regime, ano=ano, aliquota_iss=iss, modo=modo, credito_compras=reais(c * 0.1), credito_pis_cofins=reais(c * 0.02), estorno=reais(c * 0.5) if c >= 1 and sorteio.random() < 0.5 else 0)
    for servico, regime, ano, modo in itertools.product(SERVICOS, ("pf", "presumido", "real"), (2026, 2027), ("fora", "dentro")):
        caso("calcular_corretor", comissao=max(0.01, reais(20_000)), regime=regime, ano=ano, aliquota_iss=sorteio.choice([0, 0.02, 0.05]), modo=modo, credito_compras=reais(200), servico=servico)
    for regime, modo, destaca in itertools.product(REGIMES, ("fora", "dentro"), (True, False)):
        for _ in range(10):
            caso("calcular_nota", comissao=max(0.01, reais(3000)), regime=regime, modo=modo, destaca=destaca, ano=sorteio.choice([2027, 2028]))
    for receita, ano in itertools.product((1, 180000, 180000.01, 600000, 2.5e6, 4.8e6, 4.8e6 + 1), (2026, 2027)):
        caso("simples_nacional", receita_anual=receita, ano=ano)

    tipos = list(carregar_regra_vertical("resseguradoras")["parametros"]["tipos"])
    for _ in range(400):
        p, ano = reais(5e6), sorteio.choice(ANOS)
        compras = {"compras_pagas": reais(p * 0.1), "fracao_regular": round(sorteio.random(), 2)}
        caso("credito_de_compras", **compras)
        caso("calcular_seguradora", premios_recebidos=p, premios_emitidos=sorteio.choice([None, reais(p * 2)]), aumento_ppng=round(sorteio.uniform(-0.3, 0.6) * p, 2), parte_com_credito=sorteio.choice([0, 1, round(sorteio.random(), 2)]), sinistros_sem_credito=reais(p * 0.9), sinistros_com_credito=reais(p * 0.1), salvados=reais(p * 0.05), comissoes=reais(p * 0.3), restituicoes=reais(p * 0.05), cosseguro_cedido=reais(p * 0.05), resseguro_cedido=reais(p * 0.2), recuperacao_resseguro=reais(p * 0.1), rendimento_reservas=reais(p * 0.1), base_negativa_anterior=reais(p * 0.05), ano=ano, **compras)
        caso("fechar_base", receitas=p, deducoes=reais(p * 1.4), ano=ano, transicao=sorteio.choice([0, reais(p * 0.2)]) if ano < 2029 else 0, aplicacoes=reais(p * 0.1), negativa_ibs=reais(p * 0.2), negativa_cbs=reais(p * 0.2))
        caso("pis_cofins_do_mes", emitidos=p, aumento_ppng=round(sorteio.uniform(-0.3, 0.8) * p, 2), indenizacoes=reais(p * 0.7), cedidos=reais(p * 0.2))
        caso("valor_apurado", lado=sorteio.choice("DC"), debito=(d := reais(p)), credito=(c := reais(p)), ajuste_debito=reais(d), ajuste_credito=reais(c))
        caso("rendimento_apurado", recebido=reais(9000), resgatado=reais(9000), dias_em_carteira=(dias := sorteio.randint(1, 400)), dias_em_cobertura=sorteio.randint(0, dias))
        caso("calcular_resseguradora", premios_aceitos=p, retrocessao=reais(p * 1.1), sinistros=reais(p), comissoes=reais(p * 0.3), tipo=sorteio.choice(tipos), aumento_ppng=round(sorteio.uniform(-0.3, 0.6) * p, 2), **compras)

    # A companhia inteira, a DeRE de cada mês e a carteira por cliente, com fatores sorteados e nos extremos.
    for i in range(120):
        extremo = i < 40
        clientes = {
            "participacao_pj": sorteio.choice([0, 1]) if extremo else round(sorteio.random(), 2), "pj_com_credito": sorteio.choice([0, 1]) if extremo else round(sorteio.random(), 2),
            "indenizacao_pj": round(sorteio.uniform(0.01, 3), 2), "comissao_pj": round(sorteio.uniform(0.01, 3), 2),
        }
        ano, regular, iof = sorteio.choice(ANOS), round(sorteio.random(), 2), sorteio.choice([0, 0.0038, 0.0738])
        p = reais(5e6)
        caso("calcular_carteira", premios=p, sinistros=reais(p * 1.2), comissoes=reais(p * 0.4), salvados=reais(p * 0.1), rendimento_reservas=reais(p * 0.1), reajuste=sorteio.choice([0, 0.03, -0.02]), iof=iof, ano=ano, **clientes)
        contas = COMPANHIA if i % 2 else {k: r2(v * sorteio.uniform(0.3, 1.7)) for k, v in COMPANHIA.items()}
        caso("calcular_companhia", contas=contas, ritmo=RITMO, reajuste=sorteio.choice([0, 0.05, -0.03]), ir_efetivo=0.35, fracao_regular=regular, iof=iof, ano=ano, **clientes)
        if i % 4 == 0:
            caso("dere_do_ano", contas=contas, ritmo=RITMO, fracao_regular=regular, ano=(ano_da_dere := sorteio.choice(ANOS)), transicao=ano_da_dere < 2029, **clientes)
            caso("calcular_reajuste", contas=contas, ritmo=RITMO, reajuste=sorteio.choice([0, 0.0294, 0.0738]), fracao_regular=regular, iof=iof, ano=ano, **clientes)

    # Um mês mexido à mão, como na tela da DeRE: partindo do mês do exemplo, cada fato sobe, desce ou some.
    for x in FUNCOES["dere_do_ano"](COMPANHIA, RITMO, transicao=True)["meses"]:
        for _ in range(8):
            fatos = json.loads(json.dumps(x["fatos"]))
            for g in ("sem", "com"):
                fatos[g] = {k: v if k == "taxa" else r2(v * sorteio.choice([0, 0.5, 1, 1, 2.35])) for k, v in fatos[g].items()} | {"cosseguro": reais(1e6)}
            caso("dere_do_mes", fatos=fatos, saldos=x["saldos_iniciais"], ano=2027, negativas=x["negativas_iniciais"], credito_anterior=x["credito_inicial"])

    # Quem vive de comissão: os degraus da tabela do IR e valores sorteados nos quatro caminhos.
    for v in (0.01, 1743, 2428.8, 3036, 5000, 5000.01, 7350, 7350.01, 8475.55, 20000, 62500, 62500.01, 90000):
        caso("ir_do_mes", rendimento=v, inss=reais(900), despesas=reais(v * 0.05))
        for ano, modo in itertools.product((2026, 2027), ("fora", "dentro")):
            caso("comparar_autonomo", comissao=v, ano=ano, modo=modo, contador=300)
    for _ in range(300):
        c = max(0.01, reais(sorteio.choice([8000, 60000, 420000])))
        caso("ir_do_mes", rendimento=c, inss=reais(932), despesas=reais(c * 0.1))
        caso("comparar_autonomo", comissao=c, ano=sorteio.choice([2026, 2027]), aliquota_iss=sorteio.choice([0, 0.02, 0.05]), modo=sorteio.choice(["fora", "dentro"]), pro_labore=sorteio.choice([None, 0, reais(9000)]), contador=reais(900), credito_compras=reais(c * 0.02), servico=sorteio.choice(SERVICOS))
    for ano, modo, iss, contador in itertools.product((2026, 2027), ("fora", "dentro"), (0.02, 0.05), (0, 300, 500)):
        caso("virada_autonomo", ano=ano, modo=modo, aliquota_iss=iss, contador=contador)
    caso("virada_autonomo", de="simples", para="presumido", contador=300)

    # A vida: todos os contratos da página e contratos sorteados com qualquer movimento de cada frente.
    vidas = json.loads((RAIZ / "dados/vidas.json").read_text(encoding="utf-8"))
    for frente, regra in carregar_movimentos().items():
        if not isinstance(regra, dict):
            continue
        for p in vidas[frente]:
            etapas = [{k: e[k] for k in ("ano", "corrido", "movimentos") if k in e} for e in p["etapas"]]
            caso("calcular_vida", frente=frente, perfil=p["perfil"], etapas=etapas, iof=p.get("iof", 0), margem_estimada=p.get("margem_estimada", 1))
        # A vigência não é movimento digitado: o motor a tira de "corrido".
        classes = [c for c in regra["movimentos"] if c != "vigencia"]
        for perfil, estimada in itertools.product(regra["perfis"], (1, 0, 0.37)):
            for _ in range(60):
                etapas = [
                    {"ano": ano, "corrido": sorteio.choice([[0, 1], [12, 12], [5, 7], [1, 3]]), "movimentos": [[c, reais(9000)] for c in sorteio.sample(classes, sorteio.randint(0, 4))]}
                    for ano in sorted(sorteio.choices(ANOS, k=sorteio.randint(1, 6)))
                ]
                caso("calcular_vida", frente=frente, perfil=perfil, etapas=etapas, iof=sorteio.choice([0, 0.0038, 0.0738]), margem_estimada=estimada)
    for regime, receita in itertools.product(REGIMES, (3000, 50000, 400000, 400000.01)):
        for _ in range(12):
            etapas = [{"ano": ano, "movimentos": [round(sorteio.uniform(-500, 3000), 2) for _ in range(sorteio.randint(0, 3))]} for ano in ANOS]
            caso("calcular_vida_corretor", etapas=etapas, regime=regime, receita_mensal=receita, aliquota_iss=sorteio.choice([0, 0.02, 0.05]), modo=sorteio.choice(["fora", "dentro"]))
    return casos


def diferencas(py: Any, ts: Any, caminho: str = "", nomes: tuple[str, str] = ("Python", "TypeScript")) -> list[str]:
    """Compara estrutura, textos e números. Campo ausente em um dos lados também é erro."""
    if isinstance(py, dict) and isinstance(ts, dict):
        if py.keys() != ts.keys():
            return [f"{caminho}: campos diferentes {sorted(py.keys() ^ ts.keys())}"]
        return [d for k in py for d in diferencas(py[k], ts[k], f"{caminho}.{k}", nomes)]
    if isinstance(py, (list, tuple)) and isinstance(ts, list):
        if len(py) != len(ts):
            return [f"{caminho}: {len(py)} itens em {nomes[0]} e {len(ts)} em {nomes[1]}"]
        return [d for i, (a, b) in enumerate(zip(py, ts)) for d in diferencas(a, b, f"{caminho}[{i}]", nomes)]
    numeros = all(isinstance(x, (int, float)) and not isinstance(x, bool) for x in (py, ts))
    if (abs(py - ts) <= TOLERANCIA) if numeros else (type(py) is type(ts) and py == ts):
        return []
    return [f"{caminho}: {nomes[0]}={py!r} e {nomes[1]}={ts!r}"]


def responder(funcao: str, entrada: dict[str, Any]) -> Any:
    """Entrada recusada também é resposta: os dois motores precisam recusar a mesma."""
    try:
        return FUNCOES[funcao](**entrada)
    except ValueError:
        return {"recusado": True}


def main() -> int:
    casos = montar_casos()
    validos = len(casos)
    casos += [{"funcao": f, "entrada": e} for f, e in INVALIDAS]
    # No Windows o npx é um .cmd, e a saída precisa ser lida em UTF-8.
    npx = shutil.which("npx") or "npx"
    proc = subprocess.run([npx, "tsx", "src/motor/cli.ts"], cwd=RAIZ / "painel", input=json.dumps(casos), capture_output=True, text=True, encoding="utf-8")
    if proc.returncode:
        print(proc.stderr, file=sys.stderr)
        return 1
    resultados = json.loads(proc.stdout)
    if len(resultados) != len(casos):
        print(f"ERRO: {len(casos)} casos enviados e {len(resultados)} devolvidos")
        return 1
    respostas = [responder(**c) for c in casos]
    erros = [f"{c['funcao']}({json.dumps(c['entrada'])}){d}" for c, py, ts in zip(casos, respostas, resultados) for d in diferencas(py, ts)]
    erros += [f"{c['funcao']}({json.dumps(c['entrada'])}): deveria ser recusado" for c, py in zip(casos[validos:], respostas[validos:]) if py != {"recusado": True}]
    # Recusa em caso sorteado só acontece em companhia sem margem. Mais que isso é conta quebrada nos dois lados.
    recusados = sum(py == {"recusado": True} for py in respostas[:validos])
    if recusados > validos / 1000:
        erros.append(f"{recusados} casos válidos recusados pelos dois motores")
    faltam = FUNCOES.keys() - {c["funcao"] for c in casos}
    if erros or faltam:
        print(f"ERRO DE PARIDADE: {len(erros)} diferenças. Funções sem caso: {sorted(faltam)}")
        print("\n".join(f" - {e}" for e in erros[:20]))
        return 1
    print(f"OK: Python e TypeScript iguais em {validos} casos e {len(FUNCOES)} funções. Os dois recusam as mesmas {len(INVALIDAS)} entradas inválidas.")
    for nome, n in sorted(Counter(c["funcao"] for c in casos).items()):
        print(f"  {nome}: {n}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
