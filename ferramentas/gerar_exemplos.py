#!/usr/bin/env python3
"""Constrói os exemplos das empresas GCS a partir de dados/gcs/premissas.json.

Nenhum valor vem de empresa, de base pública ou de média de mercado. As premissas são inventadas, em números
redondos, e tudo o mais sai de partidas dobradas: a DRE e o balanço são a soma dos lançamentos.

Uso: python3 ferramentas/gerar_exemplos.py [--conferir]
"""
from __future__ import annotations

import itertools
import json
import sys
from collections import defaultdict
from pathlib import Path
from typing import Any

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ))

from motor.regras import aliquota_corretagem, aliquota_financeira, carregar_aliquotas  # noqa: E402
from motor.companhia import ramo_hoje, ramo_novo  # noqa: E402

PREMISSAS = json.loads((RAIZ / "dados/gcs/premissas.json").read_text(encoding="utf-8"))
P = PREMISSAS["companhia"]
RAMOS = PREMISSAS["ramos"]
REGRAS = carregar_aliquotas()
PC = REGRAS["regra_atual"]["pis_cofins_companhia"]
COFINS = 0.04  # Cofins de 4% e PIS de 0,65% somam os 4,65% da companhia.
CBS = aliquota_financeira(2027)["total"]
RENDIMENTO = REGRAS["estimativas"]["rendimento_anual_das_reservas"]
AVISO = "GCS Seguradora e GCS Corretora são fictícias. Todos os valores foram inventados para o exemplo. Nenhum vem de empresa, de base pública ou de média de mercado."

CONTAS = {
    "11131": "Bancos", "113111": "Prêmios a receber", "118111": "Comissão diferida", "11511": "Salvados à venda", "11415": "Ressarcimentos a receber",
    "21124": "IOF a recolher", "21163": "Cofins a recolher", "21164": "PIS a recolher", "2125111": "Comissões, prêmio não recebido", "21241": "Comissões a pagar",
    "2161111": "PPNG", "2161511": "Sinistros a liquidar (PSL)", "2161611": "Sinistros não avisados (IBNR)", "21617": "Despesas relacionadas (PDR)",
    "21167": "CBS calculada ou estimada", "21127": "CBS a recolher", "3111111": "Prêmios emitidos", "3118111": "Variação da PPNG", "3141111": "Comissões",
    "3145111": "Variação da comissão diferida", "3131111": "Indenizações avisadas", "313511": "Variação do IBNR", "313": "Despesas e assistência em sinistros",
    "313311": "Salvados", "313411": "Ressarcimentos", "3551211": "Despesa de Cofins", "3551212": "Despesa de PIS",
}
PATRIMONIAIS = [c for c in CONTAS if c[0] in "12" and c != "11131"]


def cenarios(indices: list[float]) -> dict[str, list[float]]:
    """O caso-base e quatro variações, para mostrar quanto a conta depende do sinistro e da comissão."""
    s, c, cessao, rec, prov = indices
    sin = lambda k: [round(s * k, 4), c, cessao, round(rec * k, 4), prov]  # noqa: E731
    com = lambda k: [s, round(c * k, 4), cessao, rec, prov]  # noqa: E731
    return {"base": indices, "sinistro_menor": sin(0.8), "sinistro_maior": sin(1.2), "comissao_menor": com(0.8), "comissao_maior": com(1.2)}


def sinal(r: dict[str, Any], variacoes: dict[str, list[float]]) -> str:
    """Cai ou sobe só quando a direção é a mesma em todos os cenários e opções da aba Ramos."""
    direcoes = {
        ramo_novo(i, 2027, reserva=reserva, com_corretor=corretor)["total"] < ramo_hoje(i, r["iof"] / 100, corretor)["total"]
        for i, reserva, corretor in itertools.product(variacoes.values(), (True, False), (True, False))
    }
    return "depende" if len(direcoes) > 1 else "cai" if direcoes.pop() else "sobe"


def soma(indice: int, peso: str = "todos") -> float:
    """Média do índice na carteira, ponderada pelo prêmio. peso separa quem não toma crédito."""
    fracao = {"pf": 1.0, "ambos": 0.5, "pj": 0.0}
    total = sum(r["premio_milhoes"] for r in RAMOS)
    return sum(r["premio_milhoes"] * r["indices"][indice] * (fracao[r["publico"]] if peso == "sem_credito" else 1) for r in RAMOS) / total


PREMIO_BASE = round(sum(r["premio_milhoes"] for r in RAMOS) * 1e6)
IOF_MEDIO = sum(r["premio_milhoes"] * r["iof"] / 100 for r in RAMOS) * 1e6 / PREMIO_BASE
SEM_CREDITO = sum(r["premio_milhoes"] * {"pf": 1, "ambos": 0.5, "pj": 0}[r["publico"]] for r in RAMOS) * 1e6 / PREMIO_BASE
COMISSAO = soma(1)


def premio(ano: int) -> int:
    return round(PREMIO_BASE * P["premio_por_ano"][str(ano)])


def sinistralidade(ano: int, peso: str = "todos") -> float:
    return soma(0, peso) * P["sinistro_por_ano"][str(ano)]


