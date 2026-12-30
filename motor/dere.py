"""A DeRE da seguradora, do lançamento contábil ao débito do mês.

A companhia escritura pela competência. A DeRE lê o mesmo balancete pelo caixa: o prêmio conta na baixa do direito, o sinistro e a
comissão, no pagamento, e o rendimento, no resgate. Contas, códigos de tributação e grupos da base estão em regras/dere.json.
"""
from __future__ import annotations

import json
from functools import lru_cache
from typing import Any

from motor.apuracao import SEM_CREDITO, compensar, credito_de_compras, fechar_base, pis_cofins_do_mes
from motor.base import Partida, arredondar, diario, lancamento, r2, repartir
from motor.regras import RAIZ

GRUPOS = ("sem", "com")  # segurado que não toma crédito e segurado que toma
ZERO = {"sem": {"ibs": 0.0, "cbs": 0.0}, "com": {"ibs": 0.0, "cbs": 0.0}}


@lru_cache(maxsize=1)
def carregar_dere() -> dict[str, Any]:
    return json.loads((RAIZ / "regras/dere.json").read_text(encoding="utf-8"))


def valor_apurado(lado: str, debito: float, credito: float, ajuste_debito: float = 0.0, ajuste_credito: float = 0.0) -> float:
    """D-1101, regra CONFERIR_VAPUR. O lado D parte dos débitos e o lado C, dos créditos. O ajuste de um lado soma no outro."""
    if lado not in ("D", "C"):
        raise ValueError("O lado do valor apurado é D ou C")
    if not (0 <= ajuste_debito <= debito and 0 <= ajuste_credito <= credito):
        raise ValueError("O ajuste não pode passar do movimento do mesmo lado")
    return r2(debito - ajuste_debito + ajuste_credito) if lado == "D" else r2(credito - ajuste_credito + ajuste_debito)


def rendimento_apurado(recebido: float, resgatado: float, dias_em_cobertura: int, dias_em_carteira: int) -> float:
    """D-1106. O rendimento conta quando é recebido ou resgatado, pela parte do tempo em que o ativo cobriu provisões."""
    if not 0 <= dias_em_cobertura <= dias_em_carteira or dias_em_carteira == 0:
        raise ValueError("Os dias em cobertura não podem passar dos dias em carteira")
    return r2((recebido + resgatado) * arredondar(dias_em_cobertura / dias_em_carteira, 8))


