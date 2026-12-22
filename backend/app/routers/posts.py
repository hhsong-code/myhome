from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response

from ..db import Database, IntegrityError, get_db, utc_now
from ..schemas import PostCreate, PostPassword, PostUpdate
from ..services import security

router = APIRouter(prefix="/api/posts", tags=["posts"])
ORDER = {"latest": "id DESC", "likes": "like_count DESC, id DESC"}


def _item(row) -> dict:
    return {
        "id": row["id"], "nickname": row["nickname"], "title": row["title"],
        "likeCount": row["like_count"], "viewCount": row["view_count"], "createdAt": row["created_at"],
    }


def _detail(row) -> dict:
    return {**_item(row), "content": row["content"], "updatedAt": row["updated_at"]}


def _find(conn: Database, post_id: int):
    row = conn.execute("SELECT * FROM posts WHERE id=? AND deleted_at IS NULL", (post_id,)).fetchone()
    if not row:
        raise HTTPException(404, "글이 없습니다.")
    return row


def _authorize(conn: Database, post_id: int, password: str, request: Request) -> None:
    row = _find(conn, post_id)
    key = f"password:{request.client.host}:{post_id}"
    security.check_limit(key, 5, 600)
    if not security.verify_password(row["password_hash"], password):
        security.record(key)
        raise HTTPException(403, "비밀번호가 맞지 않습니다.")


@router.get("")
def list_posts(
    page: int = Query(1, ge=1, le=100000),
    size: int = Query(20, ge=1, le=100),
    sort: Literal["latest", "likes"] = "latest",
    conn: Database = Depends(get_db),
):
    total = conn.execute("SELECT count(*) AS n FROM posts WHERE deleted_at IS NULL").fetchone()["n"]
    rows = conn.execute(
        f"SELECT * FROM posts WHERE deleted_at IS NULL ORDER BY {ORDER[sort]} LIMIT ? OFFSET ?",
        (size, (page - 1) * size),
    )
    return {"page": page, "size": size, "total": total, "items": [_item(r) for r in rows]}


@router.post("", status_code=201)
def create_post(body: PostCreate, request: Request, conn: Database = Depends(get_db)):
    key = f"create:{request.client.host}"
    security.check_limit(key, 3, 60)
    with conn:
        created = conn.execute(
            "INSERT INTO posts (nickname,password_hash,title,content) VALUES (?,?,?,?) RETURNING id",
            (body.nickname or "익명", security.hash_password(body.password), body.title, body.content),
        ).fetchone()
    security.record(key)
    return _detail(_find(conn, created["id"]))


@router.get("/{post_id}")
def read_post(post_id: int, conn: Database = Depends(get_db)):
    with conn:
        conn.execute("UPDATE posts SET view_count = view_count + 1 WHERE id=? AND deleted_at IS NULL", (post_id,))
    return _detail(_find(conn, post_id))


@router.patch("/{post_id}")
def update_post(post_id: int, body: PostUpdate, request: Request, conn: Database = Depends(get_db)):
    _authorize(conn, post_id, body.password, request)
    with conn:
        conn.execute("UPDATE posts SET title=?, content=?, updated_at=? WHERE id=?", (body.title, body.content, utc_now(), post_id))
    return _detail(_find(conn, post_id))


@router.post("/{post_id}/delete", status_code=204)
def delete_post(post_id: int, body: PostPassword, request: Request, conn: Database = Depends(get_db)):
    _authorize(conn, post_id, body.password, request)
    with conn:
        conn.execute("UPDATE posts SET deleted_at=? WHERE id=?", (utc_now(), post_id))
    return Response(status_code=204)


@router.post("/{post_id}/like")
def like_post(post_id: int, request: Request, conn: Database = Depends(get_db)):
    _find(conn, post_id)
    key = f"like:{request.client.host}"
    security.check_limit(key, 30, 60)
    security.record(key)
    voter = security.ip_hash(conn, request.client.host)
    try:
        with conn:
            conn.execute("INSERT INTO post_likes (post_id, ip_hash) VALUES (?,?)", (post_id, voter))
            conn.execute("UPDATE posts SET like_count = like_count + 1 WHERE id=?", (post_id,))
    except IntegrityError:
        raise HTTPException(409, "이미 추천한 글입니다.") from None
    return {"likeCount": _find(conn, post_id)["like_count"]}
