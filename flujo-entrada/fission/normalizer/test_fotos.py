"""Prueba de la foto de producto (`image`).
`python test_fotos.py`

Mercadona (`thumbnail`), Consum (`media`) y bonÀrea (`image`, nombre de fichero) traen la
URL; Condis (cdn.condis.es) y Caprabo (/images/<id>.jpg) se construyen con el id. Todas se
pueden mostrar desde otra web (comprobado el 01/12/2026). En la linea de texto va al final
como `img=<url>`: el writer antiguo la ignora porque solo busca `src=` en el ultimo campo.
"""

import ast
from pathlib import Path

from normalizer import normalize_record, to_clean_json, to_clean_txt

MERC = {
    "id": "4241", "display_name": "Aceite de oliva 0,4º Hacendado",
    "price_instructions": {"unit_price": "17.25", "reference_price": "3.450", "reference_format": "L"},
    "share_url": "https://tienda.mercadona.es/product/4241",
    "thumbnail": "https://prod-mercadona.imgix.net/images/3b8c.jpg?fit=crop&h=300&w=300",
}
CONSUM = {
    "code": "1669", "productData": {"name": "Rabanito", "description": "Rabanito Bolsa 250 Gr",
                                    "url": "https://tienda.consum.es/es/p/rabanito-bolsa/1669",
                                    "imageURL": "https://cdn/img/300x300/1669.jpg"},
    "priceData": {"prices": [{"id": "PRICE", "value": {"centAmount": 0.99, "centUnitAmount": 3.96}}],
                  "unitPriceUnitType": "1 Kg"},
    "media": [{"url": "https://cdn/img/300x300/1669_002.jpg", "order": 2, "type": "P"},
              {"url": "https://cdn/img/300x300/1669_001.jpg", "order": 1, "type": "P"}],
}
BONAREA = {
    "identifier": "13*5179", "description": "Pechuga fileteada de pavo 5 und.", "priceToPay": 3.8,
    "unitPrice": "10,15 €/kg", "measurementUnit": "aprox. 374 g", "image": ["13_5179_1.png"],
    "urlFriendly": "https://www.bonarea-online.com/online/producto/x/13_5179", "category_path": ["Pavo"],
}


def check_cases() -> None:
    assert normalize_record(MERC)["image"] == MERC["thumbnail"]
    # Consum: la primera de `media` por orden, no `imageURL` (da 404 sin el sufijo _001)
    assert normalize_record(CONSUM)["image"] == "https://cdn/img/300x300/1669_001.jpg"
    assert normalize_record(BONAREA)["image"] == "https://images.bonarea.com/13_5179_1.png?width=300&height=300"
    # sin foto: vacio, y la linea no lleva img=
    sin = {**MERC, "thumbnail": None}
    assert normalize_record(sin)["image"] == ""
    assert " img=" not in to_clean_txt([sin])
    assert normalize_record({**BONAREA, "image": []})["image"] == ""
    condis = {"id": "116335", "description": "Tortillas", "price": {"current": 1.5}, "url": "/x/p/116335/es_ES"}
    assert normalize_record(condis)["image"] == "https://cdn.condis.es/fit-in/300x300/es/products/116335.jpg"
    caprabo = {"platform": "caprabo", "id": "13899893", "name": "Naranja", "price": 3.99, "url": "https://x"}
    assert normalize_record(caprabo)["image"] == "https://www.capraboacasa.com/images/13899893.jpg"
    print("OK: foto de las cinco cadenas; vacia si no hay")


def check_formatos() -> None:
    txt = to_clean_txt([MERC, CONSUM, BONAREA])
    assert f"src=fuente img={MERC['thumbnail']}" in txt, txt
    assert "img=https://images.bonarea.com/13_5179_1.png?width=300&height=300" in txt, txt
    items = to_clean_json([MERC, CONSUM, BONAREA])["items"]
    assert [i["image"] != "" for i in items] == [True, True, True], items
    print("OK: linea de texto (img=) y JSON (image)")


def check_dumps() -> None:
    base = Path(__file__).resolve().parents[2] / "scrappers"
    for chain in ("consum", "bonarea", "condis", "caprabo"):
        dumps = sorted((base / f"scrapper_{chain}" / "out").glob(f"{chain}_*.txt"))
        if not dumps:
            print(f"(sin volcado real de {chain})")
            continue
        items = [ast.literal_eval(l[5:]) for l in dumps[-1].read_text(encoding="utf-8").splitlines()
                 if l.startswith("raw: ")]
        con = sum(1 for p in items if normalize_record(p)["image"])
        assert con >= 0.9 * len(items), (chain, con, len(items))
        print(f"OK: volcado real {dumps[-1].name}: {con} de {len(items)} con foto")


if __name__ == "__main__":
    check_cases()
    check_formatos()
    check_dumps()
    print("TODO OK")
