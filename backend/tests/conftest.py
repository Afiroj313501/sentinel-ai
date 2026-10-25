import io
import stat
import zipfile

import bcrypt
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.db.models import Base
from app.db.session import get_db
from app.main import app


@pytest.fixture(autouse=True)
def fast_bcrypt(monkeypatch):
    """Use bcrypt cost factor 4 (minimum) in every test.

    Default cost factor 12 takes ~1-2 s per hash; cost 4 takes ~1 ms.
    Production code is unchanged — this only affects the test process.
    """
    original_gensalt = bcrypt.gensalt

    def _fast_gensalt(rounds: int = 12, prefix: bytes = b"2b") -> bytes:  # noqa: ARG001
        return original_gensalt(rounds=4, prefix=prefix)

    # Patch both the top-level bcrypt module and the name bound inside auth.py
    monkeypatch.setattr(bcrypt, "gensalt", _fast_gensalt)
    import app.core.auth as _auth_module  # noqa: PLC0415
    monkeypatch.setattr(_auth_module.bcrypt, "gensalt", _fast_gensalt)


@pytest.fixture
def make_zip():
    """Return a function that builds ZIP bytes, optionally with symlink entries."""

    def _make(entries: dict[str, bytes | str], symlinks: dict[str, str] | None = None) -> bytes:
        buffer = io.BytesIO()
        with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED) as zf:
            for name, content in entries.items():
                zf.writestr(name, content)
            for name, target in (symlinks or {}).items():
                info = zipfile.ZipInfo(name)
                info.create_system = 3
                info.external_attr = (stat.S_IFLNK | 0o777) << 16
                zf.writestr(info, target)
        return buffer.getvalue()

    return _make


@pytest.fixture
def client():
    """TestClient backed by a throwaway in-memory database."""
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(engine)
    factory = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)

    def override_get_db():
        with factory() as session:
            yield session

    app.dependency_overrides[get_db] = override_get_db
    yield TestClient(app)
    app.dependency_overrides.clear()
    engine.dispose()