def base_pis_cofins(ano: int) -> float:
    """Fração do prêmio ganho: prêmio retido menos sinistro retido."""
    k = P["sinistro_por_ano"][str(ano)]
    return 1 - soma(2) - (soma(0) - soma(3)) * k


def estoques(ano: int) -> dict[str, int]:
    """Saldos de fim de ano. São proporções fixas do movimento do ano."""
    e, s = premio(ano), premio(ano) * sinistralidade(ano)
    iof = e * IOF_MEDIO
    mes = e * base_pis_cofins(ano) / 12
    return {
        "113111": round((e + iof) * P["parcelas_a_receber"]), "118111": round(e * COMISSAO * P["ppng"]),
        "11511": round(s * P["salvados"] * P["salvados_em_estoque"]), "11415": round(s * P["ressarcimentos"] * 0.5),
        "21124": round(iof * P["parcelas_a_receber"]) + round(iof / 12), "21163": round(mes * COFINS), "21164": round(mes * (PC - COFINS)),
        "2125111": round(e * COMISSAO * P["parcelas_a_receber"]), "21241": 0, "2161111": round(e * P["ppng"]),
        "2161511": round(s * P["sinistros_a_pagar"]), "2161611": round(s * P["ibnr"]), "21617": round(s * P["despesas_de_sinistro_a_pagar"]),
        "21167": 0, "21127": 0,
    }


class Livro:
    """Razão em partidas dobradas. Saldo devedor é positivo."""

    def __init__(self, abertura: dict[str, int]) -> None:
        self.saldo: dict[str, int] = defaultdict(int, abertura)
        self.inicio = dict(self.saldo)
        self.debito: dict[str, int] = defaultdict(int)
        self.credito: dict[str, int] = defaultdict(int)
        self.eventos: list[dict[str, Any]] = []

    def lancar(self, evento: str, debitos: list[tuple[str, int]], creditos: list[tuple[str, int]], base: str = "", regra: str = "vigor", valor: str = "premissa", fase: str = "", publico: bool = True) -> None:
        debitos, creditos = ([(c, v) for c, v in lado if v] for lado in (debitos, creditos))
        if not debitos and not creditos:
            return
        if sum(v for _, v in debitos) != sum(v for _, v in creditos):
            raise ValueError(f"Lançamento não fecha: {evento}")
        for c, v in debitos:
            self.saldo[c] += v
            self.debito[c] += v
        for c, v in creditos:
            self.saldo[c] -= v
            self.credito[c] += v
        if publico:
            self.eventos.append({"e": evento, "d": [list(x) for x in debitos], "c": [list(x) for x in creditos], "b": base, "o": regra, "v": valor, "f": fase})

    def movimento(self, conta: str) -> int:
        return self.credito[conta] - self.debito[conta]


def abertura_2024() -> dict[str, int]:
    s = {c: v if c[0] == "1" else -v for c, v in estoques(2024).items()}
    s.update({"11131": P["caixa"], "aplicacoes": P["aplicacoes_em_2024"], "imobilizado": P["imobilizado"], "intangivel": P["intangivel"], "obrigacoes": -P["obrigacoes_a_pagar"], "ir_a_pagar": -4_000_000})
    s["patrimonio"] = -sum(s.values())
    return s


def despesas_gerais(l: Livro, ano: int, ganho: int, lucro_anterior: int) -> dict[str, int]:
    """O que não aparece no diário da página: resseguro, administração, investimentos, IR e dividendos."""
    k = P["sinistro_por_ano"][str(ano)]
    cessao, recuperacao = round(ganho * soma(2)), round(ganho * soma(3) * k)
    v = {
        "cessao": -cessao, "recuperacao": recuperacao, "administrativas": -round(ganho * P["despesas_administrativas"]), "operacionais": -round(ganho * P["outras_despesas_operacionais"]),
        "outros_tributos": -round(ganho * P["outros_tributos"]), "receitas_financeiras": round(l.inicio["aplicacoes"] * RENDIMENTO), "despesas_financeiras": -round(ganho * P["despesas_financeiras"]),
    }
    for nome, x in v.items():
        l.lancar(nome, [("11131", x)] if x > 0 else [("resultado_" + nome, -x)], [("resultado_" + nome, x)] if x > 0 else [("11131", -x)], publico=False)
    operacional = -sum(s for c, s in l.saldo.items() if c[0] == "3" or c.startswith("resultado_"))
    v["operacional"] = operacional
    v["participacoes"] = -round(operacional * P["participacoes"])
    tributavel = operacional + v["participacoes"]
    v["irpj"], v["csll"] = -round(tributavel * P["irpj"]), -round(tributavel * P["csll"])
    v["lucro"] = operacional + v["participacoes"] + v["irpj"] + v["csll"]
    ir = -v["irpj"] - v["csll"]
    a_pagar = round(ir * P["imposto_a_pagar"])
    l.lancar("Participações", [("resultado_fim", -v["participacoes"])], [("11131", -v["participacoes"])], publico=False)
    l.lancar("IRPJ e CSLL", [("resultado_fim", ir)], [("ir_a_pagar", ir)], publico=False)
    l.lancar("Pagamento de IRPJ e CSLL", [("ir_a_pagar", ir - a_pagar - (l.saldo["ir_a_pagar"] + ir))], [("11131", ir - a_pagar - (l.saldo["ir_a_pagar"] + ir))], publico=False)
    dividendos = round(lucro_anterior * P["dividendos"])
    l.lancar("Dividendos", [("patrimonio", dividendos)], [("11131", dividendos)], publico=False)
    v["dividendos"] = dividendos
    sobra = l.saldo["11131"] - P["caixa"]
    l.lancar("Aplicação da sobra de caixa", [("aplicacoes", sobra)] if sobra > 0 else [("11131", -sobra)], [("11131", sobra)] if sobra > 0 else [("aplicacoes", -sobra)], publico=False)
    return v


