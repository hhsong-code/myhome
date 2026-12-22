import { useRef, useState } from 'react'
import { GROUPS, spec, isDeprecated, initialValues, displayUrl, codeSample, sampleResponse, callApi, toItems } from './request.js'

const byId = Object.fromEntries(spec.operations.map((o) => [o.id, o]))

const STEPS = [
  ['활용신청', '포털에 로그인하고 API 상세 화면에서 활용신청을 누릅니다. 개발단계는 자동승인입니다.'],
  ['서비스키 확인', '마이페이지의 활용 현황에서 인증키를 복사합니다. 키는 저장소에 올리지 않습니다.'],
  ['코드 조회', 'ldongCode2로 지역 코드, lclsSystmCode2로 분류 코드를 확인합니다.'],
  ['목록 조회', 'areaBasedList2 같은 목록 API에서 contentid를 얻습니다.'],
  ['상세 조회', 'contentid로 detailCommon2(개요), detailIntro2, detailImage2를 호출합니다.'],
]

const NOTES = [
  ['지역 코드가 바뀝니다', 'areaCode, sigunguCode, cat1~3은 삭제 예정입니다. lDongRegnCd와 lclsSystm1~3을 씁니다. 현재 kor_T 가상 데이터는 옛 areacode(서울 1, 부산 6, 강원 32, 제주 39)를 쓰므로 연동할 때 바꿔야 합니다.'],
  ['결과가 없을 때', 'items가 객체가 아니라 빈 문자열일 수 있고, item이 배열이 아닐 수 있습니다. 배열로 맞춰서 처리합니다.'],
  ['오류 응답', '키 오류는 response가 아니라 OpenAPI_ServiceResponse 구조로 옵니다(등록되지 않은 키는 HTTP 403, 코드 30). XML이나 일반 텍스트가 올 수도 있습니다.'],
  ['트래픽', '개발계정은 1,000건입니다. 활용사례를 등록하면 증가를 신청할 수 있습니다.'],
  ['키 노출', '서버 없는 정적 사이트에서 VITE_ 환경 변수에 넣은 키는 빌드 결과에 그대로 보입니다.'],
  ['사진 이용', 'cpyrhtDivCd가 Type3이면 변경이 금지됩니다. 피사체의 명예를 해치는 용도나 기업 CI·BI 사용은 금지입니다.'],
]

function ResultCards({ items, onDetail }) {
  const rows = items.filter((i) => i.title || i.name || i.originimgurl)
  if (rows.length === 0) return null
  return (
    <ul className="results">
      {rows.map((i, n) => {
        const image = i.firstimage2 || i.firstimage || i.smallimageurl
        return (
          <li key={`${i.contentid ?? i.code}-${n}`}>
            {image ? <img src={image.replace(/^http:/, 'https:')} alt="" loading="lazy" /> : <div className="results__noimg">사진 없음</div>}
            <div>
              <strong>{i.title || i.name || i.imgname}</strong>
              <div>{i.addr1 || (i.code && `코드 ${i.code}`)}</div>
              {i.contentid && i.title && (
                <button type="button" className="filter" onClick={() => onDetail(i)}>상세 요청 만들기</button>
              )}
            </div>
          </li>
        )
      })}
    </ul>
  )
}

