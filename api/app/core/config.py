from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_env: str = "development"
    web_origin: str = "http://localhost:3000"
    database_url: str = "postgresql+psycopg://saqr:saqr_local_dev_only@localhost:5432/saqr"
    upload_dir: str = "./data/uploads"
    max_batch_invoices: int = 20
    # The PRD leaves the exact per-file byte limit to the team. Set it before enabling uploads.
    max_upload_bytes: int = 20 * 1024 * 1024
    max_upload_pages: int = 30
    llm_provider: str = "mock"
    llm_model: str = ""
    llm_api_key: str = ""
    ocr_engine: str = "tesseract"
    tesseract_langs: str = "eng+ara"
    tts_enabled: bool = False
    elevenlabs_api_key: str = ""
    ruleset_path: str = "app/rules/config.yaml"
    log_level: str = "INFO"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