def emitir(l: Livro, e: int, iof: int, comissao: int, reverte: int, apropria: int, fase: str = "", com_iof: bool = True) -> None:
    v = "projetado" if fase else "premissa"
    base = f"IOF de cada ramo, {IOF_MEDIO * 100:.2f}% na média da carteira.".replace(".", ",", 1) if com_iof else "Prêmio comercial, sem tributo. A CBS só entra no caixa."
    l.lancar("Emissão das apólices", [("113111", e + iof)], [("3111111", e), ("21124", iof)], base, "vigor" if com_iof else "proposta", v, fase)
    l.lancar("Constituição da PPNG", [("3118111", e)], [("2161111", e)], "Pelo prêmio comercial emitido." if com_iof else "Pelo prêmio comercial, sem a CBS.", valor=v, fase=fase)
    l.lancar("Reversão da PPNG pela vigência", [("2161111", reverte)], [("3118111", reverte)], "Carteira estável: reverte o que constitui." if fase else "O que sobra no resultado é o prêmio ganho.", valor=v, fase=fase)
    l.lancar("Comissão sobre o prêmio emitido", [("3141111", comissao)], [("2125111", comissao)], "Fica nesta conta até o prêmio entrar.", valor=v, fase=fase)
    l.lancar("Diferimento da comissão", [("118111", comissao)], [("3145111", comissao)], "Difere pela vigência, como a PPNG.", valor=v, fase=fase)
    l.lancar("Apropriação da comissão", [("3145111", apropria)], [("118111", apropria)], "Parcela da vigência decorrida.", valor=v, fase=fase)


def ano_de_regra_atual(abertura: dict[str, int], ano: int, lucro_anterior: int) -> tuple[Livro, dict[str, int], dict[str, int]]:
    l, fim = Livro(abertura), estoques(ano)
    e = premio(ano)
    iof, comissao = round(e * IOF_MEDIO), round(e * COMISSAO)
    inicio = lambda c: -l.inicio[c]  # noqa: E731
    ganho = inicio("2161111") + e - fim["2161111"]
    emitir(l, e, iof, comissao, ganho, l.inicio["118111"] + comissao - fim["118111"])
    recebido = l.saldo["113111"] - fim["113111"]
    l.lancar("Recebimento dos prêmios", [("11131", recebido)], [("113111", recebido)], "Saldo inicial mais emissão menos saldo final.", valor="derivado")
    pago = -l.saldo["21124"] - fim["21124"]
    l.lancar("Recolhimento do IOF", [("21124", pago)], [("11131", pago)], "IOF contido no prêmio recebido.", valor="derivado")
    devida = -l.saldo["2125111"] - fim["2125111"]
    l.lancar("Comissão devida após o recebimento", [("2125111", devida)], [("21241", devida)], "Transfere para a conta a pagar.", valor="derivado")
    l.lancar("Pagamento da comissão", [("21241", devida)], [("11131", devida)], "Saldo inicial mais comissão menos saldo final.", valor="derivado")
    s = round(ganho * sinistralidade(ano))
    salvados, ressarcimentos, assistencia, relacionadas = (round(s * P[c]) for c in ("salvados", "ressarcimentos", "assistencia", "despesas_de_sinistro"))
    ibnr = fim["2161611"] - inicio("2161611")
    avisos = s + salvados + ressarcimentos - assistencia - relacionadas - ibnr
    l.lancar("Aviso dos sinistros", [("3131111", avisos)], [("2161511", avisos)], "Administrativos e judiciais.")
    l.lancar("Variação do IBNR", [("313511", ibnr)] if ibnr > 0 else [("2161611", -ibnr)], [("2161611", ibnr)] if ibnr > 0 else [("313511", -ibnr)], "Sinistros ocorridos e não avisados.")
    l.lancar("Despesas relacionadas a sinistros", [("313", relacionadas)], [("21617", relacionadas)], "Subconta de resultado não localizada, entra no grupo 313.")
    l.lancar("Assistência ao segurado", [("313", assistencia)], [("11131", assistencia)], "Supõe pagamento no mês.")
    for evento, conta in (("Pagamento das indenizações", "2161511"), ("Pagamento das despesas de sinistros", "21617")):
        v = -l.saldo[conta] - fim[conta]
        l.lancar(evento, [(conta, v)], [("11131", v)], "Saldo inicial mais avisos menos saldo final.", valor="derivado")
    for entrada, saida, valor, conta, resultado, base in (
        ("Salvados recuperados", "Venda dos salvados", salvados, "11511", "313311", "Pelo menor entre custo e valor justo menos venda."),
        ("Ressarcimentos", "Recebimento dos ressarcimentos", ressarcimentos, "11415", "313411", "Valor acordado com o responsável."),
    ):
        l.lancar(entrada, [(conta, valor)], [(resultado, valor)], base)
        v = l.saldo[conta] - fim[conta]
        l.lancar(saida, [("11131", v)], [(conta, v)], "Saldo inicial mais entradas menos saldo final.", valor="derivado")
    base_pc = ganho * base_pis_cofins(ano)
    cofins, pis = round(base_pc * COFINS), round(base_pc * (PC - COFINS))
    l.lancar("PIS e Cofins do período", [("3551211", cofins), ("3551212", pis)], [("21163", cofins), ("21164", pis)], "4,65% do prêmio ganho retido menos sinistros retidos.")
    a, b = -l.saldo["21163"] - fim["21163"], -l.saldo["21164"] - fim["21164"]
    l.lancar("Recolhimento de PIS e Cofins", [("21163", a), ("21164", b)], [("11131", a + b)], "O último mês fica a recolher.", valor="derivado")
    v = despesas_gerais(l, ano, ganho, lucro_anterior)
    return l, v, {"emitido": e, "ganho": ganho, "sinistro": s, "comissao": -l.movimento("3141111") - l.movimento("3145111"), "pc": cofins + pis, "trib": cofins + pis - v["outros_tributos"], "iof": iof}