def _lancar(fatos: dict[str, Any], saldos: dict[str, float], credito: float) -> tuple[list[dict[str, Any]], dict[str, float], dict[str, float]]:
    """O diário do mês, pela competência, com o que a DeRE pede além dele: a baixa sem dinheiro e as contas auxiliares."""
    itens: list[dict[str, Any]] = []
    ajustes: dict[str, float] = {}
    auxiliares: dict[str, float] = {}

    def reg(evento: str, debitos: list[Partida], creditos: list[Partida], base: str = "") -> None:
        itens.append(lancamento(evento, base, debitos, creditos))

    def variar(evento: str, despesa: str, provisao: str, valor: float, base: str = "") -> None:
        lados = [[despesa, abs(valor)]], [[provisao, abs(valor)]]
        reg(evento, *(lados if valor >= 0 else lados[::-1]), base)

    for g in GRUPOS:
        x = fatos[g]
        emitido, cancelado, recebido, restituido = (r2(x[k] * (1 - x["taxa"])) for k in ("emitido", "cancelado", "recebido", "restituido"))
        embutido = r2(x["recebido"] - recebido)
        ajustes[f"premios_{g}"], auxiliares[f"tributo_{g}"] = cancelado, embutido
        reg("Prêmios emitidos", [[f"premios_{g}", emitido]], [[f"r_premios_{g}", emitido]], "Já sem IBS e CBS, que só nascem no recebimento.")
        reg("Prêmios cancelados", [[f"r_cancelados_{g}", cancelado]], [[f"premios_{g}", cancelado]], "Baixa sem dinheiro. A DeRE retira do valor apurado.")
        reg("Prêmios recebidos", [["bancos", x["recebido"]]], [[f"premios_{g}", recebido], ["estimado", embutido]], "O tributo estimado vai para o passivo, sem passar pelo resultado.")
        reg("Prêmios antigos recebidos", [["bancos", x["antigo"]]], [[f"antigos_{g}", x["antigo"]]], "Já pagaram PIS e Cofins. Só pagam IBS.")
        reg("Prêmios restituídos", [[f"r_restituidos_{g}", restituido], ["estimado", r2(x["restituido"] - restituido)]], [[f"restituir_{g}", x["restituido"]]])
        reg("Devolução paga", [[f"restituir_{g}", x["restituido"]]], [["bancos", x["restituido"]]])
        variar("Provisão de prêmios não ganhos", "r_ppng", "ppng", r2(x["aumento_ppng"] * (1 - x["taxa"])), "O prêmio recebido vira resultado aos poucos.")
        reg("Comissões do mês", [["r_comissoes", x["comissao"]]], [[f"comissoes_{g}", x["comissao"]]])
        reg("Comissões pagas", [[f"comissoes_{g}", x["comissao_paga"]]], [["bancos", x["comissao_paga"]]], "Com a nota do corretor.")
        reg("Cosseguro cedido", [["r_cosseguro", x["cosseguro"]]], [[f"cosseguro_{g}", x["cosseguro"]]])
        reg("Cosseguro pago", [[f"cosseguro_{g}", x["cosseguro"]]], [["bancos", x["cosseguro"]]])
        reg("Sinistros avisados", [[f"r_sinistros_{g}", x["avisado"]]], [[f"sinistros_{g}", x["avisado"]]], "Entram no resultado. Ainda não reduzem a base.")
        reg("Sinistros pagos", [[f"sinistros_{g}", x["pago"]]], [["bancos", x["pago"]]])
        reg("Salvados recolhidos", [[f"salvados_{g}", x["salvados"]]], [["r_salvados", x["salvados"]]])
        reg("Salvados vendidos", [["bancos", x["salvados"]]], [[f"salvados_{g}", x["salvados"]]])
        reg("Ressarcimentos reconhecidos", [[f"ressarcimentos_{g}", x["ressarcimentos"]]], [["r_ressarcimentos", x["ressarcimentos"]]])
        reg("Ressarcimentos recebidos", [["bancos", x["ressarcimentos"]]], [[f"ressarcimentos_{g}", x["ressarcimentos"]]])
    variar("Comissão diferida", "comissao_diferida", "r_diferimento", fatos["comissao_diferida"])
    variar("Sinistros não avisados", "r_ibnr", "ibnr", fatos["ibnr"])
    reg("Resseguro cedido", [["r_resseguro", fatos["resseguro"]]], [["bancos", fatos["resseguro"]]], "Alíquota zero. Não reduz a base.")
    reg("Recuperação do resseguro", [["bancos", fatos["recuperacao"]]], [["r_recuperacao", fatos["recuperacao"]]])
    reg("Compras com nota", [["r_despesas", r2(fatos["compras"] - credito)], ["recuperar", credito]], [["bancos", fatos["compras"]]], "O tributo da nota vira direito.")
    reg("Outras despesas", [["r_despesas", fatos["despesas"]]], [["bancos", fatos["despesas"]]])
    for a in fatos["aplicacoes"]:
        receita = "r_rendimento" if a["dias_em_cobertura"] else "r_rendimento_livre"
        reg("Rendimento do mês", [[a["conta"], a["rendimento"]]], [[receita, a["rendimento"]]], "Pela competência. A DeRE espera o resgate.")
        reg("Rendimento recebido", [["bancos", r2(a["recebido"] + a["resgatado"])]], [[a["conta"], r2(a["recebido"] + a["resgatado"])]])
        reg("Resgate e nova aplicação", [["bancos", a["principal"]], [a["conta"], a["principal"]]], [[a["conta"], a["principal"]], ["bancos", a["principal"]]])
    reg("Tributo do mês anterior", [["recolher", -saldos.get("recolher", 0.0)], ["pis_cofins", -saldos.get("pis_cofins", 0.0)]], [["bancos", r2(-saldos.get("recolher", 0.0) - saldos.get("pis_cofins", 0.0))]])
    com_nota = r2(fatos["sem"]["pago"] * fatos["pago_com_nota"])
    auxiliares |= {"pago_dinheiro_sem": r2(fatos["sem"]["pago"] - com_nota), "pago_nota_sem": com_nota, "pago_com": fatos["com"]["pago"]}
    return itens, ajustes, auxiliares


