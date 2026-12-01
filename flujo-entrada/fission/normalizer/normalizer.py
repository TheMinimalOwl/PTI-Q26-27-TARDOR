"""Normalizacion de productos crudos -> linea limpia con precio unitario canonico.

Contrato de la linea (ver docs/03-contratos-datos.md):

    pid | nombre | totalEUR total | unitEUR/unit | size+size_fmt | cat | url | ref=...EUR/... src=fuente|calculado

El precio unitario se lleva siempre a una **unidad base canonica** para que sea
comparable entre cadenas: kg, l, ud, m o lavado. Si la fuente ya trae
`reference_price`, se respeta (convertido a la base); si no, se calcula desde
`unit_price` y el tamano. Si la unidad es ambigua no se inventa nada: la linea
queda marcada como incompleta con el motivo.

Contrato Pydantic (ver docs/03-contratos-datos.md): `RawProduct` describe la entrada
tolerante, `NormalizedProduct` valida cada linea normalizada y `CleanBatch` es la
variante estructurada (JSON) del mensaje `clean`. Los modelos son un envoltorio
sobre `normalize_record()`: no rehacen la logica, solo la validan.

Los modelos viven en este mismo fichero a proposito: la funcion de Fission se
empaqueta como una unica fuente inline (`fission.yaml`), y el consumer reutiliza
el modulo (`from normalizer import to_clean_txt`).
"""

import re
from datetime import datetime, timezone
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from typing import Annotated, Any, Literal

from pydantic import (
    BaseModel,
    BeforeValidator,
    ConfigDict,
    Field,
    ValidationError,
    field_validator,
    model_validator,
)

# Formatos de medida -> (unidad base canonica, unidades base por 1 unidad del formato).
# Cubre los formatos reales observados en Mercadona (ver docs/03-contratos-datos.md):
# kg/g/100 g, l/ml/cl/100 ml, ud/dc/dz, m y lv (lavado).
UNITS: dict[str, tuple[str, Decimal]] = {
    # masa (base: kg)
    "kg": ("kg", Decimal("1")),
    "g": ("kg", Decimal("0.001")),
    "100 g": ("kg", Decimal("0.1")),
    # volumen (base: l)
    "l": ("l", Decimal("1")),
    "ml": ("l", Decimal("0.001")),
    "cl": ("l", Decimal("0.01")),
    "100 ml": ("l", Decimal("0.1")),
    # recuento (base: ud)
    "ud": ("ud", Decimal("1")),
    "u": ("ud", Decimal("1")),
    "dc": ("ud", Decimal("12")),  # docena
    "dz": ("ud", Decimal("12")),  # docena
    # otras magnitudes, comparables dentro de su clase
    "m": ("m", Decimal("1")),  # longitud (film, papel de aluminio)
    "lv": ("lavado", Decimal("1")),  # unidad funcional (detergente)
}

# Alias de otras cadenas -> clave de UNITS.
ALIASES: dict[str, str] = {
    "litro": "l", "litros": "l",
    "gramo": "g", "gramos": "g",
    "kilo": "kg", "kilos": "kg", "kilogramo": "kg", "kilogramos": "kg",
    "unidad": "ud", "unidades": "ud", "uds": "ud", "pieza": "ud", "piezas": "ud",
    "metro": "m", "metros": "m",
    "docena": "dc", "docenas": "dc",
    "lavado": "lv", "lavados": "lv",
    "100ml": "100 ml", "100g": "100 g",
    "100 gramos": "100 g", "100 gramo": "100 g",
    "100 mililitros": "100 ml", "100 mililitro": "100 ml",
    # Consum: Gr, 100 Gr y Do (dosis: pastillas de lavavajillas, bolsitas de infusion)
    "gr": "g", "100 gr": "100 g",
    "do": "ud", "dosis": "ud",
    # Caprabo: "1 KILO A 2,00 €", "brik 1 litro", "12 uds."
    "grs": "g", "cc": "ml", "mililitros": "ml", "mililitro": "ml", "centilitros": "cl",
    "ud.": "ud", "uds.": "ud", "unid.": "ud", "unid": "ud", "unidad.": "ud",
    # Condis: "5,28€/Kilo", "0,23€/100 ml", "3,69€/Docena", "1,99€/Bandeja"
    "bandeja": "ud",
}


