import { useEffect, useState } from 'react'
import { get } from './api.js'

export function useApi(path) {
  const [state, setState] = useState({ status: 'loading' })
  const [tryCount, setTryCount] = useState(0)
  useEffect(() => {
    let alive = true
    get(path)
      .then((data) => alive && setState({ status: 'ready', data, path }))
      .catch((error) => alive && setState({ status: 'error', message: error.message, path }))
    return () => { alive = false }
  }, [path, tryCount])
  const retry = () => { setState({ status: 'loading' }); setTryCount((n) => n + 1) }
  // 주소가 바뀐 직후에는 이전 응답을 보여 주지 않는다
  const current = state.path === path ? state : { status: 'loading' }
  return { ...current, retry, replace: (data) => setState({ status: 'ready', data, path }) }
}