def _movimentos(itens: list[dict[str, Any]]) -> dict[str, list[float]]:
    """Soma dos débitos e dos créditos de cada conta."""
    m: dict[str, list[float]] = {}
    for x in itens:
        for lado, partidas in enumerate((x["debitos"], x["creditos"])):
            for conta, valor in partidas:
                m.setdefault(conta, [0.0, 0.0])[lado] += valor
    return {conta: [r2(d), r2(c)] for conta, (d, c) in m.items()}


def _balancete(itens: list[dict[str, Any]], saldos: dict[str, float], ajustes: dict[str, float], auxiliares: dict[str, float]) -> list[dict[str, Any]]:
    """D-1101. Saldo positivo é devedor. A conta auxiliar, de natureza 7, só leva o valor apurado.

    Uma delas recebe o tributo que veio dentro do prêmio: a SUSEP guarda o prêmio a receber já sem ele, e a DeRE divide o total recebido.
    """
    movimentos, linhas = _movimentos(itens), []
    for c in carregar_dere()["contas"]:
        saldo, (debito, credito) = saldos.get(c["id"], 0.0), movimentos.get(c["id"], [0.0, 0.0])
        apurado = auxiliares.get(c["id"], 0.0)
        if not (saldo or debito or credito or apurado):
            continue
        ajuste = ajustes.get(c["id"], 0.0)
        linhas.append({
            "conta": c["id"], "codTrib": c["codTrib"], "lado": c["lado"], "saldo_inicial": saldo, "debito": debito, "credito": credito,
            "saldo_final": r2(saldo + debito - credito), "ajuste": ajuste,
            "apurado": apurado if c["tipo"] == "auxiliar" else valor_apurado(c["lado"], debito, credito, 0.0, ajuste),
        })
    return linhas


def _aplicacoes(fatos: dict[str, Any], saldos: dict[str, float]) -> list[dict[str, Any]]:
    """D-1106, um registro por aplicação."""
    linhas = []
    for a in fatos["aplicacoes"]:
        inicial = saldos.get(a["conta"], 0.0)
        linhas.append({
            **a, "saldo_inicial": inicial, "saldo_final": r2(inicial + a["rendimento"] - a["recebido"] - a["resgatado"]),
            "apurado": rendimento_apurado(a["recebido"], a["resgatado"], a["dias_em_cobertura"], a["dias_em_carteira"]),
        })
    return linhas


