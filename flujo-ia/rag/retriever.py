"""Recuperacion: busqueda densa sobre el indice con filtros de metadatos.

El filtro se aplica **antes** del top-k (ver `VectorStore.search`). Es
importante en este dominio: "el aceite mas barato" tiene que filtrar por
categoria y por precio *antes* de elegir los k mejores, no despues.
"""

from __future__ import annotations

import re
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, replace
from decimal import Decimal

from .embeddings import Embedder
from .ingest import Product
from .store import Hit, VectorStore


def _dec(v) -> Decimal | None:
    if v is None:
        return None
    try:
        return Decimal(str(v))
    except Exception:
        return None


# "menos de 2 euros", "por debajo de 3 €", "hasta 5 eur", "maximo 1,50 euros"...
_PRESUPUESTO = re.compile(
    r"(?:menos de|por debajo de|hasta|m[aá]ximo(?: de)?|no m[aá]s de)\s*"
    r"(\d+(?:[.,]\d+)?)\s*(?:€|eur(?:os?)?\b)",
    re.IGNORECASE,
)


def con_presupuesto(question: str, filters: "Filters | None") -> "Filters | None":
    """Si la pregunta pone un precio maximo y `filters` no, lo anade como `max_total`:
    con "algo para desayunar por menos de 2 euros" la busqueda devolvia productos de
    mas de 2 EUR y el asistente contestaba que no habia nada."""
    m = _PRESUPUESTO.search(question or "")
    if not m or (filters is not None and filters.max_total is not None):
        return filters
    return replace(filters or Filters(), max_total=m.group(1).replace(",", "."))


@dataclass
class Filters:
    """Restricciones de la consulta."""

    chain: str | None = None
    chains: list[str] | None = None
    category: str | None = None
    min_total: Decimal | None = None
    max_total: Decimal | None = None
    min_unit_price: Decimal | None = None
    max_unit_price: Decimal | None = None

    def __post_init__(self) -> None:
        # Los importes pueden llegar como string (CLI, JSON): se normalizan a
        # Decimal para no comparar floats con Decimal en la fila.
        for campo in ("min_total", "max_total", "min_unit_price", "max_unit_price"):
            valor = getattr(self, campo)
            if valor is not None and not isinstance(valor, Decimal):
                setattr(self, campo, _dec(valor))
        # Las cadenas se comparan sin distincion de mayusculas: una fuente
        # puede decir "Mercadona" y la peticion "mercadona" (o al reves).
        # Con igualdad exacta, un solo caracter distinto dejaba la busqueda
        # sin candidatos ("no encuentra similares").
        if self.chain:
            self.chain = self.chain.strip().lower()
        if self.chains:
            self.chains = [c.strip().lower() for c in self.chains]

    def matches(self, doc: dict) -> bool:
        cadena = str(doc.get("chain") or "").lower()
        if self.chain and cadena != self.chain:
            return False
        if self.chains and cadena not in self.chains:
            return False
        if self.category:
            cat = str(doc.get("category", ""))
            if self.category.lower() not in cat.lower():
                return False
        total = _dec(doc.get("total"))
        if self.min_total is not None and (total is None or total < self.min_total):
            return False
        if self.max_total is not None and (total is None or total > self.max_total):
            return False
        up = _dec(doc.get("unit_price"))
        if self.min_unit_price is not None and (up is None or up < self.min_unit_price):
            return False
        if self.max_unit_price is not None and (up is None or up > self.max_unit_price):
            return False
        return True

    def describe(self) -> str:
        bits = []
        for label, value in (
            ("cadena", self.chain),
            ("cadenas", ",".join(self.chains) if self.chains else None),
            ("categoria", self.category),
            ("precio>= ", self.min_total),
            ("precio<= ", self.max_total),
            ("unitario>= ", self.min_unit_price),
            ("unitario<= ", self.max_unit_price),
        ):
            if value is not None:
                bits.append(f"{label}{value}")
        return ", ".join(bits) if bits else "sin filtros"


