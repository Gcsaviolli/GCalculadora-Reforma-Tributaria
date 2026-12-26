#!/usr/bin/env python3
"""Converte o arquivo oficial de alíquotas de ISS em dados/iss.json, só com a corretagem de seguros.

Baixe os dois arquivos em https://www.gov.br/nfse/pt-br/biblioteca/aliquotas (zip) e
https://www.gov.br/receitafederal/dados/municipios.csv, e rode:

    python ferramentas/atualizar_iss.py aliquotas.zip municipios.csv --data 2026-09-03

A parte "leis", preenchida à mão com o link de cada lei municipal, é mantida.
"""
from __future__ import annotations

import argparse
import csv
import io
import json
import zipfile
from pathlib import Path

DESTINO = Path(__file__).resolve().parent.parent / "dados/iss.json"
CODIGO = "10.01.02"


def ler_aliquotas(arquivo: Path, data: str) -> tuple[dict[str, tuple[str, str]], dict[str, tuple[float, str]]]:
    """Nome de cada município do arquivo e a alíquota da corretagem de seguros em vigor na data."""
    nomes: dict[str, tuple[str, str]] = {}
    vigentes: dict[str, tuple[float, str]] = {}
    with zipfile.ZipFile(arquivo) as pacote:
        for estado in (n for n in pacote.namelist() if n.endswith(".csv")):
            with pacote.open(estado) as f:
                for linha in csv.DictReader(io.TextIOWrapper(f, encoding="utf-8-sig"), delimiter=";"):
                    ibge = linha["codigo_ibge"]
                    nomes[ibge] = (linha["uf"], linha["nome_municipio"].strip())
                    fim = linha["dt_fim"][:10]
                    if linha["codigo_servico"] != f"{CODIGO}.000" or not linha["aliquota"] or (fim and fim < data):
                        continue
                    if ibge in vigentes:
                        raise SystemExit(f"Duas alíquotas em vigor para {nomes[ibge]}")
                    vigentes[ibge] = (float(linha["aliquota"].replace(",", ".")), linha["dt_ini"][:10])
    return nomes, vigentes


def ler_municipios(arquivo: Path) -> dict[str, tuple[str, str]]:
    """Tabela da Receita, para mostrar também quem ficou fora do cadastro."""
    with arquivo.open(encoding="latin-1", newline="") as f:
        linhas = list(csv.reader(f, delimiter=";"))[1:]
    return {ibge: (uf, nome.strip()) for _, ibge, _, nome, uf in linhas if uf != "EX"}


def montar(aliquotas: Path, municipios: Path, data: str) -> dict:
    nomes, vigentes = ler_aliquotas(aliquotas, data)
    todos = {**ler_municipios(municipios), **nomes}
    cadastro: dict[str, list] = {}
    for ibge, (uf, nome) in sorted(todos.items(), key=lambda x: (x[1][0], x[1][1])):
        aliquota, desde = vigentes.get(ibge, (None, None))
        inteira = int(aliquota) if aliquota is not None and aliquota == int(aliquota) else aliquota
        cadastro.setdefault(uf, []).append([nome, inteira, desde] if desde else [nome, None])
    leis = json.loads(DESTINO.read_text(encoding="utf-8"))["leis"] if DESTINO.exists() else []
    return {"arquivo": data, "codigo": CODIGO, "leis": leis, "cadastro": cadastro}


def escrever(dados: dict) -> str:
    """Um município por linha, para a comparação entre versões ficar legível."""
    curto = lambda x: json.dumps(x, ensure_ascii=False)  # noqa: E731
    leis = ",\n".join(f"    {curto(x)}" for x in dados["leis"])
    ufs = ",\n".join(f'    {curto(uf)}: [\n' + ",\n".join(f"      {curto(m)}" for m in lista) + "\n    ]" for uf, lista in dados["cadastro"].items())
    return f'{{\n  "arquivo": {curto(dados["arquivo"])},\n  "codigo": {curto(dados["codigo"])},\n  "leis": [\n{leis}\n  ],\n  "cadastro": {{\n{ufs}\n  }}\n}}\n'


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("aliquotas", type=Path)
    p.add_argument("municipios", type=Path)
    p.add_argument("--data", required=True, help="data do arquivo, no formato AAAA-MM-DD")
    a = p.parse_args()
    dados = montar(a.aliquotas, a.municipios, a.data)
    DESTINO.write_text(escrever(dados), encoding="utf-8")
    linhas = [m for lista in dados["cadastro"].values() for m in lista]
    print(f"{len(linhas)} municípios, {sum(m[1] is not None for m in linhas)} com alíquota no cadastro e {len(dados['leis'])} pela lei municipal")


if __name__ == "__main__":
    main()
