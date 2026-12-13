"""Comptes d'usuari: registre, login, token i llista desada, contra PostgreSQL i Redis reals.
Es salten si la BD no està en marxa."""
import uuid
from datetime import timedelta

import jwt
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select, text

from app.db import SessionLocal, engine

try:
    with engine.connect() as conn:
        conn.execute(text("SELECT 1"))
except Exception:
    pytest.skip("PostgreSQL no disponible", allow_module_level=True)

from app import auth  # noqa: E402
from app.cache import cache  # noqa: E402
from app.main import app  # noqa: E402
from app.models import User  # noqa: E402

PASSWORD = "una-contraseña-larga"


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


def nuevo_correo() -> str:
    return f"prueba-{uuid.uuid4().hex[:10]}@correo.es"


def registrar(client, email: str, password: str = PASSWORD):
    return client.post("/auth/register", json={"email": email, "password": password})


def cabecera(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def test_registro_devuelve_token_y_usuario(client):
    email = nuevo_correo()
    r = registrar(client, email)
    assert r.status_code == 201
    body = r.json()
    assert body["token_type"] == "bearer"
    assert body["user"]["email"] == email
    me = client.get("/auth/me", headers=cabecera(body["access_token"]))
    assert me.status_code == 200
    assert me.json()["email"] == email


def test_la_contrasena_se_guarda_con_bcrypt(client):
    email = nuevo_correo()
    registrar(client, email)
    with SessionLocal() as s:
        stored = s.scalar(select(User.password_hash).where(User.email == email))
    assert PASSWORD not in stored
    assert stored.startswith("$2b$12$")  # bcrypt, cost 12
    assert auth.check_password(PASSWORD, stored)


def test_correo_repetido_da_409_sin_distinguir_mayusculas(client):
    email = nuevo_correo()
    assert registrar(client, email).status_code == 201
    assert registrar(client, email.upper()).status_code == 409


@pytest.mark.parametrize("email,password", [
    ("no-es-un-correo", PASSWORD),
    ("bien@correo.es", "corta"),
    ("bien@correo.es", "ñ" * 37),  # 74 bytes: bcrypt només en fa servir 72
])
def test_registro_valida_datos(client, email, password):
    assert registrar(client, email, password).status_code == 422


def test_login_correcto_e_incorrecto(client):
    email = nuevo_correo()
    registrar(client, email)
    ok = client.post("/auth/login", json={"email": email.upper(), "password": PASSWORD})
    assert ok.status_code == 200
    assert client.get("/auth/me", headers=cabecera(ok.json()["access_token"])).status_code == 200

    mal = client.post("/auth/login", json={"email": email, "password": "otra-contraseña"})
    no_existe = client.post("/auth/login", json={"email": nuevo_correo(), "password": PASSWORD})
    # Mateix error en els dos casos: no es revela quins correus tenen compte.
    assert mal.status_code == no_existe.status_code == 401
    assert mal.json() == no_existe.json()


def test_bloqueo_tras_varios_fallos(client):
    if not cache.ping():
        pytest.skip("Redis no disponible")
    email = nuevo_correo()
    registrar(client, email)
    for _ in range(5):
        client.post("/auth/login", json={"email": email, "password": "otra-contraseña"})
    # Bloquejat, fins i tot amb la contrasenya bona.
    r = client.post("/auth/login", json={"email": email, "password": PASSWORD})
    assert r.status_code == 429
    auth.clear_failures(cache, email)
    assert client.post("/auth/login", json={"email": email, "password": PASSWORD}).status_code == 200


def test_rutas_protegidas_sin_token_o_con_token_malo(client):
    assert client.get("/auth/me").status_code == 401
    assert client.get("/me/list").status_code == 401
    assert client.get("/auth/me", headers=cabecera("esto.no.es-un-jwt")).status_code == 401
    # Signat amb una altra clau.
    falso = jwt.encode({"sub": "1", "exp": 9999999999}, "otra-clave", algorithm="HS256")
    assert client.get("/auth/me", headers=cabecera(falso)).status_code == 401
    # Sense signatura ("alg": "none").
    sin_firma = jwt.encode({"sub": "1", "exp": 9999999999}, None, algorithm="none")
    assert client.get("/auth/me", headers=cabecera(sin_firma)).status_code == 401


def test_token_caducado(client):
    email = nuevo_correo()
    registrar(client, email)
    with SessionLocal() as s:
        user = s.scalar(select(User).where(User.email == email))
        caducado = auth.create_token(s, user, expires_in=timedelta(seconds=-1))
    r = client.get("/auth/me", headers=cabecera(caducado))
    assert r.status_code == 401
    assert "caducado" in r.json()["detail"]


def test_lista_guardada_por_usuario(client):
    token_a = registrar(client, nuevo_correo()).json()["access_token"]
    token_b = registrar(client, nuevo_correo()).json()["access_token"]

    vacia = client.get("/me/list", headers=cabecera(token_a)).json()
    assert vacia == {"items": [], "updated_at": None}

    items = [{"id": "12", "nombre": "Leche entera", "precio": 0.95, "cadena": "mercadona", "cantidad": 2}]
    r = client.put("/me/list", json={"items": items}, headers=cabecera(token_a))
    assert r.status_code == 200
    assert r.json()["updated_at"] is not None

    assert client.get("/me/list", headers=cabecera(token_a)).json()["items"] == items
    # Cada usuari només veu la seva.
    assert client.get("/me/list", headers=cabecera(token_b)).json()["items"] == []
