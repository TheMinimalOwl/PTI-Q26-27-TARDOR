"""Tests de los tres pipelines con un LLM simulado.

No se llama a ningun modelo: se comprueba que el pipeline monta bien el
contexto, que sabe leer la respuesta del LLM y que degrada con elegancia
cuando el LLM falla.
"""

from __future__ import annotations

import numpy as np
import pytest

from rag.llm import BaseLLM, LLMError, LLMResponse
from rag.pipelines import catalogo, equivalencia, format_context, qa
from rag.retriever import Filters, Retriever
from rag.store import VectorStore


class FakeLLM(BaseLLM):
    """Devuelve una respuesta fija y cuenta las llamadas."""

    provider = "fake"
    model = "fake-1b"

    def __init__(self, respuesta: str = "", error: Exception | None = None):
        self.respuesta = respuesta
        self.error = error
        self.llamadas: list[tuple[str, str]] = []

    def chat(self, system: str, user: str) -> LLMResponse:
        self.llamadas.append((system, user))
        if self.error:
            raise self.error
        return LLMResponse(text=self.respuesta, provider=self.provider, model=self.model)


class FakeEmbedder:
    """Embedder que devuelve vectores fijos segun el texto."""

    spec = type("Spec", (), {"key": "fake", "hf_id": "fake", "dim": 3, "note": ""})()

    def encode_one(self, text: str, is_query: bool = True) -> np.ndarray:
        v = np.zeros(3, dtype=np.float32)
        v[0] = 1.0 if "aceite" in text.lower() else 0.0
        v[1] = 1.0 if "leche" in text.lower() else 0.0
        v[2] = 1.0 if "mercadona" in text.lower() else 0.0
        n = np.linalg.norm(v)
        return v / n if n else v

    def encode(self, texts, is_query=False):
        return np.array([self.encode_one(t, is_query) for t in texts], dtype=np.float32)

    def describe(self):
        return {"key": "fake"}


@pytest.fixture
def retriever() -> Retriever:
    docs = [
        {"id": "1", "name": "Aceite de oliva 1 l", "chain": "mercadona", "category": "Aceites", "total": "12.50", "unit_price": "12.50", "unit": "l", "size": "1", "size_format": "l", "url": "u1"},
        {"id": "2", "name": "Aceite de oliva 0.5 l", "chain": "carrefour", "category": "Aceites", "total": "6.80", "unit_price": "13.60", "unit": "l", "size": "0.5", "size_format": "l", "url": "u2"},
        {"id": "3", "name": "Leche entera 1 l", "chain": "mercadona", "category": "Leche", "total": "1.15", "unit_price": "1.15", "unit": "l", "size": "1", "size_format": "l", "url": "u3"},
    ]
    vectores = np.array(
        [[1.0, 0.0, 1.0], [0.95, 0.0, 0.0], [0.0, 1.0, 1.0]], dtype=np.float32
    )
    store = VectorStore(dim=3)
    store.add(vectores, docs)
    return Retriever(FakeEmbedder(), store)


def test_contexto_incluye_el_id_para_poder_citar(retriever):
    hits = retriever.search("aceite", k=2)
    contexto = format_context(hits)
    assert "[1]" in contexto
    assert "Aceite de oliva 1 l" in contexto
    assert "EUR/l" in contexto


def test_catalogo_sin_llm_devuelve_hits(retriever):
    res = catalogo(retriever, None, "aceite de oliva", k=2)
    assert len(res.hits) == 2
    assert res.respuesta is None


def test_catalogo_con_llm(retriever):
    llm = FakeLLM("MEJOR: [1] Aceite de oliva 1 l - precio total 12.50 EUR")
    res = catalogo(retriever, llm, "aceite de oliva", k=2)
    assert res.respuesta is not None
    assert "[1]" in res.respuesta
    # El prompt lleva el contexto con los ids.
    assert "[1]" in llm.llamadas[0][1]


def test_catalogo_degrada_si_el_llm_falla(retriever):
    llm = FakeLLM(error=LLMError("sin conexion"))
    res = catalogo(retriever, llm, "aceite", k=2)
    assert res.respuesta is None
    assert res.error is not None
    assert len(res.hits) == 2  # la recuperacion no se pierde


def test_qa_parte_la_respuesta_y_las_fuentes(retriever):
    llm = FakeLLM(
        "RESPUESTA: El aceite de 1 l cuesta 12.50 EUR.\n"
        "FUENTES: [1] Aceite de oliva 1 l - el mas barato por litro"
    )
    res = qa(retriever, llm, "¿cuanto cuesta el aceite de 1 l?")
    assert "12.50" in res.respuesta
    assert res.fuentes == ["1"]


