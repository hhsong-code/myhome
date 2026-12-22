"""programs.json을 다시 적재한다. backend 폴더에서: python -m scripts.seed"""
from app.db import close_pool, get_db, init_db, seed_programs

init_db()
session = get_db()
print(f"지원 사업 {seed_programs(next(session))}건 적재")
session.close()
close_pool()