def _dec(v) -> Decimal | None:
    """Convierte a Decimal de forma defensiva (admite coma decimal). None si no se puede."""
    if v is None or isinstance(v, bool):
        return None
    if isinstance(v, Decimal):
        return v if v.is_finite() else None
    if isinstance(v, int):
        return Decimal(v)
    if isinstance(v, float):
        v = repr(v)
    s = str(v).strip().replace(" ", "").replace(",", ".")
    if not s:
        return None
    try:
        d = Decimal(s)
    except InvalidOperation:
        return None
    return d if d.is_finite() else None


def _unit(fmt) -> tuple[str, Decimal] | None:
    """Normaliza un `size_format`/`reference_format` a su unidad base y factor."""
    key = " ".join(str(fmt or "").split()).lower()
    key = ALIASES.get(key, key)
    return UNITS.get(key)


def _q(v: Decimal) -> Decimal:
    return v.quantize(Decimal("0.0001"), rounding=ROUND_HALF_UP)


def _fmt(v: Decimal | None) -> str:
    """Formatea un importe: sin ceros de relleno, minimo 2 decimales."""
    if v is None:
        return "-"
    s = f"{_q(v):f}"
    if "." in s:
        s = s.rstrip("0").rstrip(".")
    ent, _, dec = s.partition(".")
    if len(dec) < 2:
        dec = (dec + "00")[:2]
    return f"{ent}.{dec}"


# ---------------------------------------------------------------------------
# Contrato Pydantic (ver docs/03-contratos-datos.md)
# ---------------------------------------------------------------------------

# Reutiliza _dec(): admite coma decimal y rechaza NaN/Inf/cadena vacia.
Dec = Annotated[Decimal, BeforeValidator(_dec)]
# La fuente manda `id` como numero: se coacciona a str (mismo criterio que str(...)).
Id = Annotated[str, BeforeValidator(lambda v: v if isinstance(v, str) else str(v))]

# Unidades base y origenes; deben seguir a UNITS y a unit_price().
UnitBase = Literal["kg", "l", "ud", "m", "lavado"]
UnitSrc = Literal["fuente", "calculado", "-"]


class Category(BaseModel):
    model_config = ConfigDict(extra="ignore")

    name: str = ""


class PriceInstructions(BaseModel):
    """Solo los campos que usa unit_price(); el resto (bulk_price, pack_size,
    approx_size, total_units...) se ignora a proposito."""

    model_config = ConfigDict(extra="ignore")

    unit_price: Dec | None = None        # precio del envase (total)
    reference_price: Dec | None = None   # base de la fuente, si la trae
    reference_format: str = ""
    unit_size: Dec | None = None
    size_format: str = ""
    drained_weight: Dec | None = None    # peso escurrido (pesables)


class RawProduct(BaseModel):
    """Producto crudo de la cadena. Tolerante: ignora campos desconocidos, para
    que un cambio en la fuente no rompa la ingesta."""

    model_config = ConfigDict(extra="ignore")

    id: Id
    display_name: str = ""
    price_instructions: PriceInstructions = Field(default_factory=PriceInstructions)
    share_url: str = ""
    categories: list[Category] = Field(default_factory=list)
    # Foto: `thumbnail` en Mercadona; los adaptadores de las demas cadenas la ponen aqui.
    thumbnail: str | None = None