def test_qa_sin_llm(retriever):
    res = qa(retriever, None, "aceite")
    assert res.respuesta is None
    assert res.hits


def test_equivalencia_elige_el_candidato_del_llm(retriever):
    llm = FakeLLM('{"pid": "2", "confianza": 0.82, "motivo": "mismo producto, misma marca propia"}')
    origen = retriever.get("1")
    res = equivalencia(retriever, llm, origen, chain_destino="carrefour")
    assert res.pid_elegido == "2"
    assert res.confianza == 0.82
    assert "mismo producto" in res.motivo


def test_equivalencia_sin_llm_devuelve_el_primero(retriever):
    origen = retriever.get("1")
    res = equivalencia(retriever, None, origen, chain_destino="carrefour")
    assert res.pid_elegido == res.top1_recuperado
    assert res.proveedor is None


def test_equivalencia_filtra_por_cadena_destino(retriever):
    origen = retriever.get("1")
    res = equivalencia(retriever, None, origen, chain_destino="carrefour", k=5)
    for h in res.candidatos:
        assert h.doc["chain"] == "carrefour"


def test_equivalencia_sin_candidato_devuelve_none(retriever):
    origen = retriever.get("1")
    res = equivalencia(retriever, None, origen, chain_destino="cadena-inexistente")
    assert res.candidatos == []
    assert res.pid_elegido is None


class StoreComoLaApi(VectorStore):
    """Como ApiStore: pide `max(k * 4, 20)` a la API y la API solo filtra por cadena si se
    lo pasan en `filters`; `where` se aplica despues, sobre lo que ha llegado."""

    def search(self, query, k=5, where=None, exclude_ids=None, filters=None):
        pedidos = max(k * 4, 20)
        en_api = filters.matches if filters is not None else None
        llegan = super().search(query, k=pedidos, where=en_api, exclude_ids=exclude_ids)
        return [h for h in llegan if where is None or where(h.doc)][:k]


@pytest.mark.parametrize("con_llm", [False, True])
def test_equivalencia_pide_la_cadena_destino_a_la_api(con_llm):
    # 40 leches de Mercadona (mas de las 32 que se piden) mas parecidas al origen que la unica
    # de Consum: si el filtro de cadena no va en la peticion, la API devuelve solo Mercadona y
    # no queda candidato.
    docs, vectores = [], []
    for i in range(40):
        # "mercadona" en el nombre: el embedder falso acerca el origen a las de Mercadona.
        docs.append({"id": f"m{i}", "name": f"Leche desnatada mercadona {i}", "chain": "mercadona", "unit": "l"})
        vectores.append([0.0, 1.0, 1.0])
    docs.append({"id": "c1", "name": "Leche Desnatada Brik", "chain": "consum", "unit": "l"})
    vectores.append([0.0, 1.0, 0.0])
    store = StoreComoLaApi(dim=3)
    store.add(np.array(vectores, dtype=np.float32), docs)
    retriever = Retriever(FakeEmbedder(), store)
    llm = FakeLLM('{"pid": "c1", "confianza": 0.9, "motivo": "misma leche"}') if con_llm else None

    res = equivalencia(retriever, llm, docs[0], chain_destino="consum")
    assert [h.doc["id"] for h in res.candidatos] == ["c1"]
    assert res.pid_elegido == "c1"


def test_presupuesto_de_la_pregunta_como_filtro():
    from decimal import Decimal

    from rag.retriever import con_presupuesto

    assert con_presupuesto("algo para desayunar por menos de 2 euros", None).max_total == Decimal("2")
    assert con_presupuesto("aceite hasta 5,50 €", None).max_total == Decimal("5.50")
    assert con_presupuesto("leche máximo 1 eur", None).max_total == Decimal("1")
    assert con_presupuesto("leche entera 2 l", None) is None  # "2 l" no es un precio
    # un filtro explicito manda sobre la frase
    assert con_presupuesto("menos de 2 euros", Filters(max_total="3")).max_total == Decimal("3")
    assert con_presupuesto("menos de 2 euros", Filters(chain="consum")).chain == "consum"


