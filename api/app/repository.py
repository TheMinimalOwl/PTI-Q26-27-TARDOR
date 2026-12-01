"""Consultes a la BD. Els routers no escriuen SQL: només criden aquestes funcions."""
from datetime import date
from decimal import Decimal

from sqlalchemy import (
    Integer, Numeric, and_, case, cast, func, literal, literal_column, or_, select, true,
)
from sqlalchemy.orm import Session, aliased, joinedload

from .config import settings
from .models import Chain, Price, Product, Store
from .schemas import ChainOut, PriceOut, ProductDetail, ProductSummary, VectorHit


# Format de la mida de l'etiqueta → (unitat base, factor). La mateixa taula que la ingesta
# (flujo-entrada/docs/03-contratos-datos.md): 500 g = 500 × 0,001 = 0,5 kg.
SIZE_FORMATS = {
    "kg": ("kg", Decimal("1")),
    "g": ("kg", Decimal("0.001")),
    "100 g": ("kg", Decimal("0.1")),
    "l": ("l", Decimal("1")),
    "ml": ("l", Decimal("0.001")),
    "cl": ("l", Decimal("0.01")),
    "100 ml": ("l", Decimal("0.1")),
    "ud": ("ud", Decimal("1")),
    "u": ("ud", Decimal("1")),
    "ud.": ("ud", Decimal("1")),
    "dc": ("ud", Decimal("12")),
    "dz": ("ud", Decimal("12")),
    "m": ("m", Decimal("1")),
    "lv": ("lavado", Decimal("1")),
}


def _latest_price():
    """Preu més recent del producte de la fila (JOIN LATERAL ... LIMIT 1).

    Es busca producte a producte amb l'índex ix_prices_product_date, així que el cost depèn
    dels productes trobats, no de quants preus hi ha a la taula. Abans era un DISTINCT ON
    sobre tots els preus: PostgreSQL estima malament quants productes passen el filtre per
    nom (unaccent ILIKE), triava un nested loop i el repetia per cada producte (35 s per a
    «aceite oliva» amb 786.000 preus). Es fa servir amb `.join(latest, true())` (o
    `.outerjoin` per mantenir els productes sense preu). A igualtat de dia, el de més id."""
    latest = (
        select(Price)
        .where(Price.product_id == Product.id)
        .order_by(Price.observed_on.desc(), Price.id.desc())
        .limit(1)
        .correlate(Product)
        .subquery()
        .lateral()
    )
    return aliased(Price, latest)


def _in_catalog():
    """El producte té algun preu dels últims `settings.catalog_days` dies (EXISTS amb
    l'índex ix_prices_product_date). Amaga el que ja no és al catàleg: abans sortien, per
    exemple, 1.706 productes de Consum amb l'últim preu de tres setmanes enrere."""
    if settings.catalog_days <= 0:
        return true()
    return (
        select(Price.id)
        .where(
            Price.product_id == Product.id,
            Price.observed_on >= func.current_date() - settings.catalog_days,
        )
        .exists()
    )


def _escape_like(text: str) -> str:
    return text.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def _price_out(price: Price | None, store_code: str | None) -> PriceOut | None:
    if price is None:
        return None
    return PriceOut(
        observed_on=price.observed_on,
        store=store_code or "",
        total=price.total,
        unit_price=price.unit_price,
        unit_src=price.unit_src,
    )


def _summary(product: Product, price: Price | None, store_code: str | None) -> dict:
    return dict(
        id=product.id,
        name=product.name,
        chain=ChainOut.model_validate(product.chain),
        category=product.category,
        unit=product.unit,
        url=product.url,
        image=product.image_url or None,
        price=_price_out(price, store_code),
    )


