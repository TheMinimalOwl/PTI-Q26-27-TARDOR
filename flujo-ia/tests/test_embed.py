"""Tests de `POST /embed`, el contrato con API/BD.

La mayoria usan un embedder falso (no hace falta descargar el modelo) para
comprobar auth, validacion, orden y prefijos. El ultimo usa el e5-small real y
se salta si no esta instalado sentence-transformers.
"""

from __future__ import annotations

import numpy as np
import pytest

from rag import config, serve

CLAVE = "clave-de-test"


class _FakeEmbedder:
    """Devuelve un vector de 384 dim que codifica el indice del texto."""

    spec = config.embedding_spec("e5-small")

    def __init__(self):
        self.llamadas: list[tuple[list[str], bool]] = []

    def encode(self, texts, is_query=False, normalize=True):
        self.llamadas.append((list(texts), is_query))
        out = np.zeros((len(texts), self.spec.dim), dtype=np.float32)
        for i in range(len(texts)):
            out[i, i % self.spec.dim] = 1.0
        return out


@pytest.fixture
def fake(monkeypatch):
    monkeypatch.setenv("RAG_EMBED_API_KEY", CLAVE)
    emb = _FakeEmbedder()
    monkeypatch.setitem(serve._ESTADO, "embedder_contrato", emb)
    serve.app.config["TESTING"] = True
    with serve.app.test_client() as c:
        yield c, emb


def _post(c, body, clave=CLAVE):
    headers = {"X-API-Key": clave} if clave is not None else {}
    return c.post("/embed", json=body, headers=headers)


def test_sin_clave_da_401(fake):
    c, _ = fake
    assert _post(c, {"texts": ["x"]}, clave=None).status_code == 401
    assert _post(c, {"texts": ["x"]}, clave="mala").status_code == 401


def test_servicio_sin_clave_configurada_da_503(fake, monkeypatch):
    c, _ = fake
    monkeypatch.delenv("RAG_EMBED_API_KEY")
    assert _post(c, {"texts": ["x"]}).status_code == 503


def test_devuelve_384_floats_en_el_mismo_orden(fake):
    c, emb = fake
    r = _post(c, {"texts": ["a", "b", "c"], "kind": "passage"})
    assert r.status_code == 200
    vecs = r.get_json()["embeddings"]
    assert len(vecs) == 3
    assert all(len(v) == 384 for v in vecs)
    assert [int(np.argmax(v)) for v in vecs] == [0, 1, 2]
    assert emb.llamadas == [(["a", "b", "c"], False)]


def test_kind_query_usa_el_prefijo_de_query(fake):
    c, emb = fake
    assert _post(c, {"texts": ["leche"], "kind": "query"}).status_code == 200
    assert emb.llamadas[-1] == (["leche"], True)


def test_kind_por_defecto_es_passage(fake):
    c, emb = fake
    assert _post(c, {"texts": ["leche"]}).status_code == 200
    assert emb.llamadas[-1][1] is False


def test_no_duplica_el_prefijo_si_el_cliente_ya_lo_trae(fake):
    c, emb = fake
    _post(c, {"texts": ["passage: leche", "query: pan"], "kind": "passage"})
    assert emb.llamadas[-1][0] == ["leche", "pan"]


def test_lista_vacia(fake):
    c, emb = fake
    r = _post(c, {"texts": []})
    assert r.status_code == 200
    assert r.get_json() == {"embeddings": []}
    assert emb.llamadas == []


@pytest.mark.parametrize(
    "body",
    [
        {},
        {"texts": "no es lista"},
        {"texts": ["ok", 3]},
        {"texts": ["ok"], "kind": "documento"},
    ],
)
def test_validacion_da_400(fake, body):
    c, _ = fake
    assert _post(c, body).status_code == 400


def test_limites_dan_413(fake, monkeypatch):
    c, _ = fake
    monkeypatch.setattr(config, "EMBED_MAX_TEXTS", 2)
    assert _post(c, {"texts": ["a", "b", "c"]}).status_code == 413
    monkeypatch.setattr(config, "EMBED_MAX_CHARS", 5)
    assert _post(c, {"texts": ["demasiado largo"]}).status_code == 413


def test_e5_small_real(monkeypatch):
    """Con el modelo real: 384 dim, norma 1 y la query cerca de su producto."""
    pytest.importorskip("sentence_transformers")
    monkeypatch.setenv("RAG_EMBED_API_KEY", CLAVE)
    monkeypatch.setitem(serve._ESTADO, "embedder_contrato", None)
    serve.app.config["TESTING"] = True
    with serve.app.test_client() as c:
        prods = ["Aceite de oliva virgen extra 1 L", "Detergente para lavadora 40 lavados"]
        rp = _post(c, {"texts": prods, "kind": "passage"})
        rq = _post(c, {"texts": ["aceite de oliva"], "kind": "query"})
    assert rp.status_code == rq.status_code == 200
    P = np.array(rp.get_json()["embeddings"])
    q = np.array(rq.get_json()["embeddings"][0])
    assert P.shape == (2, 384)
    assert np.allclose(np.linalg.norm(P, axis=1), 1.0, atol=1e-3)
    assert P[0] @ q > P[1] @ q
