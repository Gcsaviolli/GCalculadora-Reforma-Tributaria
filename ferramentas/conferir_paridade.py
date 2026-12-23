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

from motor.regras import ANOS  # noqa: E402
from motor.registro import FUNCOES  # noqa: E402
from motor.corretor import REGIMES  # noqa: E402

TOLERANCIA = 1e-9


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
        caso("dividir", valor=reais(5000), partes=sorteio.randint(1, 60))

    comissoes = (0.01, 1000, 3374.99, 3375, 4583.33, 4583.34, 15000, 15000.01, 50000, 150000, 300000, 399999.99, 400000, 400000.01)
    for regime, ano, modo, c, iss in itertools.product(REGIMES, (2026, *ANOS), ("fora", "dentro"), comissoes, (0, 0.02, 0.05)):
        caso("calcular_corretor", comissao=c, regime=regime, ano=ano, aliquota_iss=iss, modo=modo, credito_compras=reais(c * 0.1), credito_pis_cofins=reais(c * 0.02))
    for regime, modo, destaca in itertools.product(REGIMES, ("fora", "dentro"), (True, False)):
        for _ in range(10):
            caso("calcular_nota", comissao=max(0.01, reais(3000)), regime=regime, modo=modo, destaca=destaca, ano=sorteio.choice([2027, 2028]))
    for _ in range(150):
        caso("calcular_estorno", comissao=reais(5000) + 0.01, meses_de_vigencia=sorteio.randint(0, 12), iss_da_base=sorteio.choice([0, 0.02, 0.05]), ano=sorteio.choice(ANOS))
        caso("calcular_mes_pessoa_fisica", comissao=reais(15000) + 0.01, ano=sorteio.choice([2026, *ANOS]), aliquota_iss=sorteio.choice([0, 0.02, 0.05]), modo=sorteio.choice(["fora", "dentro"]))
    for receita, ano in itertools.product((1, 180000, 180000.01, 600000, 2.5e6, 4.8e6, 4.8e6 + 1), (2026, 2027)):
        caso("simples_nacional", receita_anual=receita, ano=ano)

    ramos = json.loads((RAIZ / "dados/ramos.json").read_text(encoding="utf-8"))["ramos"]
    for r in ramos:
        iof = r["iof"] / 100
        for indices in r["cenarios"].values():
            for corretor in (False, True):
                caso("ramo_hoje", indices=indices, iof=iof, com_corretor=corretor)
                for ano, credito, reserva in itertools.product((2027, 2030, 2033), (False, True), (False, True)):
                    caso("ramo_novo", indices=indices, ano=ano, credito=credito, reserva=reserva, com_corretor=corretor)
            caso("calcular_apolice", premio=reais(20000) + 1, indices=indices, iof=iof, credito=r["publico"] == "pj")

    for a, b, c, d in itertools.product((False, True), repeat=4):
        for _ in range(12):
            p = reais(50000) + 1
            caso("simular_contrato", premio=p, sinistro=reais(p * 1.2), comissao=reais(p * 0.4), segurado_com_credito=a, identificado=b, corretor_regular=c, reparo=d)

    for _ in range(400):
        p, ano = reais(5e6), sorteio.choice(ANOS)
        compras = {"compras_pagas": reais(p * 0.1), "fracao_regular": round(sorteio.random(), 2)}
        caso("credito_de_compras", **compras)
        caso("calcular_seguradora", premios=p, sinistros_sem_credito=reais(p * 0.9), sinistros_com_credito=reais(p * 0.1), salvados=reais(p * 0.05), comissoes=reais(p * 0.3), restituicoes=reais(p * 0.05), cosseguro_cedido=reais(p * 0.05), resseguro_cedido=reais(p * 0.2), recuperacao_resseguro=reais(p * 0.1), rendimento_reservas=reais(p * 0.1), fracao_sem_credito=round(sorteio.random(), 2), base_negativa_anterior=reais(p * 0.05), ano=ano, **compras)
        caso("calcular_resseguradora", premios_aceitos=p, retrocessao=reais(p * 1.1), sinistros=reais(p), comissoes=reais(p * 0.3), tipo=sorteio.choice(["local", "admitida", "eventual"]), **compras)
        caso("calcular_previdencia", contribuicoes=p, fracao_provisao=round(sorteio.uniform(0.1, 1), 3), encargo_fundo=reais(p * 0.05), reversao_retida=reais(p * 0.01), beneficios_risco=reais(p * 0.2), restituicoes=reais(p * 0.05), intermediacao=reais(p * 0.03), modalidade=sorteio.choice(["vgbl", "pgbl", "risco"]), ano=ano, **compras)
        caso("calcular_capitalizacao", arrecadacao=p, cota_capitalizacao=round(sorteio.uniform(0, 0.9), 3), cota_sorteio=round(sorteio.uniform(0, 0.1), 3), prescricao_penalidades=reais(p * 0.02), reversao_retida=reais(p * 0.01), cancelamentos=reais(p * 0.03), intermediacao=reais(p * 0.05), cliente_com_credito=sorteio.random() > 0.5, ano=ano, **compras)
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


def main() -> int:
    casos = montar_casos()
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
    erros = [f"{c['funcao']}({json.dumps(c['entrada'])}){d}" for c, ts in zip(casos, resultados) for d in diferencas(FUNCOES[c["funcao"]](**c["entrada"]), ts)]
    faltam = FUNCOES.keys() - {c["funcao"] for c in casos}
    if erros or faltam:
        print(f"ERRO DE PARIDADE: {len(erros)} diferenças. Funções sem caso: {sorted(faltam)}")
        print("\n".join(f" - {e}" for e in erros[:20]))
        return 1
    print(f"OK: Python e TypeScript iguais em {len(casos)} casos e {len(FUNCOES)} funções.")
    for nome, n in sorted(Counter(c["funcao"] for c in casos).items()):
        print(f"  {nome}: {n}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
