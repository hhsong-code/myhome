from fastapi import APIRouter, Depends

from ..db import Database, get_db

router = APIRouter(prefix="/api/programs", tags=["programs"])


@router.get("")
def list_programs(conn: Database = Depends(get_db)):
    rows = conn.execute("SELECT id,name,status,benefit,target,period,deadline,source FROM programs ORDER BY sort_order")
    as_of = conn.execute("SELECT value FROM meta WHERE key='asOf'").fetchone()
    return {"asOf": as_of["value"] if as_of else None, "programs": [dict(r) for r in rows]}
