import raw from '../data/mockTours.json'

export const TYPE_LABEL = { '12': '관광지', '14': '문화시설', '15': '축제공연행사', '39': '음식점' }
export const AREA_LABEL = { '1': '서울', '6': '부산', '32': '강원', '39': '제주' }

const stripHtml = (s) => String(s ?? '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim()
const toNumber = (v) => {
  const n = Number(v)
  return v !== '' && v != null && Number.isFinite(n) ? n : null
}

// TourAPI 항목을 화면용 모양으로 바꾼다. 실제 응답이 단일 객체이거나 빈 문자열이어도 배열로 맞춘다.
export function toArray(items) {
  if (!items) return []
  return Array.isArray(items) ? items : [items]
}

export function normalizeTour(r) {
  const lng = toNumber(r.mapx)
  const lat = toNumber(r.mapy)
  return {
    id: String(r.contentid),
    title: r.title || '이름 없음',
    typeId: String(r.contenttypeid),
    type: TYPE_LABEL[r.contenttypeid] ?? '기타',
    areaId: String(r.areacode),
    area: AREA_LABEL[r.areacode] ?? '기타 지역',
    address: r.addr1 || '',
    tel: (r.tel || '').trim(),
    image: r.firstimage || '',
    overview: stripHtml(r.overview),
    lat,
    lng,
    mapUrl: lat != null && lng != null ? `https://map.kakao.com/link/map/${encodeURIComponent(r.title)},${lat},${lng}` : null,
  }
}

// 지금은 가상 데이터를 돌려준다. TourAPI 연동 시 이 함수 안만 fetch 호출로 바꾼다.
export async function fetchTours() {
  return toArray(raw.items).map(normalizeTour)
}
