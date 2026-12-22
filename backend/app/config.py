from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BACKEND_DIR / "data"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=BACKEND_DIR / ".env", extra="ignore")

    tourapi_service_key: str = ""
    ip_hash_secret: str = ""
    database_url: str = ""  # Supabase 접속 주소. 비어 있으면 SQLite를 쓴다
    db_path: Path = BACKEND_DIR / "app.db"


settings = Settings()