class NormalizedProduct(BaseModel):
    """Salida de normalize_record(): mismos campos, con tipos y validacion."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    id: Id
    name: str
    total: Dec | None = None
    unit_price: Dec | None = None
    unit: UnitBase | None = None
    unit_src: UnitSrc
    unit_reason: str = ""            # "", sin_precio, sin_tamano, formato_no_comparable:<fmt>
    ref: Any = None                  # crudo de la fuente ("-", numero o texto) -> trazabilidad
    ref_format: str = ""
    size: Any = None                 # crudo de la fuente
    size_format: str = ""
    category: str = ""
    url: str = ""
    image: str = ""                  # URL de la foto en la web de la cadena ("" si no hay)

    @field_validator("name", mode="before")
    @classmethod
    def _collapse(cls, v: Any) -> str:
        return " ".join(str(v or "").split())

    @model_validator(mode="after")
    def _coherente(self) -> "NormalizedProduct":
        """La linea incompleta y el precio unitario no pueden coexistir mal."""
        if self.unit_price is None:
            if not self.unit_reason:
                raise ValueError("sin unit_price hace falta unit_reason")
            if self.unit is not None or self.unit_src != "-":
                raise ValueError("linea incompleta no puede traer unidad ni origen")
        else:
            if self.unit is None or self.unit_src == "-":
                raise ValueError("con unit_price la unidad y el origen son obligatorios")
            if self.unit_reason:
                raise ValueError("unit_reason debe estar vacio cuando hay unit_price")
        return self


class CleanBatch(BaseModel):
    """Variante estructurada del mensaje `clean` (un lote)."""

    source: Literal["normalizer"] = "normalizer"
    wh: str = "default"
    ts: str                          # ISO-8601 UTC, igual que el envelope
    batch: int                       # nº de productos crudos del lote
    items: list[NormalizedProduct]


# ---------------------------------------------------------------------------
# Adaptadores de cadena -> forma comun
# ---------------------------------------------------------------------------
#
# El normalizador trabaja sobre la forma de Mercadona (`id`, `display_name`,
# `price_instructions`, `share_url`, `categories`). Cada cadena nueva solo necesita una
# funcion que traduzca su crudo a esa forma; el resto (precio unitario canonico, linea
# limpia, contrato Pydantic) es comun. La cadena se detecta por la forma del objeto, asi
# que el scraper sigue publicando el crudo tal cual.

# "Lentejas Bote 425 Gr", "Yogur Pack de 4 4 x 120 Gr", "Cerveza 12 x 0,25 L"
_CONSUM_SIZE = re.compile(r"(?:(\d+)\s*x\s*)?(\d+(?:[.,]\d+)?)\s*(Gr|Kg|ml|cl|L|U|Lv|Dc|M|Do)\s*$", re.I)


def _consum_price(price_data: dict) -> dict:
    """Precio vigente: el de oferta si lo hay (es lo que paga el cliente), si no el normal."""
    prices = {x.get("id"): (x.get("value") or {}) for x in price_data.get("prices") or []}
    return prices.get("OFFER_PRICE") or prices.get("PRICE") or {}


def _consum_image(p: dict) -> str:
    """Primera foto de `media` (300x300). `productData.imageURL` no sirve: sin el sufijo
    `_001` da 404 en algunos productos (comprobado el 01/12/2026)."""
    media = [m for m in p.get("media") or [] if isinstance(m, dict) and m.get("url")]
    media.sort(key=lambda m: (m.get("type") != "P", m.get("order") or 0))
    return media[0]["url"] if media else ""


def from_consum(p: dict) -> dict:
    """Producto crudo de la API de Consum -> forma comun.

    - `id`: `code`, el id publico (el de la URL); `id` de Consum es interno.
    - precio: `centAmount` (en euros, pese al nombre) y `centUnitAmount` por
      `unitPriceUnitType` ("1 Kg", "1 L", "100 ml", "1 U"...), que se trata como el
      `reference_price`/`reference_format` de Mercadona: la fuente manda.
    - tamano: no viene estructurado; se saca del final de `description`
      ("... 425 Gr", "... 4 x 120 Gr"). Solo se usa si faltara el precio de la fuente.
    """
    pd = p.get("productData") or {}
    price_data = p.get("priceData") or {}
    value = _consum_price(price_data)
    ref_fmt = re.sub(r"^1\s+", "", str(price_data.get("unitPriceUnitType") or "").strip())

    size, size_fmt = None, ""
    m = _CONSUM_SIZE.search(str(pd.get("description") or ""))
    if m:
        n, amount, size_fmt = m.groups()
        size = _dec(amount)
        if size is not None and n:
            size = size * int(n)

    pi = {
        "unit_price": value.get("centAmount"),
        "reference_price": value.get("centUnitAmount"),
        "reference_format": ref_fmt,
    }
    if size is not None:  # sin tamano, la linea muestra "-" como en Mercadona
        pi.update(unit_size=size, size_format=size_fmt)
    return {
        "id": str(p.get("code") or p.get("id", "-")),
        "display_name": pd.get("name", ""),
        "price_instructions": pi,
        "share_url": pd.get("url", ""),
        "categories": [{"name": c.get("name", "")} for c in p.get("categories") or [] if isinstance(c, dict)],
        "thumbnail": _consum_image(p),
    }


# Tamano dentro del nombre: "brik 1 litro", "pack 4x125 g", "malla 2 kg", "12 uds.",
# "rollo 30 m", "40 lavados". Se usa la ULTIMA coincidencia del nombre.
_GE_SIZE = re.compile(
    r"(?:(\d+)\s*[x×]\s*)?(\d+(?:[.,]\d+)?)\s*"
    r"(kilos?|kg|gramos?|grs?|g|litros?|l|mililitros?|ml|centilitros?|cl|cc|"
    r"unidades|unid\.?|uds?\.?|u|metros?|m|lavados?|dosis|docenas?)(?![a-záéíóúñ])",
    re.I,
)
_GE_HALF_DOZEN = re.compile(r"(\d+)\s*/\s*(\d+)\s*docena", re.I)   # "1/2 docena"
# Sin cantidad: "Coco, unidad", "Cebolleta, manojo", "Lechuga, 1 pieza" -> 1 ud.
_GE_ONE_UNIT = re.compile(r"(?:^|[\s,])(?:1\s+)?(unidad|pieza|manojo)(?![a-záéíóúñ])", re.I)
# "1 KILO A 2,00 €", "1 LITRO A 0,95 €", "100 GRAMOS A 1,20 €"
_GE_UNIT_PRICE = re.compile(r"^\s*([0-9]+(?:[.,][0-9]+)?)?\s*([A-Za-zÁÉÍÓÚáéíóúÑñ.]+(?:\s[A-Za-z.]+)?)\s+A\s+([0-9.,]+)\s*€")


def _ge_size(name: str) -> tuple[Decimal | None, str]:
    half = _GE_HALF_DOZEN.search(name)
    if half and int(half.group(2)):
        return Decimal(int(half.group(1)) * 12) / int(half.group(2)), "ud"
    matches = list(_GE_SIZE.finditer(name))
    if not matches:
        return (Decimal(1), "ud") if _GE_ONE_UNIT.search(name) else (None, "")
    n, amount, unit = matches[-1].groups()
    size = _dec(amount)
    if size is not None and n:
        size = size * int(n)
    return size, unit


def _caprabo_image(pid) -> str:
    return f"https://www.capraboacasa.com/images/{pid}.jpg" if pid else ""


def from_caprabo(p: dict) -> dict:
    """Producto crudo de Caprabo (HTML de capraboacasa.com) -> forma comun.

    - precio: `price` (vigente, el de la analitica de la web); si faltara, `price_now`.
    - precio por unidad de la fuente: `unit_price_text` ("1 KILO A 2,00 €") cuando la web lo
      da; se trata como el reference_price/reference_format de Mercadona.
    - tamano: del nombre ("brik 1 litro", "pack 4x125 g", "1/2 docena"). Con el, si la web
      no da precio por unidad, se calcula (`src=calculado`). En los productos al peso
      ("al peso, compra minima 500 g") el precio es el de esa cantidad.
    """
    total = p.get("price")
    if total in (None, "") and p.get("price_now"):
        total = p["price_now"]
    pi = {"unit_price": total}

    m = _GE_UNIT_PRICE.match(str(p.get("unit_price_text") or ""))
    if m:
        qty, word, value = m.groups()
        pi["reference_price"] = value.replace(".", "").replace(",", ".")  # "1.234,50" -> "1234.50"
        pi["reference_format"] = word if not qty or _dec(qty) == 1 else f"{qty} {word}"

    size, size_fmt = _ge_size(str(p.get("name") or ""))
    if size is not None:
        pi.update(unit_size=size, size_format=size_fmt)

    cat = p.get("category") or ""
    return {
        "id": str(p.get("id", "-")),
        "display_name": p.get("name", ""),
        "price_instructions": pi,
        "share_url": p.get("url", ""),
        "categories": [{"name": cat}] if cat else [],
        # La web la sirve desde aqui con el id (el HTML trae tambien `_x`, mas grande, pero
        # esa da 403 fuera de su web). Comprobado el 01/12/2026.
        "thumbnail": _caprabo_image(p.get("id")),
    }


# "5,28€/Kilo", "0,23€/100 ml", "12,10€/Kilo PNE" (peso neto escurrido)
_CONDIS_ZERO = re.compile(r"\s+0\s*(?:kg|g|l|ml|cl|u)\s*$", re.I)
_CONDIS_PUM = re.compile(r"^\s*([0-9.,]+)\s*€\s*/\s*(.+?)\s*(?:PNE)?\s*$", re.I)


def _condis_image(pid) -> str:
    return f"https://cdn.condis.es/fit-in/300x300/es/products/{pid}.jpg" if pid else ""


def from_condis(p: dict) -> dict:
    """Producto crudo de Condis (API del buscador Empathy.co) -> forma comun.

    - precio: `price.current` (ya es el de oferta si la hay; `regular` es el de siempre).
    - precio por unidad de la fuente: `pum` ("5,28€/Kilo", "0,23€/100 ml"), en el 99 % de
      los productos; se trata como el reference_price/reference_format de Mercadona.
    - tamano: del final de `description` ("... 320 G", "... 6 UNIDADES"), como en Caprabo.
      Solo se usa si falta `pum`.
    """
    price = p.get("price") or {}
    pi = {"unit_price": price.get("current", price.get("regular"))}
    m = _CONDIS_PUM.match(str(p.get("pum") or ""))
    if m:
        pi["reference_price"] = m.group(1).replace(".", "").replace(",", ".")
        pi["reference_format"] = m.group(2)

    # Algunos nombres van truncados y acaban en un "0 KG" de relleno ("TAHIN INTEG RAL
    # 225GRS VER 0 KG"): se quita para que cuente el tamano de verdad, si lo hay.
    size, size_fmt = _ge_size(_CONDIS_ZERO.sub("", str(p.get("description") or "")))
    if size:
        pi.update(unit_size=size, size_format=size_fmt.lower())

    cats = p.get("category") or []
    cat = p.get("family") or (cats[-1] if cats else "")
    url = str(p.get("url") or "")
    return {
        "id": str(p.get("id", "-")),
        "display_name": p.get("description", ""),
        "price_instructions": pi,
        "share_url": f"https://compraonline.condis.es{url}" if url.startswith("/") else url,
        "categories": [{"name": cat}] if cat else [],
        # `images` ("/images/catalog/large/...") da 404; la web la saca de este CDN con el id
        # y el tamano que se pida (comprobado el 01/12/2026).
        "thumbnail": _condis_image(p.get("id")),
    }


# bonÀrea: "10,15 €/kg", "33,07 €/l.", "0,23 €/u.", "0,10 €/d." (dosis), "0,08 €/m". Desde
# que se descarga en castellano (/es/) las unidades pueden venir como "und." o "ud.".
# La etiqueta a veces va mal pero el valor es por unidad base: "300,00 €/ml." de un
# ambientador de 7 ml a 2,10 € son 300 €/l; "57,65 €/g." son €/kg; "11,77 €/cl." son €/l.
_BA_UNIT_PRICE = re.compile(r"^\s*([0-9.,]+)\s*€\s*/\s*([a-z]+)\.*\s*$", re.I)
_BA_REF_FMT = {"kg": "kg", "k": "kg", "g": "kg", "l": "l", "ml": "l", "cl": "l",
               "u": "ud", "ud": "ud", "uds": "ud", "und": "ud", "d": "ud", "m": "m"}
# Tamano: "aprox. 374 g", "70 cl.", "pack 6 u.", "12 und.", "100ml.", "16 d.", "1/2 m."
_BA_SIZE = re.compile(r"(?:(\d+)\s*/\s*(\d+)|(\d+(?:[.,]\d+)?))\s*(kg|g|l|ml|cl|und|uds|ud|u|d|m)\b\.?", re.I)
_BA_SIZE_FMT = {"kg": "kg", "g": "g", "l": "l", "ml": "ml", "cl": "cl", "und": "ud", "uds": "ud", "ud": "ud",
                "u": "ud", "d": "ud", "m": "m"}


def from_bonarea(p: dict) -> dict:
    """Producto crudo de bonÀrea (JSON interno `ShoppingBody` de la web) -> forma comun.

    - precio: `priceToPay` (el del envase; en los productos al peso, el de la pieza aprox.).
    - precio por unidad de la fuente: `unitPrice` ("10,15 €/kg"), en el 87 % de los
      productos. La etiqueta se corrige a la unidad base (ver `_BA_REF_FMT`); "0,00 €/..." no
      cuenta.
    - tamano: `measurementUnit` ("aprox. 374 g", "70 cl.", "pack 6 u.") o, si no lo hay, el
      del nombre ("... 500ml"). Con el se calcula el precio por unidad cuando la web no lo
      da (`src=calculado`).
    """
    pi = {"unit_price": p.get("priceToPay")}
    m = _BA_UNIT_PRICE.match(str(p.get("unitPrice") or ""))
    if m and m.group(2).lower() in _BA_REF_FMT:
        value = m.group(1).replace(".", "").replace(",", ".")
        if _dec(value):
            pi["reference_price"] = value
            pi["reference_format"] = _BA_REF_FMT[m.group(2).lower()]

    m = _BA_SIZE.search(str(p.get("measurementUnit") or ""))
    if m:
        num, den, amount, unit = m.groups()
        size = (Decimal(num) / Decimal(den)) if num and int(den) else _dec(amount)
        if size:
            pi.update(unit_size=size, size_format=_BA_SIZE_FMT[unit.lower()])
    if "unit_size" not in pi:
        # Sin `measurementUnit` util: el tamano del nombre ("Norit no mes planxa 500ml").
        size, size_fmt = _ge_size(str(p.get("description") or ""))
        if size:
            pi.update(unit_size=size, size_format=size_fmt.lower())

    path = p.get("category_path") or []
    return {
        "id": str(p.get("identifier", "-")),
        "display_name": " ".join(str(p.get("description") or "").split()),
        "price_instructions": pi,
        "share_url": p.get("urlFriendly", ""),
        "categories": [{"name": path[-1]}] if path else [],
        # `image` trae nombres de fichero ("13_5179_1.png"); la web los sirve desde aqui.
        "thumbnail": (f"https://images.bonarea.com/{images[0]}?width=300&height=300"
                      if (images := [i for i in p.get("image") or [] if isinstance(i, str) and i]) else ""),
    }


def to_common(p):
    """Traduce el crudo de cualquier cadena a la forma comun (Mercadona pasa tal cual)."""
    if isinstance(p, dict) and "priceData" in p and "productData" in p:
        return from_consum(p)
    if isinstance(p, dict) and p.get("platform") == "caprabo":
        return from_caprabo(p)
    if isinstance(p, dict) and "priceToPay" in p and "identifier" in p:
        return from_bonarea(p)
    if isinstance(p, dict) and "description" in p and isinstance(p.get("price"), dict) and "current" in p["price"]:
        return from_condis(p)
    return p


# ---------------------------------------------------------------------------
# Calculo y normalizacion
# ---------------------------------------------------------------------------


def unit_price(p: dict) -> tuple[Decimal | None, str | None, str, str]:
    """Precio unitario canonico de un producto crudo.

    Devuelve `(valor, unidad, origen, motivo)`:
    - `origen` = `"fuente"` (reference_price convertido), `"calculado"` (desde
      unit_price/tamano) o `"-"` (incompleto).
    - `motivo` describe por que falta el valor cuando `valor is None`.
    """
    p = to_common(p)
    pi = p.get("price_instructions") or {}

    ref = _dec(pi.get("reference_price"))
    if ref is not None and ref > 0:
        u = _unit(pi.get("reference_format"))
        if u:
            base, factor = u
            return _q(ref / factor), base, "fuente", ""

    total = _dec(pi.get("unit_price"))
    if total is None or total <= 0:
        return None, None, "-", "sin_precio"
    u = _unit(pi.get("size_format"))
    if not u:
        return None, None, "-", f"formato_no_comparable:{pi.get('size_format') or '?'}"
    base, factor = u

    # Para productos pesables (aceitunas, conservas...) la referencia de la
    # fuente usa el peso ESCURRIDO, no unit_size. Reproducirlo para que el
    # respaldo coincida con lo que daria la fuente.
    drained = _dec(pi.get("drained_weight"))
    if base == "kg" and drained is not None and drained > 0:
        amount = drained
    else:
        size = _dec(pi.get("unit_size"))
        if size is None or size <= 0:
            return None, None, "-", "sin_tamano"
        amount = size * factor

    return _q(total / amount), base, "calculado", ""


def normalize_record(p: dict) -> dict:
    """Campos normalizados de un producto (base de la linea y del JSON)."""
    p = to_common(p)
    pi = p.get("price_instructions") or {}
    cats = p.get("categories") or []
    up, base, src, motivo = unit_price(p)
    return {
        "id": str(p.get("id", "-")),
        "name": " ".join(str(p.get("display_name", "")).split()),
        "total": _dec(pi.get("unit_price")),
        "unit_price": up,
        "unit": base,
        "unit_src": src,
        "unit_reason": motivo,
        "ref": pi.get("reference_price", "-"),
        "ref_format": pi.get("reference_format", ""),
        "size": pi.get("unit_size", "-"),
        "size_format": pi.get("size_format", ""),
        "category": cats[0].get("name", "") if cats else "",
        "url": p.get("share_url", ""),
        "image": str(p.get("thumbnail") or ""),
    }


def normalize_model(p: dict) -> NormalizedProduct:
    """`normalize_record()` validado con Pydantic (lanza `ValidationError` si no cuadra)."""
    return NormalizedProduct.model_validate(normalize_record(p))


def to_clean_json(
    items: list[dict],
    *,
    wh: str = "default",
    ts: str | None = None,
    source: str = "normalizer",
) -> dict:
    """Variante estructurada de `clean`: un `CleanBatch` serializable a JSON.

    Es estricta: valida tambien la entrada (`RawProduct`) y, si un item no cuadra,
    lanza `ValidationError` en vez de degradarlo. La linea de texto sigue siendo
    la via tolerante, con `ERROR id=...` por item.
    """
    productos = []
    for p in items:
        if not isinstance(p, dict) or "_errors" in p:
            continue
        p = to_common(p)
        RawProduct.model_validate(p)  # entrada: el camino estructurado no tolera crudos rotos
        productos.append(normalize_model(p))
    batch = CleanBatch(
        source=source,
        wh=wh,
        ts=ts or datetime.now(timezone.utc).isoformat(timespec="seconds"),
        batch=len(items),
        items=productos,
    )
    return batch.model_dump(mode="json")


def _validacion_msg(e: ValidationError) -> str:
    """Resumen de un `ValidationError` en **una sola linea** (el formato es 1 linea/item)."""
    partes = []
    for err in e.errors():
        loc = ".".join(str(x) for x in err.get("loc", ())) or "modelo"
        msg = " ".join(str(err.get("msg", "")).split())
        partes.append(f"{loc}: {msg}")
    return " | ".join(partes)


def format_record(r: dict) -> str:
    if r["unit_price"] is None:
        up = f"- ({r['unit_reason']})"
    else:
        up = f"{_fmt(r['unit_price'])}EUR/{r['unit']}"
    return (
        f"{r['id']} | {r['name']} | {_fmt(r['total'])}EUR total | {up} | "
        f"{r['size']}{r['size_format']} | {r['category']} | {r['url']} | "
        f"ref={r['ref']}EUR/{r['ref_format']} src={r['unit_src']}"
        # La foto va al final del ultimo campo: los lectores que no la conocen la ignoran.
        + (f" img={r['image']}" if r.get("image") and " " not in r["image"] else "")
    )


def to_clean_txt(items: list[dict]) -> str:
    rows = []
    fuentes = calculados = incompletos = 0
    for p in items:
        if "_errors" in p:
            continue
        p = to_common(p)
        try:
            r = normalize_record(p)
            NormalizedProduct.model_validate(r)  # contrato Pydantic: deja rastro si no cuadra
            if r["unit_price"] is None:
                incompletos += 1
            elif r["unit_src"] == "fuente":
                fuentes += 1
            else:
                calculados += 1
            rows.append(format_record(r))
        except ValidationError as e:
            pid = p.get("id", "?") if isinstance(p, dict) else "?"
            rows.append(f"ERROR id={pid}: validacion: {_validacion_msg(e)}")
        except Exception as e:
            rows.append(f"ERROR id={p.get('id', '?')}: {e}")
    head = [
        f"Items: {len(items)}",
        f"Unitarios: {fuentes + calculados} (fuente {fuentes}, calculado {calculados}) | Incompletos: {incompletos}",
        "---",
    ]
    return "\n".join(head + rows) + "\n"


def _unwrap(data) -> list[dict]:
    items = data if isinstance(data, list) else data.get("items", [data])
    out = []
    for it in items:
        out.append(it.get("product", it) if isinstance(it, dict) else it)
    return out


def main():
    from flask import request, Response
    import json

    raw = request.get_data(cache=False)
    try:
        data = json.loads(raw or b"null")
    except Exception:
        return Response("Body debe ser JSON: dict producto, envelope {product:...} o {\"items\": [...]}", status=400, mimetype="text/plain")

    items = _unwrap(data)

    # Variante estructurada (opt-in): POST /normalize?format=json -> CleanBatch.
    if str(request.args.get("format", "")).lower() == "json":
        wh = (data.get("wh") if isinstance(data, dict) else None) or "default"
        ts = data.get("ts") if isinstance(data, dict) else None
        try:
            out = to_clean_json(items, wh=wh, ts=ts)
        except ValidationError as e:
            return Response(f"ERROR de validacion: {_validacion_msg(e)}", status=422, mimetype="text/plain")
        return Response(json.dumps(out, ensure_ascii=False), mimetype="application/json")

    return Response(to_clean_txt(items), mimetype="text/plain")
