# Re-export v1 router for backward compatibility
from app.api.v1.auth import router

__all__ = ["router"]
