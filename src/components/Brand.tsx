export function Brand({ markOnly = false }: { markOnly?: boolean }) {
  return <span className={`brand${markOnly ? ' brand-mark-only' : ''}`} aria-label="TontineKit">
    <svg className="brand-symbol" viewBox="0 0 40 40" role="img" aria-hidden="true">
      <circle cx="20" cy="20" r="17" fill="#142b49" />
      <path d="M10.8 20a9.2 9.2 0 0 1 16.6-5.5" fill="none" stroke="#e7b95c" strokeWidth="4.2" strokeLinecap="round" />
      <path d="M29.2 20a9.2 9.2 0 0 1-16.6 5.5" fill="none" stroke="#a9d2c3" strokeWidth="4.2" strokeLinecap="round" />
      <circle cx="29.2" cy="14.5" r="2.5" fill="#e7b95c" />
      <circle cx="10.8" cy="25.5" r="2.5" fill="#a9d2c3" />
    </svg>
    {!markOnly && <span className="brand-word">tontine<span>kit</span></span>}
  </span>
}