def _pack_size(latest, unit: str):
    """Mida d'un paquet en `unit` (expressió SQL).

    Primer la de l'etiqueta (`size` × factor de `size_format`), si és un número i el format
    és d'aquesta unitat. Si no, total ÷ preu unitari: és menys fiable perquè el preu unitari
    de la font de vegades no quadra (oferta, pes escorregut, packs…)."""
    factors = {fmt: f for fmt, (base, f) in SIZE_FORMATS.items() if base == unit}
    from_label = None
    if factors:
        factor = case(factors, value=func.lower(func.trim(Product.size_format)))
        number = cast(func.replace(Product.size, ",", "."), Numeric)
        from_label = case((Product.size.regexp_match(r"^[0-9]+([.,][0-9]+)?$"), number * factor))
    from_prices = latest.total / func.nullif(latest.unit_price, 0)
    if from_label is None:
        return from_prices
    return func.coalesce(func.nullif(from_label, 0), from_prices)


def _forms(word: str) -> list[str]:
    """La paraula en singular i en plural, amb les regles del castellà: «huevos» → «huevo»,
    «limones» → «limon», «leche» → «leches». Abans es comparava l'arrel de PostgreSQL
    ('spanish'), però l'arrel ajunta paraules diferents: «leche» i «lecho» fan «lech», i per
    a «leche» sortia «Lecho vegetal mascotas» entre les primeres."""
    forms = {word}
    if word.endswith("es") and len(word) > 4:
        forms.add(word[:-2])  # limones → limon, panes → pan
    if word.endswith("s") and len(word) > 3:
        forms.add(word[:-1])  # huevos → huevo, leches → leche
    else:
        forms |= {word + "s", word + "es"}
    return sorted(forms)


def _whole_word(word: str, at_start: bool = False, forms: list[str] | None = None):
    """El nom té `word` (o el seu singular/plural, `_forms`, o les `forms` donades) com a
    paraula sencera, sense distingir majúscules ni accents. Amb `at_start`, ha de ser la
    primera paraula."""
    forms = "|".join(_word_regex(f) for f in (forms or _forms(word)))
    prefix = "^\\W*" if at_start else "\\m"
    return func.unaccent(Product.name).regexp_match(func.unaccent(f"{prefix}({forms})\\M"), "i")


def _whole_words(q: str):
    """Totes les paraules de `q` surten senceres al nom (o en singular/plural)."""
    return and_(*[_whole_word(w) for w in q.split()])


def _name_conditions(q: str) -> list:
    """Cada paraula de `q` ha de sortir al nom (sense distingir majúscules ni accents): com a
    tros de text, perquè la cerca va mentre s'escriu («lech» → «Leche»), o com a paraula
    sencera en singular o plural («huevos» → «Huevo»). L'expressió regular només per a les
    formes que no contenen la paraula (el singular de «huevos»): «leches» ja conté «leche»,
    i recórrer tots els noms amb una regex costa uns 150 ms més per paraula."""
    conditions = []
    for word in q.split():
        like = func.unaccent(Product.name).ilike(func.unaccent(f"%{_escape_like(word)}%"), escape="\\")
        shorter = [f for f in _forms(word) if word not in f]
        conditions.append(or_(like, _whole_word(word, forms=shorter)) if shorter else like)
    return conditions


def _word_regex(word: str) -> str:
    """Expressió regular de PostgreSQL per a `word` sencera; els signes van escapats
    (a PostgreSQL, «\\» davant d'un caràcter que no és lletra ni xifra el fa literal)."""
    return "".join(c if c.isalnum() else "\\" + c for c in word)


def _relevance(q: str):
    """Rellevància del nom per a la cerca `q` (expressió SQL, menys és millor):
    0 = comença per la primera paraula i totes hi surten senceres («Leche entera» per a
    «leche»); 1 = totes hi surten com a paraula sencera («Natillas de leche»); 2 = la resta,
    alguna només com a tros de paraula («Salsa lechera», «Leche semidesnatada» per a
    «leche desnatada»). «Sencera» inclou el singular i el plural: per a «huevos»,
    «Huevo L 12UD» és 0."""
    words = q.split()
    if not words:
        return literal(2)
    whole = _whole_words(q)
    return case((and_(_whole_word(words[0], at_start=True), whole), 0), (whole, 1), else_=2)