def ano_da_virada(abertura: dict[str, int], lucro_anterior: int, antigas_com_cbs: bool) -> tuple[Livro, dict[str, int], dict[str, Any]]:
    l = Livro(abertura)
    e, c, s = premio(2027), premio(2027) * COMISSAO, premio(2027) * sinistralidade(2027)
    texto_sinistro = f"Sinistro líquido de {sinistralidade(2027) * 100:.1f}% do prêmio ganho, como em 2026.".replace(".", ",", 1)

    def parte(fase: str, fracao: float, com_iof: bool) -> tuple[int, int]:
        emitido, iof = round(e * fracao), round(e * fracao * IOF_MEDIO) if com_iof else 0
        comissao, sinistro = round(c * fracao), round(s * fracao)
        emitir(l, emitido, iof, comissao, emitido, comissao, fase, com_iof)
        o = {"valor": "projetado", "fase": fase}
        l.lancar("Comissão devida após o recebimento", [("2125111", comissao)], [("21241", comissao)], "Transfere para a conta a pagar.", **o)
        l.lancar("Pagamento da comissão", [("21241", comissao)], [("11131", comissao)], "Dedutível da base quando paga.", **o)
        salvados, ressarcimentos = round(sinistro * P["salvados"]), round(sinistro * P["ressarcimentos"])
        atendimento = round(sinistro * (P["assistencia"] + P["despesas_de_sinistro"]))
        avisos = sinistro + salvados + ressarcimentos - atendimento
        l.lancar("Aviso dos sinistros", [("3131111", avisos)], [("2161511", avisos)], texto_sinistro, **o)
        l.lancar("Assistência e despesas de sinistros", [("313", atendimento)], [("11131", atendimento)], "Supõe pagamento no período.", **o)
        l.lancar("Pagamento das indenizações", [("2161511", avisos)], [("11131", avisos)], "Só deduz da base o de quem não toma crédito.", **o)
        l.lancar("Venda de salvados e ressarcimentos", [("11131", salvados + ressarcimentos)], [("313311", salvados), ("313411", ressarcimentos)], "Reduzem o sinistro líquido usado na base.", **o)
        return emitido, iof

    velha, nova = "jan e fev", "mar a dez"
    emitido, iof = parte(velha, 2 / 12, True)
    l.lancar("Recebimento dos prêmios", [("11131", emitido + iof)], [("113111", emitido + iof)], "Com IOF dentro.", valor="projetado", fase=velha)
    parcelas_iof = round(e * IOF_MEDIO * P["parcelas_a_receber"])
    pago = -l.saldo["21124"] - parcelas_iof
    l.lancar("Recolhimento do IOF", [("21124", pago)], [("11131", pago)], "Últimos recolhimentos.", valor="projetado", fase=velha)
    base_pc = e * base_pis_cofins(2027) / 6
    cofins, pis = round(base_pc * COFINS), round(base_pc * (PC - COFINS))
    l.lancar("PIS e Cofins de janeiro e fevereiro", [("3551211", cofins), ("3551212", pis)], [("21163", cofins), ("21164", pis)], "4,65% do prêmio ganho retido menos sinistros retidos.", valor="projetado", fase=velha)
    a, b = -l.saldo["21163"], -l.saldo["21164"]
    l.lancar("Recolhimento final de PIS e Cofins", [("21163", a), ("21164", b)], [("11131", a + b)], "Fevereiro é pago em março. A conta zera.", valor="projetado", fase=velha)

    l.lancar("Baixa do IOF das parcelas a vencer", [("21124", parcelas_iof)], [("113111", parcelas_iof)], "O IOF nasce no recebimento do prêmio. A SUSEP veda cobrar tributo que deixou de incidir.", "interpretacao", "projetado", nova)
    antigas = l.saldo["113111"]
    parte(nova, 10 / 12, False)
    recebido = l.saldo["113111"] - antigas  # O fim do ano fica com o mesmo volume de parcelas a receber.
    na_base = recebido if antigas_com_cbs else recebido - antigas
    provisoes = -sum(l.saldo[x] for x in ("2161111", "2161511", "2161611", "21617"))
    cobertura = provisoes - antigas - l.saldo["118111"]
    rendimento = round(cobertura * RENDIMENTO * 10 / 12 * SEM_CREDITO)
    dsin = round(e * sinistralidade(2027, "sem_credito") * 10 / 12)
    historico = (sinistralidade(2025) + sinistralidade(2026)) / 2
    dcom = round(na_base * COMISSAO)
    base = na_base + rendimento - dsin - dcom
    estimada = round((base + dsin - dsin * historico / sinistralidade(2027)) * CBS)
    aferida = round(base * CBS)
    o = {"valor": "projetado", "fase": nova}
    if antigas_com_cbs:
        l.lancar("Recebimento dos prêmios", [("11131", recebido + estimada)], [("113111", recebido), ("21167", estimada)], "Todas as parcelas com CBS estimada, inclusive as antigas.", "proposta", **o)
    else:
        l.lancar("Recebimento de parcelas antigas", [("11131", antigas)], [("113111", antigas)], "Emitidas até fevereiro. Sem CBS, pela leitura do art. 408.", "interpretacao", **o)
        l.lancar("Recebimento de parcelas novas", [("11131", na_base + estimada)], [("113111", na_base), ("21167", estimada)], "CBS estimada com os sinistros de 2025 e 2026.", "proposta", **o)
    l.lancar("Aferição mensal da CBS", [("21167", aferida)], [("21127", aferida)], "10,85% da margem de caixa: prêmio e rendimento menos sinistro e comissão dedutíveis.", "proposta", **o)
    recolhido = aferida - round(aferida / 10)
    l.lancar("Recolhimento da CBS", [("21127", recolhido)], [("11131", recolhido)], "Dezembro fica a recolher. Sem créditos de compras.", "proposta", **o)
    v = despesas_gerais(l, 2027, e, lucro_anterior)
    antes = round(e * 10 / 12 * (IOF_MEDIO + base_pis_cofins(2027) * PC))
    k = {"emitido": e, "base": base, "estimada": estimada, "aferida": aferida, "dif": estimada - aferida, "antes": antes, "velho": antigas, "fin": rendimento, "cobertura": cobertura, "sem_credito": SEM_CREDITO, "sin": sinistralidade(2027), "hist": historico, "com": COMISSAO, "premio": na_base, "dsin": dsin, "dcom": dcom, "pc": cofins + pis}
    return l, v, k


