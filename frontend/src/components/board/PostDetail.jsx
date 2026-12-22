import { useState } from 'react'
import { patch, post } from '../../lib/api.js'
import { useApi } from '../../lib/useApi.js'
import LoadError from '../LoadError.jsx'
import PostForm from './PostForm.jsx'
import { formatTime } from './format.js'

export default function PostDetail({ id }) {
  const detail = useApi(`/api/posts/${id}`)
  const [mode, setMode] = useState('view')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const back = <a className="back" href="#/board">← 목록으로</a>

  if (detail.status === 'loading') return <p className="empty" role="status">글을 불러오는 중입니다.</p>
  if (detail.status === 'error') return <section className="list">{back}<LoadError message={detail.message} onRetry={detail.retry} /></section>
  const p = detail.data

  const run = async (action) => {
    setMessage('')
    setBusy(true)
    try {
      await action()
    } catch (err) {
      setMessage(err.message)
    }
    setBusy(false)
  }
  const like = () => run(async () => {
    const { likeCount } = await post(`/api/posts/${id}/like`)
    detail.replace({ ...p, likeCount })
  })
  const remove = (e) => {
    e.preventDefault()
    run(async () => {
      await post(`/api/posts/${id}/delete`, { password })
      window.location.hash = '#/board'
    })
  }
  const update = async (values) => {
    detail.replace(await patch(`/api/posts/${id}`, values))
    setMode('view')
  }
  const open = (next) => { setMode(next); setPassword(''); setMessage('') }

  return (
    <section className="list">
      {back}
      {mode === 'edit' ? (
        <PostForm initial={p} submitLabel="수정 저장" onSubmit={update} onCancel={() => open('view')} />
      ) : (
        <article className="post">
          <h2>{p.title}</h2>
          <div className="label">{p.nickname} · {formatTime(p.createdAt)}{p.updatedAt && ' (수정됨)'} · 조회 {p.viewCount}</div>
          <p className="post__content">{p.content}</p>
          <div className="filters">
            <button type="button" className="filter" disabled={busy} onClick={like}>추천 {p.likeCount}</button>
            <button type="button" className="filter" onClick={() => open('edit')}>수정</button>
            <button type="button" className="filter" onClick={() => open('delete')}>삭제</button>
          </div>
        </article>
      )}
      {mode === 'delete' && (
        <form className="form" onSubmit={remove}>
          <label>삭제하려면 비밀번호를 입력하세요
            <input type="password" required minLength={4} maxLength={64} autoComplete="off" value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
          <div className="filters">
            <button type="submit" className="cta" disabled={busy}>삭제하기</button>
            <button type="button" className="filter" onClick={() => open('view')}>취소</button>
          </div>
        </form>
      )}
      {message && <p className="form__error" role="alert">{message}</p>}
    </section>
  )
}
