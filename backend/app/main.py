import uuid
from fastapi import FastAPI, HTTPException, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.core.config import settings
from app.api.v1.auth import router as auth_v1_router
from app.api.v1.customers import router as customers_v1_router
from app.api.v1.dashboard import router as dashboard_v1_router
from app.api.v1.installments import router as installments_v1_router
from app.api.v1.ledger import router as ledger_v1_router
from app.api.v1.reminders import router as reminders_v1_router
from app.api.v1.shop import router as shop_v1_router
from app.api.v1.voice import router as voice_v1_router

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="FastAPI Backend for Sbortix WhatsApp Agent & Voice Udhaar Ledger",
)

# Enable CORS for React Native Expo / Web clients
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# PRD Section 12 Error Format Handler for HTTPException
@app.exception_handler(HTTPException)
async def custom_http_exception_handler(request: Request, exc: HTTPException):
    if isinstance(exc.detail, dict) and "code" in exc.detail:
        return JSONResponse(status_code=exc.status_code, content={"error": exc.detail})

    trace_id = uuid.uuid4().hex[:12]
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "error": {
                "code": "HTTP_ERROR",
                "message": str(exc.detail),
                "retryable": exc.status_code in (408, 429, 500, 502, 503, 504),
                "field": None,
                "trace_id": trace_id,
            }
        },
    )


# PRD Section 12 Error Format Handler for Validation Errors
@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    trace_id = uuid.uuid4().hex[:12]
    errors = exc.errors()
    first_error = errors[0] if errors else {}
    loc = first_error.get("loc", [])
    field_name = str(loc[-1]) if loc else None
    msg = first_error.get("msg", "Validation error")
    if "Value error, " in msg:
        msg = msg.replace("Value error, ", "")

    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        content={
            "error": {
                "code": "VALIDATION_ERROR",
                "message": msg,
                "retryable": False,
                "field": field_name,
                "trace_id": trace_id,
            }
        },
    )


# Mount all v1 routers at /api/v1 (PRD Section 12)
for r in (
    auth_v1_router,
    shop_v1_router,
    customers_v1_router,
    ledger_v1_router,
    installments_v1_router,
    dashboard_v1_router,
    reminders_v1_router,
    voice_v1_router,
):
    app.include_router(r, prefix="/api/v1")

# Convenience mount for direct /auth
app.include_router(auth_v1_router)


@app.get("/")
def root():
    return {
        "status": "online",
        "app": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "api_v1": "/api/v1",
        "docs": "/docs",
        "dev_mode": settings.DEV_MODE,
    }


@app.get("/health")
def health():
    return {"status": "healthy"}


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=True)