def _main_unit(session: Session, conditions: list, q: str) -> str | None:
    """La unitat principal dels productes que compleixen `conditions`.

    Es compta primer entre els més rellevants (`_relevance` 0, després ≤ 1) i només a
    igualtat entre tots: per a «leche» guanyen els kg si es compten tots (natillas, formatges,
    pa de llet…), però entre els que es diuen «Leche …» guanyen els litres."""
    relevance = _relevance(q)
    return session.scalar(
        select(Product.unit)
        .join(Product.chain)
        .where(and_(*conditions), Product.unit.is_not(None))
        .group_by(Product.unit)
        .order_by(
            func.count().filter(relevance == 0).desc(),
            func.count().filter(relevance <= 1).desc(),
            func.count().desc(),
            Product.unit,
        )
        .limit(1)
    )


def search_products(
    session: Session, q: str, chain: str | None, unit: str | None, limit: int, offset: int
) -> tuple[int, str | None, list[ProductSummary]]:
    """Cerca per nom (sense distingir majúscules ni accents). Cada paraula de `q`
    hi ha d'aparèixer. Ordena per preu unitari: el més barat primer.

    Els preus unitaris només es poden comparar dins d'una mateixa unitat (una llauna
    a 0,52 €/ud no és més barata que un oli a 3,45 €/l). Per això primer van els
    productes de la unitat principal (`unit` o, si no se'n demana cap, la de
    `_main_unit`) i després la resta. Dins de cada unitat, primer els més rellevants
    (`_relevance`: per a «leche», la llet abans que les natillas) i després per preu.
    Retorna també aquesta unitat."""
    latest = _latest_price()

    conditions = _name_conditions(q) + [_in_catalog()]
    if chain:
        conditions.append(Chain.slug == chain)
    if unit:
        conditions.append(Product.unit == unit)

    base = select(Product).join(Product.chain).where(and_(*conditions))
    total = session.scalar(select(func.count()).select_from(base.subquery()))

    main_unit = unit or _main_unit(session, conditions, q)
    # Product.id al final: amb el mateix preu i nom (p. ej. dues cadenes) l'ordre era a l'atzar.
    order = [_relevance(q), latest.unit_price.asc().nulls_last(), Product.name, Product.id]
    if main_unit:
        order.insert(0, case((Product.unit == main_unit, 0), else_=1))

    rows = session.execute(
        base.add_columns(latest, Store.code)
        .outerjoin(latest, true())
        .outerjoin(Store, Store.id == latest.store_id)
        .options(joinedload(Product.chain))
        .order_by(*order)
        .limit(limit)
        .offset(offset)
    ).all()

    return total, main_unit, [ProductSummary(**_summary(p, price, code)) for p, price, code in rows]


def search_by_vector(
    session: Session,
    embedding: list[float],
    top_k: int,
    chains: list[str] | None,
    unit: str | None,
    max_price: Decimal | None,
    max_unit_price: Decimal | None,
) -> list[VectorHit]:
    """Els `top_k` productes més semblants a `embedding` (distància cosinus de pgvector)
    que compleixen els filtres. Els preus són els més recents, no els de quan es va calcular
    l'embedding. Els productes sense embedding (pendents de la IA) no hi surten.

    Sense índex vectorial a propòsit: amb desenes de milers de productes la cerca exacta
    triga mil·lisegons, i un índex HNSW amb filtres de preu pot tornar menys de `top_k`."""
    latest = _latest_price()
    distance = Product.embedding.cosine_distance(embedding).label("distance")

    conditions = [Product.embedding.is_not(None), _in_catalog()]
    if chains:
        conditions.append(Chain.slug.in_(chains))
    if unit:
        conditions.append(Product.unit == unit)
    if max_price is not None:
        conditions.append(latest.total <= max_price)
    if max_unit_price is not None:
        conditions.append(latest.unit_price <= max_unit_price)

    rows = session.execute(
        select(Product, latest, Store.code, distance)
        .join(Product.chain)
        .outerjoin(latest, true())
        .outerjoin(Store, Store.id == latest.store_id)
        .where(and_(*conditions))
        .options(joinedload(Product.chain))
        .order_by(distance, Product.id)
        .limit(top_k)
    ).all()

    return [
        VectorHit(**_summary(p, price, code), similarity=round(1 - float(d), 4))
        for p, price, code, d in rows
    ]


