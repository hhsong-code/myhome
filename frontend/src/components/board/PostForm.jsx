import { useState } from 'react'

// initial이 있으면 수정 폼이라 닉네임은 받지 않는다
export default function PostForm({ initial, submitLabel, onSubmit, onCancel }) {
  const [values, setValues] = useState({ nickname: '', password: '', title: initial?.title ?? '', content: initial?.content ?? '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const bind = (name) => ({ value: values[name], onChange: (e) => setValues({ ...values, [name]: e.target.value }) })

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    if (!values.title.trim() || !values.content.trim()) {
      setError('제목과 내용을 입력하세요.')
      return
    }
    setBusy(true)
    try {
      const { nickname, ...rest } = values
      await onSubmit(initial ? rest : { nickname, ...rest })
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <form className="form" onSubmit={submit}>
      <div className="form__row">
        {!initial && <label>닉네임 (비우면 익명)<input maxLength={20} {...bind('nickname')} /></label>}
        <label>{initial ? '작성할 때 정한 비밀번호' : '비밀번호 (4자 이상)'}
          <input type="password" required minLength={4} maxLength={64} autoComplete="off" {...bind('password')} />
        </label>
      </div>
      <label>제목<input required maxLength={100} {...bind('title')} /></label>
      <label>내용<textarea required maxLength={5000} rows={8} {...bind('content')} /></label>
      {error && <p className="form__error" role="alert">{error}</p>}
      <div className="filters">
        <button type="submit" className="cta" disabled={busy}>{busy ? '보내는 중…' : submitLabel}</button>
        <button type="button" className="filter" onClick={onCancel}>취소</button>
      </div>
    </form>
  )
}