def fechar(l: Livro) -> dict[str, int]:
    """Leva o resultado ao patrimônio e devolve a abertura do ano seguinte."""
    s = {c: v for c, v in l.saldo.items() if not (c[0] == "3" or c.startswith("resultado_"))}
    s["patrimonio"] += sum(v for c, v in l.saldo.items() if c not in s)
    if sum(s.values()):
        raise ValueError("O balanço não fecha")
    return s


def coluna_dre(l: Livro, v: dict[str, int]) -> dict[int, int]:
    m = l.movimento
    pc = m("3551211") + m("3551212")
    d = {
        7138: m("3111111"), 7075: m("3118111"), 7215: m("3131111"), 11233: m("313"), 4035: m("313311"), 4036: m("313411"), 7217: m("313511"), 11316: m("3141111"), 11319: m("3145111"),
        6202: v["operacionais"], 11239: v["recuperacao"], 11245: v["cessao"], 4069: v["administrativas"], 4070: pc + v["outros_tributos"], 6323: v["receitas_financeiras"], 6324: v["despesas_financeiras"],
        4081: v["irpj"], 4080: v["csll"], 4083: v["participacoes"], 518: v["lucro"],
    }
    d |= {6183: d[7138], 7139: d[7075], 4027: d[7138] + d[7075], 11232: sum(d[i] for i in (7215, 11233, 4035, 4036, 7217)), 11237: d[11316] + d[11319], 11238: d[11239] + d[11245], 6322: d[6323] + d[6324]}
    d[4079] = sum(d[i] for i in (4027, 11232, 11237, 6202, 11238, 4069, 4070, 6322))
    if d[4079] != v["operacional"] or d[4079] + d[4081] + d[4080] + d[4083] != d[518]:
        raise ValueError("A DRE não fecha")
    return d


