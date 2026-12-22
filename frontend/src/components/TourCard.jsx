export default function TourCard({ t }) {
  return (
    <article className="tour">
      <div className={`tour__img${t.image ? '' : ' tour__img--empty'}`}>
        {t.image ? <img src={t.image} alt="" loading="lazy" /> : <span>{t.area} · 사진 준비 중</span>}
      </div>
      <div className="tour__body">
        <div className="tour__tags">
          <span className="chip chip--area">{t.area}</span>
          <span className="chip chip--type">{t.type}</span>
        </div>
        <h3>{t.title}</h3>
        <p className="tour__overview">{t.overview || '소개 정보가 없습니다.'}</p>
        <dl>
          <dt>주소</dt><dd>{t.address || '주소 정보 없음'}</dd>
          <dt>전화</dt>
          <dd>{t.tel ? <a href={`tel:${t.tel.replace(/[^0-9+]/g, '')}`}>{t.tel}</a> : '전화번호 정보 없음'}</dd>
        </dl>
        {t.mapUrl && <a className="tour__map" href={t.mapUrl} target="_blank" rel="noreferrer">지도에서 보기</a>}
      </div>
    </article>
  )
}