def dere_do_mes(
    fatos: dict[str, Any],
    saldos: dict[str, float] | None = None,
    ano: int = 2027,
    negativas: dict[str, dict[str, float]] | None = None,
    credito_anterior: dict[str, float] = SEM_CREDITO,
) -> dict[str, Any]:
    """Os fatos do mês viram diário, balancete e os eventos da DeRE. No fim saem o débito, o crédito e o que se paga.

    saldos, negativas e credito_anterior são o que o mês passado deixou.
    """
    saldos, negativas = saldos or {}, negativas or ZERO
    credito = credito_de_compras(fatos["compras"], fatos["fracao_regular"])
    itens, ajustes, auxiliares = _lancar(fatos, saldos, credito["total"])
    aplicacoes = _aplicacoes(fatos, saldos)
    rendimento = r2(sum(a["apurado"] for a in aplicacoes))

    # D-9101: o valor apurado das contas, somado por código de tributação.
    codigos: dict[str, float] = {}
    for x in _balancete(itens, saldos, ajustes, auxiliares):
        codigos[x["codTrib"]] = r2(codigos.get(x["codTrib"], 0.0) + x["apurado"])

    def somar(prefixo: str) -> float:
        return r2(sum(v for k, v in codigos.items() if k.startswith(prefixo)))

    premios = {g: codigos.get(c, 0.0) for g, c in (("sem", "111112101"), ("com", "111111101"))}
    bases = {}
    for b in carregar_dere()["bases"].values():
        g, receitas = b["grupo"], somar(b["receitas"])
        # Só o prêmio de quem não toma crédito leva o rendimento das provisões para a base.
        parte = r2(rendimento * premios["sem"] / (premios["sem"] + premios["com"])) if b["aplicacoes"] and receitas and premios["sem"] else 0.0
        bases[g] = fechar_base(receitas, somar(b["deducoes"]), ano, somar(b["transicao"]), parte, negativas[g]["ibs"], negativas[g]["cbs"])
    a = compensar([bases[g] for g in GRUPOS], credito, credito_anterior)

    itens.append(lancamento("Aferição", "O tributo do mês sai da conta estimada.", [["estimado", a["tributo"]]], [["recolher", a["tributo"]]]))
    itens.append(lancamento("Compensação", "O crédito das compras abate o débito.", [["recolher", a["credito_usado"]]], [["recuperar", a["credito_usado"]]]))
    debito, saida = _movimentos(itens).get("bancos", [0.0, 0.0])
    sobra = r2(debito - saida)
    lados = [["aplic_livre", abs(sobra)]], [["bancos", abs(sobra)]]
    itens.append(lancamento("Sobra aplicada" if sobra >= 0 else "Resgate para pagar o mês", "O caixa volta ao saldo do começo do mês.", *(lados if sobra >= 0 else lados[::-1])))
    for linha in aplicacoes:
        linha["aplicado"] = sobra if linha["conta"] == "aplic_livre" else 0.0
        linha["saldo_final"] = r2(linha["saldo_final"] + linha["aplicado"])

    balancete = _balancete(itens, saldos, ajustes, auxiliares)
    s, c = fatos["sem"], fatos["com"]
    deducoes = [{"conta": conta, "apurado": x["apurado"]} for conta in ("comissoes_sem", "comissoes_com", "pago_nota_sem") for x in balancete if x["conta"] == conta]
    hoje = pis_cofins_do_mes(
        r2(sum(x["emitido"] - x["cancelado"] - x["restituido"] for x in (s, c))), r2(s["aumento_ppng"] + c["aumento_ppng"]),
        r2(sum(x["pago"] - x["salvados"] - x["ressarcimentos"] for x in (s, c)) - fatos["recuperacao"]), r2(fatos["resseguro"] + s["cosseguro"] + c["cosseguro"]),
    )
    return {
        "lancamentos": diario(itens), "balancete": balancete, "aplicacoes": aplicacoes, "rendimento": rendimento, "deducoes": deducoes, "codigos": codigos,
        **bases, "apuracao": a, "hoje": hoje,
        "saldos": {x["conta"]: x["saldo_final"] for x in balancete if x["saldo_final"]},
        "negativas": {g: {"ibs": bases[g]["negativa_ibs"], "cbs": bases[g]["negativa_cbs"]} for g in GRUPOS},
    }


def partes_da_carteira(participacao_pj: float, pj_com_credito: float, indenizacao_pj: float, comissao_pj: float) -> dict[str, list[float]]:
    """Peso de cada cliente no prêmio, no sinistro e na comissão: pessoa física, PJ sem crédito e PJ com crédito.

    indenizacao_pj e comissao_pj comparam o cliente PJ com o PF, por real de prêmio: 1 é igual, 1,2 é 20% a mais.
    """
    if not (0 <= participacao_pj <= 1 and 0 <= pj_com_credito <= 1 and indenizacao_pj > 0 and comissao_pj > 0):
        raise ValueError("Fatores fora do intervalo")
    premio = [1 - participacao_pj, participacao_pj * (1 - pj_com_credito), participacao_pj * pj_com_credito]
    return {"premio": premio, "sinistro": [p * f for p, f in zip(premio, (1, indenizacao_pj, indenizacao_pj))], "comissao": [p * f for p, f in zip(premio, (1, comissao_pj, comissao_pj))]}


