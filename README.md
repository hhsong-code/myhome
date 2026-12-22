# kor_T

정부 지원 국내여행 정보와 익명 게시판.

```
frontend/   React + Vite (5173)
backend/    FastAPI (8000), Supabase 또는 SQLite
docs/       백엔드 기획서, DB 설계
```

## 처음 한 번

```powershell
python -m venv backend\.venv
```

```powershell
backend\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
```

```powershell
npm --prefix frontend install
```

`backend/.env.example`을 `backend/.env`로 복사해 값을 채운다. `.env`는 커밋하지 않는다.

## 실행

```powershell
.\start.ps1
```

## Supabase 연결

1. supabase.com에서 프로젝트를 만든다. (DB 비밀번호를 정한다)
2. 프로젝트의 **Connect**에서 **Session pooler** 주소를 복사한다.
3. `backend/.env`의 `DATABASE_URL=` 뒤에 붙이고 `[YOUR-PASSWORD]`를 비밀번호로 바꾼다. 비밀번호에 `@ : / # ?` 같은 문자가 있으면 URL 인코딩한다.
4. 백엔드를 다시 켠다. 테이블을 만들고 지원 사업을 적재한다.