export default function ApiPreview() {
  const [opId, setOpId] = useState('areaBasedList2')
  const op = byId[opId]
  const [values, setValues] = useState(() => initialValues(byId.areaBasedList2))
  const [key, setKey] = useState('')
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [showOld, setShowOld] = useState(false)
  const request = useRef(null)
  const runRef = useRef(null)

  const select = (id, overrides = {}) => {
    request.current?.abort()
    setOpId(id)
    setValues({ ...initialValues(byId[id]), ...overrides })
    setResult(null)
    setLoading(false)
  }

  const missing = op.params.filter((p) => p.required && p.name !== 'serviceKey' && !values[p.name]?.trim()).map((p) => p.name)

  const run = async (e) => {
    e.preventDefault()
    request.current?.abort()
    if (!key.trim()) {
      setResult({ sample: true, error: '', data: sampleResponse(op) })
      return
    }
    const controller = new AbortController()
    request.current = controller
    setLoading(true)
    setResult(null)
    try {
      const next = await callApi(op, values, key, controller.signal)
      if (!controller.signal.aborted) setResult(next)
    } catch (err) {
      if (!controller.signal.aborted) setResult({ error: `호출하지 못했습니다: ${err.message}. 네트워크나 브라우저 차단(CORS)을 확인하세요.`, data: null })
    }
    if (!controller.signal.aborted) setLoading(false)
  }

  const openDetail = (item) => {
    select('detailCommon2', { contentId: String(item.contentid) })
    runRef.current?.scrollIntoView()
  }

  const params = op.params.filter((p) => showOld || !isDeprecated(p))
  const fields = op.fields.filter((f) => showOld || !f.desc.includes('미사용항목'))

  return (
    <div className="page">
      <header className="top">
        <div className="logo">kor_T <span>TourAPI 미리보기</span></div>
        <div className="asof"><a href="/">서비스 화면으로</a></div>
      </header>

      <section className="intro">
        <h1>국문 관광정보 서비스 (KorService2)</h1>
        <p>한국관광공사가 공공데이터포털로 제공하는 REST API입니다. 요청은 GET, 응답은 XML(기본) 또는 JSON입니다. 무료이며 실시간으로 갱신됩니다.</p>
        <code className="base">{spec.baseUrl}</code>
        <p><a href={spec.source} target="_blank" rel="noreferrer">공공데이터포털 원문 명세와 활용 매뉴얼</a></p>
      </section>

      <section className="list">
        <h2>사용 순서</h2>
        <ol className="steps">
          {STEPS.map(([title, body]) => <li key={title}><strong>{title}</strong><span>{body}</span></li>)}
        </ol>
      </section>

      <section className="list" ref={runRef}>
        <h2>API 구조와 호출해 보기</h2>
        <div className="ops">
          {GROUPS.map((g) => (
            <div key={g.label} role="group" aria-label={g.label}>
              <div className="label">{g.label}</div>
              <div className="filters">
                {g.ids.map((id) => (
                  <button key={id} type="button" className="filter op" aria-pressed={opId === id} onClick={() => select(id)}>
                    {byId[id].name}<small>{id}</small>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>

        <form className="panel" onSubmit={run}>
          <h3>{op.name} <small>GET /{op.id}</small></h3>
          <label className="field field--wide">
            <span>serviceKey (서비스키)</span>
            <input type="password" autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)} placeholder="비워 두면 가상 응답을 보여 줍니다" />
          </label>
          <p className="sample-note">키는 이 화면의 메모리에만 두고 저장하지 않습니다. 호출할 때 apis.data.go.kr로만 보냅니다.</p>
          <div className="fields">
            {Object.keys(values).map((name) => {
              const p = op.params.find((x) => x.name === name)
              return (
                <label key={name} className="field">
                  <span>{name}{p.required && <b> 필수</b>}</span>
                  <input value={values[name]} onChange={(e) => setValues({ ...values, [name]: e.target.value })} title={p.desc} />
                </label>
              )
            })}
          </div>
          <div className="label">요청 URL</div>
          <pre>{displayUrl(op, values)}</pre>
          {missing.length > 0 && <p className="warn">필수 값을 입력하세요: {missing.join(', ')}</p>}
          <button type="submit" className="cta" disabled={loading || missing.length > 0}>
            {loading ? '호출 중…' : key.trim() ? '실제 호출' : '가상 응답 보기'}
          </button>
        </form>

        <div aria-live="polite" className="response">
          {result?.sample && <p className="notice">아래는 명세의 필드 이름으로 만든 <strong>가상 응답</strong>입니다. 실제 데이터가 아닙니다.</p>}
          {result?.error && <p className="warn" role="alert">{result.error}</p>}
          {result?.data && (
            <>
              {!result.sample && !result.error && <p>전체 {result.data.response.body.totalCount}건 중 {toItems(result.data).length}건</p>}
              {!result.sample && <ResultCards items={toItems(result.data)} onDetail={openDetail} />}
              <pre className="json">{JSON.stringify(result.data, null, 2)}</pre>
            </>
          )}
        </div>

        <label className="select">
          <input type="checkbox" checked={showOld} onChange={(e) => setShowOld(e.target.checked)} />
          삭제 예정 항목도 보기
        </label>

        <div className="tables">
          <div>
            <h3>요청 변수</h3>
            <table>
              <thead><tr><th>이름</th><th>필수</th><th>설명</th></tr></thead>
              <tbody>
                {params.map((p) => <tr key={p.name}><td><code>{p.name}</code></td><td>{p.required ? '필수' : '선택'}</td><td>{p.desc}</td></tr>)}
              </tbody>
            </table>
          </div>
          <div>
            <h3>응답 필드 <small>response.body.items.item</small></h3>
            <table>
              <thead><tr><th>이름</th><th>설명</th></tr></thead>
              <tbody>
                {fields.map((f) => <tr key={f.name}><td><code>{f.name}</code></td><td>{f.desc}</td></tr>)}
              </tbody>
            </table>
          </div>
        </div>

        <div>
          <h3>자바스크립트 예시</h3>
          <pre>{codeSample(op, values)}</pre>
        </div>
      </section>

      <section className="list">
        <h2>연동 전에 알아둘 점</h2>
        <ul className="steps">
          {NOTES.map(([title, body]) => <li key={title}><strong>{title}</strong><span>{body}</span></li>)}
        </ul>
      </section>

      <footer className="foot"><span>개발용 미리보기 · 배포 빌드에는 포함되지 않습니다.</span></footer>
    </div>
  )
}