def _por_grupo(contas: dict[str, float], partes: dict[str, list[float]]) -> dict[str, dict[str, float]]:
    """As contas do ano, divididas entre quem não toma crédito e quem toma."""
    c = contas
    sinistros = c["indenizacoes"] + c["assistencia_e_despesas"]
    itens = {
        "emitido": (c["premios_emitidos"], "premio"), "ganho": (c["premios_emitidos"] - c["aumento_ppng"], "premio"),
        "recebido": (c["premios_emitidos"] - c["aumento_premios_a_receber"], "premio"), "a_receber": (c["premios_a_receber"], "premio"), "ppng": (c["ppng"], "premio"),
        "avisado": (sinistros, "sinistro"), "pago": (sinistros - c["aumento_sinistros_a_pagar"], "sinistro"), "a_pagar": (c["sinistros_a_pagar"], "sinistro"),
        "recuperado": (c["salvados_e_ressarcimentos"], "sinistro"), "estoque": (c["salvados_em_estoque"], "sinistro"),
        "comissao": (c["comissoes"], "comissao"), "comissao_a_pagar": (c["debitos_operacionais"], "comissao"),
    }
    divididos = {k: repartir(r2(total), partes[peso]) for k, (total, peso) in itens.items()}
    return {"sem": {k: r2(v[0] + v[1]) for k, v in divididos.items()}, "com": {k: v[2] for k, v in divididos.items()}}


def _resgates(contas: dict[str, float], ritmo: dict[str, Any]) -> list[list[dict[str, Any]]]:
    """As aplicações de cada mês. O rendimento corre todo mês e só vira caixa no cupom, no resgate ou no vencimento."""
    meses, aplicacoes = ritmo["meses"], ritmo["aplicacoes"]
    partes = [a["parte"] for a in aplicacoes]
    anos, saldos = repartir(contas["receitas_financeiras"], partes), repartir(contas["aplicacoes"], partes)
    saida: list[list[dict[str, Any]]] = [[] for _ in meses]
    for a, ano, saldo in zip(aplicacoes, anos, saldos):
        mensal = repartir(ano, [1] * len(meses))
        inicio = 0
        for i, m in enumerate(meses):
            vence = a["vence"] == m["mes"]
            entrou = mensal[i] if a["recebe"] is None else r2(ano * a["recebe"].get(m["mes"], 0))
            dias = m["dias"] - inicio
            saida[i].append({
                "conta": a["conta"], "rendimento": mensal[i], "recebido": 0.0 if vence or a["recebe"] is None else entrou, "resgatado": entrou if vence or a["recebe"] is None else 0.0,
                "principal": saldo if vence else 0.0, "dias_em_cobertura": dias if a["dias_de_cobertura"] is None else min(dias, a["dias_de_cobertura"]), "dias_em_carteira": dias,
            })
            if vence:
                inicio = m["dias"]
    return saida


