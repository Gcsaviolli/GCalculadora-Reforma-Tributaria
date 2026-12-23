#!/usr/bin/env python3
"""Roda toda a conferência obrigatória e mostra um quadro no fim. Sai com erro se algo falhar.

Uso: python ferramentas/conferir_tudo.py [--tela] [--navegador CAMINHO]

--tela abre todas as abas no navegador, no tamanho de computador e de celular, e confere também a acessibilidade.
"""
from __future__ import annotations

import argparse
import shutil
import subprocess
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent


def main() -> int:
    args = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    args.add_argument("--tela", action="store_true")
    args.add_argument("--navegador")
    op = args.parse_args()
    npm = [shutil.which("npm") or "npm", "--prefix", "painel", "run"]
    py = sys.executable
    # Cada grupo roda ao mesmo tempo. A tela fica por último porque precisa do build.
    grupos = [
        {
            "testes Python": [py, "-m", "pytest", "-q", "testes"],
            "testes TypeScript": [*npm, "test"],
            "tipos e build": [*npm, "build"],
            "paridade Python e TypeScript": [py, "ferramentas/conferir_paridade.py"],
        }
    ]
    if op.tela:
        grupos.append({"todas as abas em tela": [py, "ferramentas/conferir_tela.py", *(["--navegador", op.navegador] if op.navegador else [])]})

    def rodar(item: tuple[str, list[str]]) -> tuple[str, int, float, str]:
        nome, comando = item
        inicio = time.monotonic()
        x = subprocess.run(comando, cwd=RAIZ, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding="utf-8", errors="replace")
        return nome, x.returncode, time.monotonic() - inicio, x.stdout

    falhou = False
    quadro = []
    for grupo in grupos:
        if falhou:
            quadro += [f"NÃO RODOU  {nome}" for nome in grupo]
            continue
        with ThreadPoolExecutor(len(grupo)) as fila:
            for nome, codigo, segundos, saida in fila.map(rodar, grupo.items()):
                quadro.append(f"{'FALHOU' if codigo else 'OK':<9}  {nome} ({segundos:.0f} s)")
                if codigo:
                    falhou = True
                    print(f"===== {nome} =====\n{saida}")
    print("\n".join(quadro))
    return 1 if falhou else 0


if __name__ == "__main__":
    sys.exit(main())