class Retriever:
    """Empaqueta embeddings + indice y ofrece busqueda con filtros."""

    def __init__(self, embedder: Embedder, store: VectorStore):
        self.embedder = embedder
        self.store = store

    def search(
        self,
        query: str,
        k: int = 5,
        filters: Filters | None = None,
        exclude_ids: set[str] | None = None,
    ) -> list[Hit]:
        qv = self.embedder.encode_one(query, is_query=True)
        if hasattr(self.store, "search_query"):  # ApiStore: necesita el texto
            return self.store.search_query(
                query, qv, k=k, exclude_ids=exclude_ids, filters=filters
            )
        return self.store.search(
            qv,
            k=k,
            where=filters.matches if filters else None,
            exclude_ids=exclude_ids,
            filters=filters,
        )

    def search_product(
        self,
        product: Product,
        k: int = 5,
        filters: Filters | None = None,
        exclude_ids: set[str] | None = None,
    ) -> list[Hit]:
        """Busca usando el texto de un producto como consulta.

        Se usa para equivalencia: la consulta es el producto origen, no una
        frase escrita por una persona.
        """
        qv = self.embedder.encode_one(product.embed_text, is_query=True)
        if hasattr(self.store, "search_query"):  # ApiStore: busca por el nombre
            return self.store.search_query(
                product.name, qv, k=k, exclude_ids=exclude_ids, filters=filters
            )
        return self.store.search(
            qv,
            k=k,
            where=filters.matches if filters else None,
            exclude_ids=exclude_ids,
            filters=filters,
        )

    def search_vectors(
        self,
        vectors,
        k: int = 5,
        filters: Filters | None = None,
        exclude_ids: set[str] | None = None,
    ) -> list[list[Hit]]:
        """Busqueda por lote: **una** pasada de embedding para N consultas.

        Importante en CPU: codificar una consulta con bge-m3 (568M) cuesta
        ~1 s, asi que 510 consultas sueltas son casi 10 minutos. Codificando
        en lote, la misma evaluacion tarda segundos.
        """
        return [
            self.store.search(
                v,
                k=k,
                where=filters.matches if filters else None,
                exclude_ids=exclude_ids,
                filters=filters,
            )
            for v in vectors
        ]

    def cadenas(self) -> list[str]:
        return sorted({str(d.get("chain")) for d in self.store.docs if d.get("chain")})

    def search_por_cadena(
        self,
        query: str,
        k_por_cadena: int = 3,
        filters: Filters | None = None,
        k_texto_por_cadena: int = 0,
    ) -> list[Hit]:
        """Unos cuantos productos de **cada** cadena para una pregunta.

        Para preguntas como "donde esta mas barata la leche": el top-k de todo el
        catalogo suele ser de una sola cadena (las similitudes de e5 son muy planas) y
        el asistente acababa diciendo que la mas barata era de Mercadona sin haber visto
        las demas. Si `filters` ya fija una cadena, es una busqueda normal.

        Por cadena: los `k_texto_por_cadena` primeros de la busqueda por nombre del store
        (si la tiene, `search_texto`) y luego los `k_por_cadena` mas parecidos por vector,
        sin repetir. Las puntuaciones de las dos busquedas no son comparables, asi que el
        orden es: dentro de cada cadena, texto y despues vector; entre cadenas, por turnos
        (el 1.o de cada una, luego el 2.o...), empezando por la de mejor similitud.
        """
        cadenas = self.cadenas()
        if (filters and (filters.chain or filters.chains)) or len(cadenas) < 2:
            return self.search(query, k=k_por_cadena * max(len(cadenas), 1), filters=filters)
        qv = self.embedder.encode_one(query, is_query=True)  # una sola vez para todas
        base = filters or Filters()
        con_texto = k_texto_por_cadena > 0 and hasattr(self.store, "search_texto")

        def por_vector(cadena: str) -> list[Hit]:
            f = replace(base, chain=cadena)
            if hasattr(self.store, "search_query"):  # ApiStore: una peticion por cadena
                return self.store.search_query(query, qv, k=k_por_cadena, filters=f)
            return self.store.search(qv, k=k_por_cadena, where=f.matches, filters=f)

        def por_texto(cadena: str) -> list[Hit]:
            if not con_texto:
                return []
            return self.store.search_texto(
                query, k=k_texto_por_cadena, filters=replace(base, chain=cadena)
            )

        # Todas las peticiones (vector y texto de cada cadena) a la vez.
        with ThreadPoolExecutor(max_workers=2 * len(cadenas)) as pool:
            vec = list(pool.map(por_vector, cadenas))
            txt = list(pool.map(por_texto, cadenas))

        bloques = []
        for v, t in zip(vec, txt):
            mejor = max((h.score for h in v), default=0.0)
            ids_texto = {h.id for h in t}
            vistos: set = set()
            bloque = []
            for h in t + v:
                if h.id in vistos:
                    continue
                vistos.add(h.id)
                # Los de texto toman la similitud del mejor de su cadena: no tienen coseno.
                bloque.append(replace(h, score=mejor) if h.id in ids_texto else h)
            if bloque:
                bloques.append((mejor, bloque))
        bloques.sort(key=lambda b: -b[0])
        hits = []
        for i in range(max((len(b) for _, b in bloques), default=0)):
            hits.extend(b[i] for _, b in bloques if i < len(b))
        return [replace(h, rank=i + 1) for i, h in enumerate(hits)]

    def encode_products(self, products: list[Product]) -> list:
        """Codifica varios productos origen en una sola pasada."""
        return self.embedder.encode([p.embed_text for p in products], is_query=True)

    def get(self, product_id: str) -> dict | None:
        return self.store.get(product_id)