def dere_do_ano(
    contas: dict[str, float],
    ritmo: dict[str, Any],
    participacao_pj: float = 0.35,
    pj_com_credito: float = 0.6,
    indenizacao_pj: float = 1.0,
    comissao_pj: float = 1.0,
    fracao_regular: float = 0.8,
    ano: int = 2027,
    transicao: bool = False,
) -> dict[str, Any]:
    """Doze DeREs seguidas. A soma dos meses é o ano da companhia, e cada mês recebe os saldos e a base negativa do anterior.

    Com transicao, parte dos prêmios a receber do começo já pagou PIS e Cofins e, quando entra, só paga IBS.
    """
    c, meses = contas, ritmo["meses"]
    grupos = _por_grupo(c, partes_da_carteira(participacao_pj, pj_com_credito, indenizacao_pj, comissao_pj))
    resgates = _resgates(c, ritmo)
    rendimento = r2(sum(rendimento_apurado(a["recebido"], a["resgatado"], a["dias_em_cobertura"], a["dias_em_carteira"]) for mes in resgates for a in mes))
    compras = r2(c["servicos_de_terceiros"] + c["instalacoes"] + c["publicidade"])
    despesas = r2(c["pessoal"] + c["diversas"] + c["outras_operacionais"] + c["outros_tributos"] + c["despesas_financeiras"])

    # O tributo estimado de cada prêmio sai da margem esperada para o ano. A diferença aparece na aferição.
    recebido = {g: grupos[g]["recebido"] for g in GRUPOS}
    parte_sem = recebido["sem"] / (recebido["sem"] + recebido["com"])
    s = grupos["sem"]
    taxas = {}
    for g, deducoes, soma in (("sem", s["comissao"] + s["pago"], s["recuperado"]), ("com", grupos["com"]["comissao"], 0.0)):
        x = fechar_base(r2(recebido[g] + soma), r2(deducoes), ano, 0.0, r2(rendimento * parte_sem) if g == "sem" else 0.0)
        taxas[g] = arredondar(x["tributo"] / recebido[g], 6) if recebido[g] else 0.0

    pesos = {k: [m[k] for m in meses] for k in ("emissao", "ganho", "recebimento", "avisado_sem", "pago_sem", "avisado_com", "pago_com", "salvados")}
    antigos = {g: r2(grupos[g]["a_receber"] * ritmo["parte_ja_tributada"]) if transicao else 0.0 for g in GRUPOS}
    curvas = {}
    for g in GRUPOS:
        x = grupos[g]
        curvas[g] = {
            "emitido": repartir(x["emitido"], pesos["emissao"]), "ganho": repartir(x["ganho"], pesos["ganho"]), "recebido": repartir(x["recebido"], pesos["recebimento"]),
            "comissao": repartir(x["comissao"], pesos["emissao"]), "comissao_paga": repartir(x["comissao"], pesos["recebimento"]),
            "avisado": repartir(x["avisado"], pesos[f"avisado_{g}"]), "pago": repartir(x["pago"], pesos[f"pago_{g}"]), "recuperado": repartir(x["recuperado"], pesos["salvados"]),
        }
    iguais = [1] * len(meses)
    fixos = {k: repartir(v, iguais) for k, v in (("ibnr", c["aumento_ibnr"]), ("resseguro", c["resseguro_cedido"]), ("recuperacao", c["recuperacao_resseguro"]), ("compras", compras), ("despesas", despesas))}
    fixos["comissao_diferida"] = repartir(c["aumento_comissao_diferida"], pesos["emissao"])

    def fatos_do_mes(i: int) -> dict[str, Any]:
        f: dict[str, Any] = {k: v[i] for k, v in fixos.items()}
        for g in GRUPOS:
            x = {k: v[i] for k, v in curvas[g].items()}
            antigo = antigos[g] if i == 0 else 0.0
            cancelado, restituido, salvados = r2(x["emitido"] * ritmo["cancelados"]), r2(x["recebido"] * ritmo["restituidos"]), r2(x["recuperado"] * ritmo["salvados"])
            f[g] = {
                "taxa": taxas[g], "emitido": r2(x["emitido"] + cancelado + restituido), "cancelado": cancelado, "recebido": r2(x["recebido"] - antigo + restituido), "antigo": antigo,
                "restituido": restituido, "aumento_ppng": r2(x["emitido"] - x["ganho"]), "comissao": x["comissao"], "comissao_paga": x["comissao_paga"], "cosseguro": 0.0,
                "avisado": x["avisado"], "pago": x["pago"], "salvados": salvados, "ressarcimentos": r2(x["recuperado"] - salvados),
            }
        return {**f, "fracao_regular": fracao_regular, "pago_com_nota": ritmo["pago_com_nota"], "aplicacoes": resgates[i]}

    fatos = [fatos_do_mes(i) for i in range(len(meses))]
    saldos, saida, negativas, credito = _abertura(c, ritmo, grupos, antigos, taxas), [], ZERO, SEM_CREDITO
    for m, f in zip(meses, fatos):
        if m["mes"].endswith("-01"):
            saldos = _encerrar(saldos)
        x = dere_do_mes(f, saldos, ano, negativas, credito)
        saida.append({"mes": m["mes"], "fatos": f, "saldos_iniciais": saldos, "negativas_iniciais": negativas, "credito_inicial": credito, **x})
        saldos, negativas, credito = x["saldos"], x["negativas"], x["apuracao"]["saldo"]

    def total(ler: Any) -> float:
        return r2(sum(ler(x) for x in saida))

    return {
        "meses": saida, "taxas": taxas,
        "total": {
            "recebido": total(lambda x: sum(x["fatos"][g]["recebido"] + x["fatos"][g]["antigo"] - x["fatos"][g]["restituido"] for g in GRUPOS)),
            "tributo_sem": total(lambda x: x["sem"]["tributo"]), "tributo_com": total(lambda x: x["com"]["tributo"]), "tributo": total(lambda x: x["apuracao"]["tributo"]),
            "credito_compras": total(lambda x: x["apuracao"]["credito_compras"]), "credito_usado": total(lambda x: x["apuracao"]["credito_usado"]),
            "a_recolher": total(lambda x: x["apuracao"]["a_recolher"]), "liquido": total(lambda x: x["apuracao"]["liquido"]), "hoje": total(lambda x: x["hoje"]["tributo"]),
            "saldo_credor": credito["total"], "rendimento": rendimento,
        },
    }


