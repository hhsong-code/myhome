import json
import logging
import re
from datetime import datetime, timedelta, timezone
from urllib.parse import quote, unquote

import httpx

from ..config import DATA_DIR, settings
from ..db import Database

BASE_URL = "https://apis.data.go.kr/B551011/KorService2"
TYPE_LABEL = {"12": "관광지", "14": "문화시설", "15": "축제공연행사", "39": "음식점"}
AREA_LABEL = {"1": "서울", "6": "부산", "32": "강원", "39": "제주"}
REGION_CODE = {"1": "11", "6": "26", "32": "51", "39": "50"}  # 프론트 areaId -> lDongRegnCd
PER_COMBO = 3
TTL = timedelta(hours=24)

# httpx의 INFO 로그에는 서비스키가 든 URL이 찍힌다
logging.getLogger("httpx").setLevel(logging.WARNING)


class TourApiError(Exception):
    pass


def _now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _text(value) -> str:
    plain = re.sub(r"<br\s*/?>", " ", str(value or ""), flags=re.I)
    return " ".join(re.sub(r"<[^>]*>", "", plain).split())


def _number(value) -> float | None:
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def to_row(raw: dict, type_id: str, area_id: str, fetched_at: str) -> dict:
    return {
        "id": str(raw["contentid"]),
        "type_id": type_id,
        "area_id": area_id,
        "title": raw.get("title") or "이름 없음",
        "address": raw.get("addr1") or "",
        "tel": (raw.get("tel") or "").strip(),
        "image": re.sub(r"^http:", "https:", raw.get("firstimage") or ""),
        "overview": _text(raw.get("overview")),
        "lat": _number(raw.get("mapy")),
        "lng": _number(raw.get("mapx")),
        "fetched_at": fetched_at,
    }


def to_response(row) -> dict:
    lat, lng = row["lat"], row["lng"]
    has_point = lat is not None and lng is not None
    return {
        "id": row["id"],
        "title": row["title"],
        "typeId": row["type_id"],
        "type": TYPE_LABEL.get(row["type_id"], "기타"),
        "areaId": row["area_id"],
        "area": AREA_LABEL.get(row["area_id"], "기타 지역"),
        "address": row["address"],
        "tel": row["tel"],
        "image": row["image"],
        "overview": row["overview"],
        "lat": lat,
        "lng": lng,
        "mapUrl": f"https://map.kakao.com/link/map/{quote(row['title'])},{lat},{lng}" if has_point else None,
    }


def _call(client: httpx.Client, operation: str, **params) -> list[dict]:
    query = {"serviceKey": unquote(settings.tourapi_service_key), "MobileOS": "ETC", "MobileApp": "korT", "_type": "json", **params}
    # 예외 문구에는 URL(서비스키)이 들어갈 수 있어 그대로 전달하지 않는다
    try:
        data = client.get(f"{BASE_URL}/{operation}", params=query).json()
        if data["response"]["header"]["resultCode"] != "0000":
            raise TourApiError(f"{operation} 실패")
        items = data["response"]["body"].get("items") or {}
    except (httpx.HTTPError, ValueError, KeyError, TypeError) as error:
        raise TourApiError(f"{operation} 실패 ({type(error).__name__})") from None
    found = items.get("item") or []
    return found if isinstance(found, list) else [found]


def _refresh(conn: Database, client: httpx.Client, area_id: str, type_id: str) -> None:
    fetched_at = _now()
    rows = []
    listed = _call(client, "areaBasedList2", lDongRegnCd=REGION_CODE[area_id], contentTypeId=type_id, numOfRows=PER_COMBO, arrange="O")
    for item in listed:
        detail = _call(client, "detailCommon2", contentId=item["contentid"])
        overview = detail[0].get("overview") if detail else ""
        rows.append(to_row({**item, "overview": overview}, type_id, area_id, fetched_at))
    with conn:
        conn.execute("DELETE FROM tours WHERE area_id=? AND type_id=?", (area_id, type_id))
        for row in rows:
            updates = ",".join(f"{k}=excluded.{k}" for k in row if k != "id")
            conn.execute(f"INSERT INTO tours ({','.join(row)}) VALUES ({','.join(':' + k for k in row)}) ON CONFLICT (id) DO UPDATE SET {updates}", row)
        conn.execute("INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value", (f"tours:{area_id}:{type_id}", fetched_at))


def _mock(area: str | None, type_id: str | None) -> dict:
    raw = json.loads((DATA_DIR / "mockTours.json").read_text(encoding="utf-8"))["items"]
    rows = [to_row(r, str(r["contenttypeid"]), str(r["areacode"]), "") for r in raw]
    items = [to_response(r) for r in rows if (not area or r["area_id"] == area) and (not type_id or r["type_id"] == type_id)]
    return {"dataSource": "mock", "fetchedAt": None, "items": items}


def get_tours(conn: Database, area: str | None, type_id: str | None) -> dict:
    if not settings.tourapi_service_key:
        return _mock(area, type_id)
    combos = [(a, t) for a in ([area] if area else AREA_LABEL) for t in ([type_id] if type_id else TYPE_LABEL)]
    cutoff = (datetime.now(timezone.utc) - TTL).strftime("%Y-%m-%dT%H:%M:%SZ")
    stamps, rows, failed = [], [], False
    with httpx.Client(timeout=10) as client:
        for a, t in combos:
            stamp = conn.execute("SELECT value FROM meta WHERE key=?", (f"tours:{a}:{t}",)).fetchone()
            if (not stamp or stamp["value"] < cutoff) and not failed:
                try:
                    _refresh(conn, client, a, t)
                except TourApiError as error:
                    failed = True  # 한 번 실패하면 남은 조합은 호출하지 않고 캐시를 쓴다
                    logging.getLogger("uvicorn.error").warning("TourAPI: %s", error)
                stamp = conn.execute("SELECT value FROM meta WHERE key=?", (f"tours:{a}:{t}",)).fetchone()
            if stamp:
                stamps.append(stamp["value"])
                rows += conn.execute("SELECT * FROM tours WHERE area_id=? AND type_id=? ORDER BY title", (a, t)).fetchall()
    if failed and not stamps:
        raise TourApiError("관광 정보를 가져오지 못했습니다.")
    return {"dataSource": "tourapi", "fetchedAt": min(stamps, default=None), "items": [to_response(r) for r in rows]}
