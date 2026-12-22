from contextlib import asynccontextmanager

from fastapi import FastAPI

from .db import close_pool, init_db
from .routers import posts, programs, tours


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield
    close_pool()


app = FastAPI(title="kor_T API", lifespan=lifespan)
for module in (programs, tours, posts):
    app.include_router(module.router)


@app.get("/api/health")
def health():
    return {"status": "ok"}