def _abertura(c: dict[str, float], ritmo: dict[str, Any], grupos: dict[str, dict[str, float]], antigos: dict[str, float], taxas: dict[str, float]) -> dict[str, float]:
    """Saldos do começo, com sinal: devedor é positivo. O prêmio a receber que ainda vai pagar CBS entra líquido dela, e a provisão acompanha."""
    embutido = {g: r2((grupos[g]["a_receber"] - antigos[g]) * taxas[g]) for g in GRUPOS}
    saldos = {
        "bancos": c["caixa"], "resseguro_receber": c["creditos_de_resseguro"], "outros_creditos": c["outros_creditos"],
        "comissao_diferida": c["comissao_diferida"], "imobilizado": c["imobilizado_e_intangivel"], "contas_a_pagar": -c["contas_a_pagar"], "depositos": -c["depositos"],
        "ppng": -r2(c["ppng"] - embutido["sem"] - embutido["com"]), "ibnr": -c["ibnr"], "outros_debitos": -c["outros_debitos"],
        **dict(zip((a["conta"] for a in ritmo["aplicacoes"]), repartir(c["aplicacoes"], [a["parte"] for a in ritmo["aplicacoes"]]))),
    }
    for g in GRUPOS:
        x = grupos[g]
        saldos |= {
            f"premios_{g}": r2(x["a_receber"] - antigos[g] - embutido[g]), f"antigos_{g}": antigos[g], f"salvados_{g}": x["estoque"],
            f"comissoes_{g}": -x["comissao_a_pagar"], f"sinistros_{g}": -x["a_pagar"],
        }
    saldos["patrimonio"] = -r2(sum(saldos.values()))
    return {k: v for k, v in saldos.items() if v}


def _encerrar(saldos: dict[str, float]) -> dict[str, float]:
    """Em janeiro as contas de resultado recomeçam do zero, e o resultado do ano passa para o patrimônio."""
    resultado = r2(sum(v for k, v in saldos.items() if k.startswith("r_")))
    abertos = {k: v for k, v in saldos.items() if not k.startswith("r_")}
    return {**abertos, "patrimonio": r2(abertos.get("patrimonio", 0.0) + resultado)}