def get_product(session: Session, product_id: int) -> ProductDetail | None:
    product = session.get(Product, product_id, options=[joinedload(Product.chain)])
    if product is None:
        return None
    row = session.execute(
        select(Price, Store.code)
        .join(Store, Store.id == Price.store_id)
        .where(Price.product_id == product_id)
        .order_by(Price.observed_on.desc())
        .limit(1)
    ).first()
    price, code = row if row else (None, None)
    return ProductDetail(
        **_summary(product, price, code),
        source_id=product.source_id,
        size=product.size,
        size_format=product.size_format,
        updated_at=product.updated_at,
    )


def price_history(
    session: Session, product_id: int, since: date | None, until: date | None
) -> list[PriceOut]:
    stmt = (
        select(Price, Store.code)
        .join(Store, Store.id == Price.store_id)
        .where(Price.product_id == product_id)
        .order_by(Price.observed_on)
    )
    if since:
        stmt = stmt.where(Price.observed_on >= since)
    if until:
        stmt = stmt.where(Price.observed_on <= until)
    return [_price_out(price, code) for price, code in session.execute(stmt).all()]


def list_chains(session: Session) -> list[ChainOut]:
    return [ChainOut.model_validate(c) for c in session.scalars(select(Chain).order_by(Chain.name))]


def cheapest_per_chain(
    session: Session,
    q: str,
    unit: str | None,
    chains: list[str] | None,
    amount: Decimal | None,
    quantity: int,
) -> tuple[str | None, list[tuple[ProductSummary, int, Decimal]]]:
    """Per a un article de la llista, el producte amb què surt més barat a cada cadena.

    Només compara productes de la unitat principal (`unit` o la de `_main_unit`), i a cada
    cadena primer els que tenen totes les paraules senceres: per a «leche desnatada», la
    «Leche desnatada paq. de 6» abans que la «Leche semidesnatada» (si no, no es tria cap
    tros de paraula encara que sigui més barat).
    - Amb `amount` (p. ej. 3 l): paquets = amount ÷ mida del paquet (`_pack_size`), arrodonit
      cap amunt. Es tria el de menor cost = paquets × preu del paquet.
    - Sense `amount`: paquets = `quantity` i es tria el paquet més barat.
    A igualtat de cost, el de menor preu unitari. Els productes sense preu no compten.
    Retorna la unitat i, per cadena, (producte, paquets, cost, mida del paquet en la unitat o
    None si no se sap): amb la mida l'app pot avisar si el paquet és molt més gran que el que
    es demana (1 l de llet i a la cadena només hi ha el pack de 6 l)."""
    latest = _latest_price()

    conditions = _name_conditions(q) + [_in_catalog()]
    if chains:
        conditions.append(Chain.slug.in_(chains))
    main_unit = unit or _main_unit(session, conditions, q)
    if main_unit is None:
        return None, []
    conditions.append(Product.unit == main_unit)
    conditions.append(latest.total > 0)

    size = _pack_size(latest, main_unit)
    if amount is not None:
        # amount ÷ mida pot donar 3,003 en lloc de 3 (mides com 333 g, o la mida calculada
        # amb un preu unitari arrodonit): s'arrodoneix a 2 decimals abans del ceil.
        conditions.append(size > 0)
        packs = func.ceil(func.round(literal(amount, Numeric) / size, 2))
    else:
        packs = literal(quantity)
    packs = cast(packs, Integer).label("packs")
    cost = (latest.total * packs).label("cost")
    partial = case((_whole_words(q), 0), else_=1)

    rows = session.execute(
        select(Product, latest, Store.code, packs, cost, func.round(size, 3).label("size"))
        .join(Product.chain)
        .join(latest, true())
        .join(Store, Store.id == latest.store_id)
        .where(and_(*conditions))
        .options(joinedload(Product.chain))
        .distinct(Product.chain_id)
        .order_by(Product.chain_id, partial, cost, latest.unit_price.asc().nulls_last(), Product.id)
    ).all()

    return main_unit, [
        (ProductSummary(**_summary(p, price, code)), n, c, mida if mida and mida > 0 else None)
        for p, price, code, n, c, mida in rows
    ]