DRE = [
    (6183, "Prêmios emitidos", 0), (7138, "Prêmios diretos", 1), (7139, "Variação das provisões técnicas de prêmios", 0), (7075, "Provisão de prêmios não ganhos", 1),
    (4027, "Prêmios ganhos e receitas de contribuições", 0), (11232, "Sinistros ocorridos", 0), (7215, "Indenizações avisadas", 1), (11233, "Despesas e assistência em sinistros", 1),
    (4035, "Salvados", 1), (4036, "Ressarcimentos", 1), (7217, "Variação de sinistros IBNR", 1), (11237, "Custos de aquisição", 0), (11316, "Comissão sobre prêmios emitidos", 1),
    (11319, "Variação do custo de aquisição diferido", 1), (6202, "Outras receitas e despesas operacionais", 0), (11238, "Resultado com resseguro", 0),
    (11239, "Indenização de sinistros - recuperação", 1), (11245, "Prêmios de resseguro - cessão", 1), (4069, "Despesas administrativas", 0), (4070, "Despesas com tributos", 0),
    (6322, "Resultado financeiro", 0), (6323, "Receitas financeiras", 1), (6324, "Despesas financeiras", 1), (4079, "Resultado antes dos impostos e participações", 0),
    (4081, "Imposto de renda", 0), (4080, "Contribuição social", 0), (4083, "Participações sobre o resultado", 0), (518, "Lucro líquido / prejuízo", 0),
]
ATIVO = [
    (1479, "Circulante", 0), (356, "Disponível", 1), (1480, "Aplicações", 1), (3162, "Créditos das operações com seguros e resseguros", 1), (363, "Prêmios a receber", 2),
    (1491, "Títulos e créditos a receber", 1), (13458, "Ressarcimentos a receber", 2), (0, "CBS estimada a menor, a compensar (conta 21167)", 2), (362, "Outros valores e bens", 1),
    (13460, "Bens a venda - salvados", 2), (11160, "Custos de aquisição diferidos", 1), (5917, "Ativo não circulante", 0), (332, "Aplicações", 1), (1503, "Imobilizado", 1),
    (5920, "Intangível", 1), (1039, "Total do ativo", 0),
]
PASSIVO = [
    (1040, "Circulante", 0), (3205, "Contas a pagar", 1), (6087, "Obrigações a pagar", 2), (3207, "Impostos e encargos sociais a recolher", 2), (5895, "Imposto de renda e contribuição social", 2),
    (0, "CBS a recolher (conta 21127, proposta)", 2), (6073, "Débitos de operações com seguros e resseguros", 1), (5896, "Corretores de seguros e resseguros", 2),
    (3228, "Provisões técnicas - seguros", 1), (-1, "Prêmios não ganhos", 2), (-2, "Sinistros a liquidar", 2), (-3, "Sinistros não avisados e despesas relacionadas", 2),
    (3333, "Patrimônio líquido", 0), (6148, "Capital social", 1), (6149, "Reservas de lucros", 1), (3340, "Lucro do exercício", 1), (1600, "Total do passivo", 0),
]


def coluna_balanco(s: dict[str, int], lucro: int) -> tuple[dict[int, int], dict[int, int]]:
    circulante = round(s["aplicacoes"] * P["aplicacoes_circulante"])
    a = {356: s["11131"], 1480: circulante, 363: s["113111"], 13458: s["11415"], 0: s["21167"], 13460: s["11511"], 11160: s["118111"], 332: s["aplicacoes"] - circulante, 1503: s["imobilizado"], 5920: s["intangivel"]}
    a |= {3162: a[363], 1491: a[13458] + a[0], 362: a[13460], 5917: a[332] + a[1503] + a[5920]}
    a[1479] = a[356] + a[1480] + a[3162] + a[1491] + a[362] + a[11160]
    a[1039] = a[1479] + a[5917]
    n = {c: -v for c, v in s.items()}
    p = {6087: n["obrigacoes"], 3207: n["21124"] + n["21163"] + n["21164"], 5895: n["ir_a_pagar"], 0: n["21127"], 5896: n["2125111"] + n["21241"], -1: n["2161111"], -2: n["2161511"], -3: n["2161611"] + n["21617"], 3333: n["patrimonio"], 6148: P["capital_social"], 3340: lucro}
    p |= {3205: p[6087] + p[3207] + p[5895] + p[0], 6073: p[5896], 3228: p[-1] + p[-2] + p[-3], 6149: p[3333] - p[6148] - lucro}
    p[1040] = p[3205] + p[6073] + p[3228]
    p[1600] = p[1040] + p[3333]
    if a[1039] != p[1600]:
        raise ValueError("Ativo diferente do passivo")
    return a, p


def tabela(linhas: list[tuple[int, str, int]], colunas: list[dict[int, int]]) -> list[dict[str, Any]]:
    return [{"i": i, "n": n, "l": nivel, "v": [c[i] for c in colunas], **({"novo": 1} if i == 0 else {})} for i, n, nivel in linhas]


def por_ramo(ganho: int) -> list[dict[str, Any]]:
    """A DRE de 2026 aberta por produto. A última linha de cada coluna bate com a DRE."""
    total = sum(r["premio_milhoes"] for r in RAMOS)
    saida = []
    for r in RAMOS:
        g = ganho * r["premio_milhoes"] / total
        s, c, cessao, rec, _ = r["indices"]
        pc = g * max(0.0, 1 - cessao - (s - rec)) * PC
        credito = {"pf": 0.0, "ambos": 0.5, "pj": 1.0}[r["publico"]]
        cbs = g * sum(peso * ramo_novo(r["indices"], 2027, credito=com)["tributo"] for peso, com in ((1 - credito, False), (credito, True)))
        saida.append({"ramo": r["codigo"], "v": [round(g), -round(g * s), -round(g * c), -round(g * (cessao - rec)), -round(pc)], "iof": round(g * r["iof"] / 100), "cbs": round(cbs)})
    return saida


