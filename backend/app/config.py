from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    # PostgreSQL
    database_url: str = "postgresql+asyncpg://copilot:copilot_secret@localhost:5432/copilot_db"
    database_url_sync: str = "postgresql://copilot:copilot_secret@localhost:5432/copilot_db"

    # Qdrant
    qdrant_host: str = "localhost"
    qdrant_port: int = 6333
    qdrant_collection: str = "flowdesk_docs"

    # MinIO / S3
    minio_endpoint: str = "http://localhost:9000"
    minio_access_key: str = "minioadmin"
    minio_secret_key: str = "minioadmin"
    minio_bucket: str = "documents"

    # Redis
    redis_url: str = "redis://localhost:6379/0"

    # Anthropic
    anthropic_api_key: str = ""

    # Models
    embedding_model: str = "BAAI/bge-small-en-v1.5"
    llm_model: str = "claude-sonnet-4-5-20241022"
    doc_classification_model: str = "claude-haiku-4-5-20251001"

    # Optional: set to enable POST /documents/reclassify-all (X-Documents-Reclassify-Key header)
    documents_reclassify_api_key: str = ""

    # Embedding dimensions (BAAI/bge-small-en-v1.5)
    embedding_dimension: int = 384

    # Pipeline logging
    pipeline_runs_dir: str = "/app/pipeline_runs"

    # Phase 3: Ticket vector memory
    qdrant_ticket_collection: str = "flowdesk_tickets"

    # Phase 3: Bounded tool guardrails
    tool_confidence_threshold: float = 0.8
    enable_mutable_tools: bool = False

    # Proactive issue detection: recommend_only, auto_create, mixed (same as auto_create with policy gates)
    proactive_policy_mode: str = "recommend_only"
    proactive_auto_create_min_risk: float = 0.75
    proactive_auto_create_min_confidence: float = 0.65
    # Comma-separated event_type values; empty = allow all eligible types
    proactive_auto_create_event_types: str = "ticket_volume_anomaly,api_rate_limit_spike"
    # When a ticket is auto-created, run the full LangGraph ticket pipeline (LLM cost)
    proactive_run_ticket_graph_on_auto_create: bool = True
    # Ticket volume anomaly: synthetic signal when count in window exceeds baseline * this factor
    proactive_ticket_spike_factor: float = 2.0
    proactive_ticket_anomaly_lookback_hours: int = 24
    proactive_ticket_anomaly_window_hours: int = 1
    # Minimum tickets in the short window to emit anomaly (noise floor)
    proactive_ticket_anomaly_min_count: int = 3


settings = Settings()
