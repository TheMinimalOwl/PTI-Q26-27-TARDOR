from collections.abc import Iterator

from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session, sessionmaker

from .config import settings
from .models import Base

engine = create_engine(settings.database_url, pool_pre_ping=True)
SessionLocal = sessionmaker(bind=engine, expire_on_commit=False)


def init_db() -> None:
    """Crea les extensions i les taules que faltin (idempotent)."""
    with engine.begin() as conn:
        # Diverses rèpliques arrenquen alhora: només una crea l'esquema, la resta s'espera.
        conn.execute(text("SELECT pg_advisory_xact_lock(424242)"))
        conn.execute(text("CREATE EXTENSION IF NOT EXISTS vector"))
        conn.execute(text("CREATE EXTENSION IF NOT EXISTS unaccent"))
        # unaccent() no és IMMUTABLE i una columna calculada ho exigeix: embolcall amb el
        # diccionari explícit (el truc habitual de PostgreSQL).
        conn.execute(text(
            "CREATE OR REPLACE FUNCTION f_unaccent(text) RETURNS text "
            "LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT "
            "AS $$ SELECT public.unaccent('public.unaccent'::regdictionary, $1) $$"
        ))
        Base.metadata.create_all(conn)
        # Columnes afegides després de crear la taula (create_all no toca les que ja hi són).
        conn.execute(text(
            "ALTER TABLE products ADD COLUMN IF NOT EXISTS image_url text NOT NULL DEFAULT ''"
        ))
        conn.execute(text(
            "ALTER TABLE products ADD COLUMN IF NOT EXISTS name_tsv tsvector "
            "GENERATED ALWAYS AS (to_tsvector('spanish', f_unaccent(name))) STORED"
        ))
        conn.execute(text(
            "CREATE INDEX IF NOT EXISTS ix_products_name_tsv ON products USING gin (name_tsv)"
        ))


def get_session() -> Iterator[Session]:
    with SessionLocal() as session:
        yield session
