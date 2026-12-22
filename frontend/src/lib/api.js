const pending = new Map()

async function send(path, method, body) {
  let res
  try {
    res = await fetch(path, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new Error('서버에 연결하지 못했습니다.')
  }
  if (res.status === 204) return null
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    const detail = data?.detail
    if (typeof detail === 'string') throw new Error(detail)
    throw new Error(res.status === 422 ? '입력한 내용을 확인하세요.' : '서버에 연결하지 못했습니다.')
  }
  return data
}

// 같은 GET이 동시에 두 번 나가지 않게 한다. (개발 모드의 이중 실행으로 조회수가 두 번 오르는 것을 막는다)
export function get(path) {
  if (!pending.has(path)) pending.set(path, send(path, 'GET').finally(() => pending.delete(path)))
  return pending.get(path)
}

export const post = (path, body) => send(path, 'POST', body)
export const patch = (path, body) => send(path, 'PATCH', body)
