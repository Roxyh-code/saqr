from fastapi import APIRouter

from app.api.v1.batches import router as batches_router
from app.api.v1.invoices import router as invoices_router

router = APIRouter()


@router.get("/health", tags=["health"])
async def health() -> dict[str, str]:
    return {"status": "ok", "service": "saqr-api"}


router.include_router(batches_router, prefix="/batches")
router.include_router(invoices_router, prefix="/invoices")
