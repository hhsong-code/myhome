import { useEffect, useState } from 'react'
import { AREA_LABEL, TYPE_LABEL } from './lib/tour.js'
import { useApi } from './lib/useApi.js'
import LoadError from './components/LoadError.jsx'
import Board from './components/board/Board.jsx'
import TourCard from './components/TourCard.jsx'
import './index.css'

const FILTERS = ['전체', '이용 가능', '확인 필요', '종료']
const TONE = { '이용 가능': 'ok', '확인 필요': 'check', '종료': 'ended' }

function daysUntil(isoDate, asOf) {
  const [y, m, d] = isoDate.split('-').map(Number)
  const [ay, am, ad] = asOf.split('-').map(Number)
  return Math.round((new Date(y, m - 1, d) - new Date(ay, am - 1, ad)) / 86400000)
}

function formatDate(iso) {
  const [y, m, d] = iso.split('-').map(Number)
  return `${y}년 ${m}월 ${d}일`
}

function Card({ p }) {
  return (
    <article className={`card card--${TONE[p.status]}`}>
      <div className="card__main">
        <span className={`chip chip--${TONE[p.status]}`}>{p.status}</span>
        <h3>{p.name}</h3>
        <dl>
          <dt>혜택</dt><dd>{p.benefit}</dd>
          <dt>대상</dt><dd>{p.target}</dd>
        </dl>
      </div>
      <div className="card__stub">
        <div>
          <div className="label">기간</div>
          <div className="period">{p.period}</div>
        </div>
        <div className="source">
          출처: {p.source ? <a href={p.source} target="_blank" rel="noreferrer">공식 안내</a> : '공식 링크 연결 예정'}
        </div>
      </div>
    </article>
  )
}

function useHash() {
  const [hash, setHash] = useState(window.location.hash)
  useEffect(() => {
    const onChange = () => { setHash(window.location.hash); window.scrollTo(0, 0) }
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return hash
}

export default function App() {
  const hash = useHash()
  const board = hash.match(/^#\/board(?:\/(\d+))?$/)
  return (
    <div className="page">
      <header className="top">
        <a href="#/" className="logo">kor_T <span>정부 지원 국내여행 정보 모음</span></a>
        <nav aria-label="주 메뉴" className="nav">
          <a href="#/" aria-current={board ? undefined : 'page'}>지원 정보</a>
          <a href="#/board" aria-current={board ? 'page' : undefined}>익명 게시판</a>
        </nav>
      </header>
      {board ? <Board postId={board[1]} /> : <Home />}
    </div>
  )
}

function Home() {
  const [filter, setFilter] = useState('전체')
  const [area, setArea] = useState('')
  const [type, setType] = useState('')
  const programState = useApi('/api/programs')
  const tourState = useApi('/api/tours')

  if (programState.status === 'loading') return <p className="empty" role="status">지원 사업을 불러오는 중입니다.</p>
  if (programState.status === 'error') return <LoadError message={programState.message} onRetry={programState.retry} />

  const { programs, asOf } = programState.data
  const count = (f) => (f === '전체' ? programs.length : programs.filter((p) => p.status === f).length)
  const shown = programs.filter((p) => filter === '전체' || p.status === filter)
  const urgent = programs.find((p) => p.deadline)
  const tours = tourState.data?.items ?? []
  const shownTours = tours.filter((t) => (!area || t.areaId === area) && (!type || t.typeId === type))
  const dday = urgent ? daysUntil(urgent.deadline, asOf) : null

  return (
    <>
      <div className="asof">{formatDate(asOf)} 기준 · 참고용 정리</div>

      <section className="hero">
        <div className="hero__text">
          <h1>지금 쓸 수 있는 여행 지원을 한 장에 모았습니다</h1>
          <p>문화누리카드, 근로자 휴가지원, 반값여행까지. 이용 가능한 사업과 끝난 사업을 한눈에 나눠 봅니다.</p>
          <button type="button" className="cta" onClick={() => { setFilter('이용 가능'); document.getElementById('list')?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }) }}>
            이용 가능한 사업 보기
          </button>
        </div>
        {urgent && dday >= 0 && (
          <div className="deadline">
            <div className="deadline__body">
              <div className="deadline__tag">이번 달 마감</div>
              <div className="deadline__name">{urgent.name}</div>
              <div>2026년 적립분은 12월 31일까지 사용할 수 있습니다.</div>
            </div>
            <div className="deadline__count">
              <span>남은 기간</span>
              <strong>D-{dday}</strong>
            </div>
          </div>
        )}
      </section>

      <aside className="notice">
        이 페이지는 공식 공고가 아니라 참고용으로 정리한 것입니다. 신청 전에 각 사업의 공식 안내를 꼭 확인하세요. 2027년 일정은 아직 확인되지 않았습니다.
      </aside>

      <section id="list" className="list">
        <div className="list__head">
          <h2>지원 사업 목록</h2>
          <div role="group" aria-label="상태 필터" className="filters">
            {FILTERS.map((f) => (
              <button key={f} type="button" aria-pressed={filter === f} className="filter" onClick={() => setFilter(f)}>
                {f} {count(f)}
              </button>
            ))}
          </div>
        </div>
        <div className="grid">
          {shown.map((p) => <Card key={p.id} p={p} />)}
        </div>
      </section>

      <section id="tours" className="list">
        <div className="list__head">
          <h2>가볼 만한 곳</h2>
          <div className="filters">
            <label className="select">지역
              <select value={area} onChange={(e) => setArea(e.target.value)}>
                <option value="">전체</option>
                {Object.entries(AREA_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </label>
            <label className="select">유형
              <select value={type} onChange={(e) => setType(e.target.value)}>
                <option value="">전체</option>
                {Object.entries(TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </label>
          </div>
        </div>
        {tourState.data?.dataSource === 'mock' && <p className="sample-note">한국관광공사 TourAPI 연동 전 가상 데이터입니다.</p>}
        {tourState.data?.dataSource === 'tourapi' && <p className="sample-note">자료: 한국관광공사 TourAPI</p>}
        {tourState.status === 'loading' && <p className="empty" role="status">장소를 불러오는 중입니다.</p>}
        {tourState.status === 'error' && <LoadError message={tourState.message} onRetry={tourState.retry} />}
        {tourState.status === 'ready' && shownTours.length === 0 && <p className="empty">조건에 맞는 장소가 없습니다. 지역이나 유형을 바꿔 보세요.</p>}
        {tourState.status === 'ready' && shownTours.length > 0 && (
          <div className="grid">{shownTours.map((t) => <TourCard key={t.id} t={t} />)}</div>
        )}
      </section>

      <footer className="foot">
        <span>기준일 {formatDate(asOf)}</span>
        <span>게시판 이용 시 글과 추천 중복 확인용 IP 해시를 저장합니다.</span>
      </footer>
    </>
  )
}