def test_pregunta_recupera_de_todas_las_cadenas():
    # 10 leches de Mercadona mas parecidas que la de Consum: con el top-k de todo el catalogo
    # el asistente solo veia Mercadona. Ahora ve unas cuantas de cada cadena.
    from rag.chain import recuperar_para_pregunta

    docs = [{"id": f"m{i}", "name": f"Leche mercadona {i}", "chain": "mercadona", "total": "1"} for i in range(10)]
    docs.append({"id": "c1", "name": "Leche entera", "chain": "consum", "total": "0.9"})
    docs.append({"id": "c2", "name": "Leche cara", "chain": "consum", "total": "3"})
    store = VectorStore(dim=3)
    store.add(np.array([[0.0, 1.0, 1.0]] * 10 + [[0.0, 1.0, 0.2], [0.0, 1.0, 0.1]], dtype=np.float32), docs)
    r = Retriever(FakeEmbedder(), store)

    hits = recuperar_para_pregunta(r, "leche mercadona", 5, None)
    assert {h.doc["chain"] for h in hits} == {"mercadona", "consum"}
    assert [h.rank for h in hits] == list(range(1, len(hits) + 1))
    # y con presupuesto no entra la leche de 3 EUR
    hits = recuperar_para_pregunta(r, "leche mercadona por menos de 2 euros", 5, None)
    assert "c2" not in {h.doc["id"] for h in hits} and "c1" in {h.doc["id"] for h in hits}


def test_por_cadena_mezcla_texto_y_vector():
    # "Huevo L 12UD" de Consum no entraba en los 3 por vector (similitudes planas);
    # la busqueda por nombre lo trae y va delante de los de vector de su cadena.
    docs = [
        {"id": "m1", "name": "Huevos grandes L", "chain": "mercadona", "total": "3.05"},
        {"id": "c1", "name": "Huevos Camperos L", "chain": "consum", "total": "2.6"},
        {"id": "c2", "name": "Huevo L 12UD", "chain": "consum", "total": "3.05"},
        {"id": "c3", "name": "Huevo L lujo", "chain": "consum", "total": "9"},
    ]

    class StoreConTexto(VectorStore):
        def __init__(self, *a, **k):
            super().__init__(*a, **k)
            self.textos = []

        def search_texto(self, texto, k=3, filters=None):
            from rag.store import Hit

            self.textos.append((texto, filters.chain))
            ids = {"consum": ["c2", "c1", "c3"]}.get(filters.chain, [])
            sel = [d for i in ids for d in self.docs if d["id"] == i and filters.matches(d)]
            return [Hit(doc=d, score=0.0, rank=n + 1) for n, d in enumerate(sel[:k])]

    store = StoreConTexto(dim=3)
    store.add(np.array([[0, 1, 1], [0, 1, 0.9], [0, 1, 0.1], [0, 1, 0]], dtype=np.float32), docs)
    r = Retriever(FakeEmbedder(), store)

    # (FakeEmbedder: "leche mercadona" se parece mas a m1 que a los de Consum)
    hits = r.search_por_cadena("leche mercadona", k_por_cadena=1, k_texto_por_cadena=2)
    ids = [h.id for h in hits]
    assert ids == ["m1", "c2", "c1"]  # c1 sale por texto y por vector: una sola vez
    assert [h.rank for h in hits] == [1, 2, 3]
    assert all(h.score > 0 for h in hits)  # los de texto toman la similitud de su cadena
    assert {c for _, c in store.textos} == {"mercadona", "consum"}

    # el presupuesto tambien filtra los de texto
    hits = r.search_por_cadena("leche mercadona", k_por_cadena=1, filters=Filters(max_total="3"), k_texto_por_cadena=2)
    assert "c2" not in {h.id for h in hits} and "c1" in {h.id for h in hits}

    # sin k_texto_por_cadena no se usa la busqueda por texto
    store.textos.clear()
    r.search_por_cadena("huevos L", k_por_cadena=1)
    assert store.textos == []


def test_equivalencia_destino_con_mayusculas_distintas(retriever):
    """El destino 'Carrefour' tiene que encontrar los 'carrefour' de los datos."""
    origen = retriever.get("1")
    res = equivalencia(retriever, None, origen, chain_destino="Carrefour")
    assert res.candidatos
    for h in res.candidatos:
        assert h.doc["chain"] == "carrefour"


def test_equivalencia_sin_destino_excluye_la_origen_aunque_venga_en_mayusculas(retriever):
    """Origen 'Mercadona' con datos en 'mercadona': la exclusion tiene que funcionar.

    Antes comparaba exacto y no excluia nada: los candidatos de la propia
    cadena se colaban en la lista de equivalentes.
    """
    origen = dict(retriever.get("1"))
    origen["chain"] = "Mercadona"
    res = equivalencia(retriever, None, origen)
    assert res.candidatos
    for h in res.candidatos:
        assert h.doc["chain"] != "mercadona"
