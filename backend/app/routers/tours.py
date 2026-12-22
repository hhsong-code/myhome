from typing import Literal

from fastapi import APIRouter, Depends, HTTPException

from ..db import Database, get_db
from ..services import tourapi

router = APIRouter(prefix="/api/tours", tags=["tours"])


@router.get("")
def list_tours(
    area: Literal["", "1", "6", "32", "39"] = "",
    type: Literal["", "12", "14", "15", "39"] = "",
    conn: Database = Depends(get_db),
):
    try:
        return tourapi.get_tours(conn, area or None, type or None)
    except tourapi.TourApiError as error:
        raise HTTPException(502, str(error)) from None
