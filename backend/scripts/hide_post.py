"""운영자가 글을 숨긴다. backend 폴더에서: python -m scripts.hide_post 글번호"""
import sys

from app.db import close_pool, get_db, utc_now

session = get_db()
db = next(session)
with db:
    changed = db.execute(
        "UPDATE posts SET deleted_at=? WHERE id=? AND deleted_at IS NULL", (utc_now(), int(sys.argv[1]))
    ).rowcount
print("숨겼습니다." if changed else "해당 글이 없습니다.")
session.close()
close_pool()
