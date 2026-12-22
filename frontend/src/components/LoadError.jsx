export default function LoadError({ message, onRetry }) {
  return (
    <div className="empty" role="alert">
      {message}
      <div><button type="button" className="cta" onClick={onRetry}>다시 불러오기</button></div>
    </div>
  )
}
