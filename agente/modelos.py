"""Contratos Pydantic estritos do agente diario da Newsletter."""
from __future__ import annotations

from typing import Any, Literal
from pydantic import BaseModel, Field, field_validator

VerticalId = Literal[
    "corretores",
    "seguradoras",
    "resseguradoras",
    "previdencia_eapc",
    "capitalizacao",
]
SeloOrigem = Literal["contorno", "dourado"]


class FonteConfig(BaseModel):
    id: str
    nome: str
    tier: Literal[1, 2]
    tipo_coletor: str
    url: str
    url_publica: str
    url_fallback: str | None = None
    urls_extras: list[str] = Field(default_factory=list)
    repositorios: list[str] = Field(default_factory=list)
    verticais: list[VerticalId] = Field(default_factory=list)
    habilitado: bool = True


class ItemColetado(BaseModel):
    fonte_id: str
    fonte_nome: str
    tier: Literal[1, 2]
    titulo: str = Field(min_length=3, max_length=400)
    resumo_bruto: str = Field(default="", max_length=2500)
    url: str = Field(pattern=r"^https?://")  # O link vai para a página, então nada de javascript: ou data:
    data: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
    data_conhecida: bool = True  # Falso quando a fonte não mostra a data e vale o dia da coleta
    verticais_sugeridas: list[VerticalId] = Field(default_factory=list)
    checagem_manual: bool = False
    hash_conteudo: str | None = None


class PropostaPatchRegra(BaseModel):
    """Patch declarativo restrito exclusivamente a arquivos em regras/*.json."""

    arquivo_alvo: str = Field(pattern=r"^regras/([a-z0-9_]+/)?[a-z0-9_]+\.json$")
    caminho_json: list[str] = Field(min_length=1)
    valor_anterior: Any
    valor_proposto: Any
    fundamento_legal: str = Field(min_length=5)
    url_fonte: str = Field(min_length=8)

    @field_validator("arquivo_alvo")
    @classmethod
    def bloquear_traversal(cls, v: str) -> str:
        if ".." in v or v.startswith("/") or "schema.json" in v:
            raise ValueError("arquivo_alvo nao permitido para patch automatico")
        return v


class ClassificacaoNoticia(BaseModel):
    relevante: bool
    resumo: str = Field(min_length=10, max_length=600)
    verticais: list[VerticalId] = Field(min_length=1)
    situacao: str = Field(default="Publicado", max_length=80)
    efeito_pagina: str = Field(min_length=5, max_length=300)
    selo: SeloOrigem = "contorno"
    ato_oficial_confirmado: bool = False
    exige_mudanca_algoritmica: bool = False
    nota_algoritmica: str | None = None
    patches_regras: list[PropostaPatchRegra] = Field(default_factory=list)


class ResultadoColetaFonte(BaseModel):
    fonte_id: str
    fonte_nome: str
    tier: Literal[1, 2]
    status: Literal["ok", "aviso", "erro"]
    itens: list[ItemColetado] = Field(default_factory=list)
    mensagem: str = ""
    novo_hash: str | None = None
    novas_releases_rfb: dict[str, str] = Field(default_factory=dict)