def exercicio(ident: str, l: Livro, k: dict[str, Any], dre: dict[int, int] | None = None) -> dict[str, Any]:
    natureza = lambda c: 1 if c[0] == "1" else -1  # noqa: E731
    x: dict[str, Any] = {"id": ident, "per": "janeiro a dezembro" if dre else "projeção", "l": l.eventos, "k": k, "conf": []}
    x["s"] = [[c, natureza(c) * l.inicio.get(c, 0), l.debito[c], l.credito[c], natureza(c) * l.saldo[c]] for c in PATRIMONIAIS if l.inicio.get(c) or l.debito[c] or l.credito[c]]
    if dre:
        x["conf"] = [
            ["Prêmios ganhos", "DRE", l.movimento("3111111") + l.movimento("3118111"), dre[4027]],
            ["Custos de aquisição", "DRE", -l.movimento("3141111") - l.movimento("3145111"), -dre[11237]],
            ["Sinistros ocorridos", "DRE", k["sinistro"], -dre[11232]],
            ["PIS e Cofins e outros tributos", "DRE", k["trib"], -dre[4070]],
        ]
    return x


def corretora_no_lucro_real() -> dict[str, Any]:
    """Corretora inventada, em R$. A sobra de caixa do ano 2 é o que falta para o balanço fechar."""
    mil = lambda *v: [round(x * 1000) for x in v]  # noqa: E731
    rec = mil(84_000, 96_000)
    iss_p, pc_p = 0.04, REGRAS["regra_atual"]["pis_cofins_real"]
    trib = [-round(x * (iss_p + pc_p)) for x in rec]
    custos = [("Repasse de comissão", mil(-12_000, -14_000)), ("Pessoal, encargos e benefícios", mil(-27_000, -30_000)), ("Comerciais", mil(-3_500, -4_000)), ("Infraestrutura", mil(-2_500, -2_700)), ("Institucionais e legais", mil(-800, -900)), ("Serviços de terceiros", mil(-9_000, -10_500)), ("Depreciação e amortização", mil(-3_200, -3_400)), ("Perdas com contas a receber", mil(-200, -250)), ("Outras receitas", mil(900, 1_000)), ("Outras despesas", mil(-500, -600))]
    fin = [("Despesas financeiras", mil(-2_400, -2_200)), ("Receitas financeiras", mil(1_500, 1_900))]
    somar = lambda *cols: [sum(x) for x in zip(*cols)]  # noqa: E731
    liquida, tc, tf = somar(rec, trib), somar(*(v for _, v in custos)), somar(*(v for _, v in fin))
    operacional = somar(liquida, tc)
    antes = somar(operacional, tf)
    ir = [-round(x * 0.34) for x in antes]
    lucro = somar(antes, ir)
    linha = lambda n, l, v: {"n": n, "l": l, "v": v}  # noqa: E731
    dre = [linha("Receita de serviços, líquida de cancelamentos", 0, rec), linha("Tributos sobre serviços", 0, trib), linha("Receita líquida", 0, liquida), linha("Custos e despesas operacionais", 0, tc), *(linha(n, 1, v) for n, v in custos), linha("Resultado operacional", 0, operacional), linha("Resultado financeiro", 0, tf), *(linha(n, 1, v) for n, v in fin), linha("Resultado antes dos tributos", 0, antes), linha("Imposto de renda e contribuição social", 0, ir), linha("Lucro líquido", 0, lucro)]
    pc_circ = [("Fornecedores", mil(2_200, 2_500)), ("Obrigações trabalhistas", mil(3_600, 4_000)), ("IR e CSLL a pagar", mil(700, 800)), ("Outras obrigações tributárias", mil(1_300, 1_500)), ("Compra de corretoras a pagar", mil(2_000, 1_500)), ("Arrendamento", mil(900, 900)), ("Empréstimos", mil(2_000, 2_000)), ("Outros", mil(300, 350))]
    pc_nc = [("Demandas judiciais", mil(500, 550)), ("Compra de corretoras a pagar", mil(3_000, 1_500)), ("Arrendamento", mil(2_700, 2_300)), ("Empréstimos", mil(8_000, 6_000))]
    capital = mil(12_000, 12_000)
    reservas_1 = 10_800_000 - lucro[0]
    reservas = [reservas_1, reservas_1 + lucro[0] - 7_000_000]
    pl = somar(capital, reservas, lucro)
    t1, t2 = somar(*(v for _, v in pc_circ)), somar(*(v for _, v in pc_nc))
    total = somar(t1, t2, pl)
    ac = [("Caixa e equivalentes", mil(1_500, 1_400)), ("Comissões a receber", mil(9_000, 10_300)), ("Impostos a recuperar", mil(600, 650)), ("Outros", mil(900, 950))]
    anc = [("Depósitos judiciais", mil(500, 550)), ("Imobilizado", mil(4_000, 4_300)), ("Direito de uso", mil(3_500, 3_100)), ("Intangível e carteiras compradas", mil(18_000, 18_500))]
    tvm = [t - a - b for t, a, b in zip(total, somar(*(v for _, v in ac)), somar(*(v for _, v in anc)))]
    ac.insert(1, ("Títulos e valores mobiliários", tvm))
    pc, iss = round(rec[1] * pc_p), round(rec[1] * iss_p)
    return {
        "dre": dre,
        "ativo": [linha("Circulante", 0, somar(*(v for _, v in ac))), *(linha(n, 1, v) for n, v in ac), linha("Não circulante", 0, somar(*(v for _, v in anc))), *(linha(n, 1, v) for n, v in anc), linha("Total do ativo", 0, total)],
        "passivo": [linha("Circulante", 0, t1), *(linha(n, 1, v) for n, v in pc_circ), linha("Não circulante", 0, t2), *(linha(n, 1, v) for n, v in pc_nc), linha("Patrimônio líquido", 0, pl), linha("Capital social", 1, capital), linha("Reservas de lucros", 1, reservas), linha("Resultado do exercício", 1, lucro), linha("Total do passivo", 0, total)],
        "ef": {"rec": rec[1], "trib": -trib[1], "pc": pc, "iss": iss, "novo": round((rec[1] - iss) * aliquota_corretagem(2027))},
    }


