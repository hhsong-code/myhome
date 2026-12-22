import { useState } from 'react'
import { post } from '../../lib/api.js'
import { useApi } from '../../lib/useApi.js'
import LoadError from '../LoadError.jsx'
import PostDetail from './PostDetail.jsx'
import PostForm from './PostForm.jsx'
import { formatTime } from './format.js'

const SIZE = 20

function PostList() {
  const [sort, setSort] = useState('latest')
  const [page, setPage] = useState(1)
  const [writing, setWriting] = useState(false)
  const list = useApi(`/api/posts?page=${page}&size=${SIZE}&sort=${sort}`)
  const pages = list.data ? Math.max(1, Math.ceil(list.data.total / SIZE)) : 1
  const changeSort = (next) => { setSort(next); setPage(1) }

  const create = async (values) => {
    const created = await post('/api/posts', values)
    window.location.hash = `#/board/${created.id}`
  }

  return (
    <section className="list">
      <div className="list__head">
        <h2>익명 게시판</h2>
        <div className="filters">
          <button type="button" className="filter" aria-pressed={sort === 'latest'} onClick={() => changeSort('latest')}>최신순</button>
          <button type="button" className="filter" aria-pressed={sort === 'likes'} onClick={() => changeSort('likes')}>추천순</button>
        </div>
      </div>

      {writing
        ? <PostForm submitLabel="등록" onSubmit={create} onCancel={() => setWriting(false)} />
        : <button type="button" className="cta" onClick={() => setWriting(true)}>글쓰기</button>}

      {list.status === 'loading' && <p className="empty" role="status">글을 불러오는 중입니다.</p>}
      {list.status === 'error' && <LoadError message={list.message} onRetry={list.retry} />}
      {list.status === 'ready' && list.data.items.length === 0 && <p className="empty">아직 글이 없습니다. 첫 글을 남겨 보세요.</p>}
      {list.status === 'ready' && list.data.items.length > 0 && (
        <ul className="posts">
          {list.data.items.map((p) => (
            <li key={p.id}>
              <a href={`#/board/${p.id}`}>
                <strong>{p.title}</strong>
                <span>{p.nickname} · {formatTime(p.createdAt)} · 추천 {p.likeCount} · 조회 {p.viewCount}</span>
              </a>
            </li>
          ))}
        </ul>
      )}

      {pages > 1 && (
        <div className="pager">
          <button type="button" className="filter" disabled={page <= 1} onClick={() => setPage(page - 1)}>이전</button>
          <span>{page} / {pages}</span>
          <button type="button" className="filter" disabled={page >= pages} onClick={() => setPage(page + 1)}>다음</button>
        </div>
      )}
    </section>
  )
}

export default function Board({ postId }) {
  return postId ? <PostDetail key={postId} id={postId} /> : <PostList />
}
