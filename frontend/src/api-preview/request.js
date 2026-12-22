import spec from '../data/apiSpec.json'

// 키가 없을 때 쓰는 가상 항목
const SAMPLES = [
  { contentid: '126508', contenttypeid: '12', title: '경복궁', addr1: '서울특별시 종로구 사직로 161', tel: '02-3700-3900', mapx: '126.9769930', mapy: '37.5788410' },
  { contentid: '126535', contenttypeid: '14', title: '국립중앙박물관', addr1: '서울특별시 용산구 서빙고로 137', tel: '02-2077-9000', mapx: '126.9803830', mapy: '37.5240570' },
]

export { spec }

export const GROUPS = [
  { label: '목록 조회', ids: ['areaBasedList2', 'locationBasedList2', 'searchKeyword2', 'searchFestival2', 'searchStay2', 'areaBasedSyncList2'] },
  { label: '상세 조회', ids: ['detailCommon2', 'detailIntro2', 'detailInfo2', 'detailImage2', 'detailPetTour2'] },
  { label: '코드 조회', ids: ['ldongCode2', 'lclsSystmCode2', 'areaCode2', 'categoryCode2'] },
  { label: '무장애 여행', ids: ['barrierFreeList2', 'barrierFreeDetail2', 'barrierFreeImage2'] },
]

export const isDeprecated = (p) => p.desc.includes('미사용항목')

const COMMON = { numOfRows: '6', pageNo: '1', MobileOS: 'ETC', MobileApp: 'korT', _type: 'json' }
const EXAMPLES = {
  areaBasedList2: { lDongRegnCd: '11', contentTypeId: '12', arrange: 'O' },
  locationBasedList2: { mapX: '126.976993', mapY: '37.578841', radius: '1000', arrange: 'E' },
  searchKeyword2: { keyword: '경복궁' },
  searchFestival2: { eventStartDate: '20261201', arrange: 'A' },
  searchStay2: { lDongRegnCd: '11' },
  detailCommon2: { contentId: '126508' },
  detailIntro2: { contentId: '126508', contentTypeId: '12' },
  detailInfo2: { contentId: '126508', contentTypeId: '12' },
  detailImage2: { contentId: '126508', imageYN: 'Y' },
  barrierFreeDetail2: { contentId: '126508' },
  barrierFreeImage2: { contentId: '126508' },
}

export function initialValues(op) {
  const all = { ...COMMON, ...EXAMPLES[op.id] }
  return Object.fromEntries(op.params.filter((p) => p.name !== 'serviceKey' && !isDeprecated(p)).map((p) => [p.name, all[p.name] ?? '']))
}

// 포털은 Encoding 키와 Decoding 키를 함께 준다. 이미 인코딩된 키는 다시 인코딩하지 않는다.
const encodeKey = (k) => (k.includes('%') ? k : encodeURIComponent(k))

export function buildUrl(op, values, key) {
  const query = Object.entries(values)
    .filter(([, v]) => v.trim() !== '')
    .map(([k, v]) => `${k}=${encodeURIComponent(v.trim())}`)
  return `${spec.baseUrl}/${op.id}?${[`serviceKey=${key}`, ...query].join('&')}`
}

export const displayUrl = (op, values) => buildUrl(op, values, '{서비스키}')

export function codeSample(op, values) {
  const lines = Object.entries(values).filter(([, v]) => v.trim() !== '').map(([k, v]) => `  ${k}: ${JSON.stringify(v.trim())},`)
  return `// Decoding 키를 쓴다. URLSearchParams가 인코딩해 준다.
const params = new URLSearchParams({
  serviceKey: SERVICE_KEY,
${lines.join('\n')}
})

const res = await fetch(\`${spec.baseUrl}/${op.id}?\${params}\`)
const data = await res.json()
// 키 오류 등은 response 대신 OpenAPI_ServiceResponse로 온다
if (data.response?.header.resultCode !== '0000') throw new Error(JSON.stringify(data))

// 결과가 없으면 items가 빈 문자열("")이다
const raw = data.response.body.items?.item ?? []
const items = Array.isArray(raw) ? raw : [raw]`
}

export const toItems = (data) => {
  const raw = data?.response?.body?.items?.item
  if (!raw) return []
  return Array.isArray(raw) ? raw : [raw]
}

// 키가 없을 때 보여 주는 가상 응답. 응답 필드 이름은 명세를 따른다.
export function sampleResponse(op) {
  const rows = op.id.endsWith('List2') || op.id.startsWith('search') ? SAMPLES : [SAMPLES[0]]
  const item = rows.map((row) => Object.fromEntries(op.fields.filter((f) => !f.desc.includes('미사용항목')).map((f) => [f.name, row[f.name] ?? `(${f.desc})`])))
  return {
    response: {
      header: { resultCode: '0000', resultMsg: 'OK' },
      body: { items: { item }, numOfRows: item.length, pageNo: 1, totalCount: item.length },
    },
  }
}

export async function callApi(op, values, key, signal) {
  const res = await fetch(buildUrl(op, values, encodeKey(key.trim())), { signal })
  const text = await res.text()
  let data
  try {
    data = JSON.parse(text)
  } catch {
    const reason = text.match(/<returnAuthMsg>(.*?)<\/returnAuthMsg>/)?.[1] ?? text.slice(0, 300).trim()
    return { error: `HTTP ${res.status} · JSON이 아닌 응답: ${reason || '내용 없음'}`, data: null }
  }
  // 키 오류 같은 게이트웨이 오류는 response 없이 다른 구조로 온다
  const gateway = data.OpenAPI_ServiceResponse?.cmmMsgHeader
  if (gateway) return { error: `HTTP ${res.status} · ${gateway.returnReasonCode} ${gateway.returnAuthMsg} (${gateway.errMsg})`, data }
  const header = data.response?.header
  const code = header?.resultCode ?? data.resultCode
  if (!res.ok || code !== '0000') return { error: `HTTP ${res.status} · ${code ?? '코드 없음'} ${header?.resultMsg ?? data.resultMsg ?? ''}`, data }
  return { error: '', data }
}