def montar() -> dict[str, Any]:
    abertura = abertura_2024()
    colunas_dre, balancos, exercicios = [], [], []
    lucro = 60_000_000  # Lucro de 2024, só para o dividendo pago em 2025.
    for ano in (2025, 2026):
        l, v, k = ano_de_regra_atual(abertura, ano, lucro)
        lucro, abertura = v["lucro"], fechar(l)
        d = coluna_dre(l, v)
        colunas_dre.append(d)
        balancos.append(coluna_balanco(abertura, lucro))
        exercicios.append(exercicio(str(ano), l, k, d))
    ganho_2026 = colunas_dre[-1][4027]
    l, atual, _ = ano_de_regra_atual(abertura, 2027, lucro)
    colunas_dre.append(coluna_dre(l, atual))
    pc_atual = -colunas_dre[-1][4070]
    for ident, antigas in (("2027a", False), ("2027b", True)):
        l, v, k = ano_da_virada(abertura, lucro, antigas)
        exercicios.append(exercicio(ident, l, k))
        if not antigas:
            colunas_dre.append(coluna_dre(l, v))
            balancos.append(coluna_balanco(fechar(l), v["lucro"]))
            resumo = {"lucro_atual": atual["lucro"], "lucro_novo": v["lucro"], "pc": pc_atual + colunas_dre[-1][4070], "cbs": k["aferida"]}
    ramos = []
    for r in RAMOS:
        c = cenarios(r["indices"])
        ramos.append({**{x: r[x] for x in ("codigo", "nome", "familia", "iof", "publico", "premio_milhoes")}, "sinal": sinal(r, c), "cenarios": c})
    corretora = json.loads((RAIZ / "dados/gcs/corretora.json").read_text(encoding="utf-8"))
    return {
        "dados/ramos.json": {"selo": "dourado", "aviso": AVISO, "ramos": ramos},
        "dados/gcs/seguradora.json": {"aviso": AVISO, "selo": "dourado", "ativo": tabela(ATIVO, [a for a, _ in balancos]), "passivo": tabela(PASSIVO, [p for _, p in balancos]), "dre": tabela(DRE, colunas_dre), "por_ramo": por_ramo(ganho_2026), "k": resumo},
        "dados/gcs/lancamentos_seguradora.json": {"aviso": AVISO, "selo": "dourado", "contas": CONTAS, "ex": exercicios},
        "dados/gcs/corretora.json": {"aviso": AVISO, "selo": "dourado", "lucro_real": corretora_no_lucro_real(), "demais_regimes": corretora["demais_regimes"]},
    }


def escrever(dados: Any, nivel: int = 0) -> str:
    """JSON com uma linha por registro, para o histórico do git ficar legível."""
    curto = json.dumps(dados, ensure_ascii=False)
    if len(curto) < 150 or not isinstance(dados, (dict, list)) or nivel > 4:
        return curto
    margem, fim = "  " * (nivel + 1), "\n" + "  " * nivel
    if isinstance(dados, dict):
        return "{\n" + ",\n".join(f"{margem}{json.dumps(k, ensure_ascii=False)}: {escrever(v, nivel + 1)}" for k, v in dados.items()) + fim + "}"
    return "[\n" + ",\n".join(margem + json.dumps(v, ensure_ascii=False) if nivel > 1 and len(json.dumps(v)) < 700 else margem + escrever(v, nivel + 1) for v in dados) + fim + "]"


def principal() -> int:
    conferir = "--conferir" in sys.argv
    diferentes = []
    for caminho, dados in montar().items():
        texto = escrever(dados) + "\n"
        arquivo = RAIZ / caminho
        if conferir:
            if arquivo.read_text(encoding="utf-8") != texto:
                diferentes.append(caminho)
        else:
            arquivo.write_text(texto, encoding="utf-8")
    if diferentes:
        print("Rode python3 ferramentas/gerar_exemplos.py. Desatualizados: " + ", ".join(diferentes))
    return 1 if diferentes else 0


if __name__ == "__main__":
    raise SystemExit(principal())
