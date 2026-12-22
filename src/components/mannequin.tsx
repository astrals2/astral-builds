/** Original armour fitting guide. Geometry is decorative and carries no game data. */
export function Mannequin() {
  return <svg className="mannequin" aria-hidden viewBox="0 0 200 380" fill="none">
    <g stroke="currentColor" opacity=".5">
      <circle cx="100" cy="151" r="95" strokeDasharray="1 5" />
      <circle cx="100" cy="151" r="87" />
      <path d="M100 0v380M0 151h200M0 75h200M0 246h200" strokeDasharray="8 6" />
      <ellipse cx="100" cy="358" rx="75" ry="12" />
    </g>
    <g fill="var(--raised)" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round">
      <path d="M82 56l-3-26 8-12 13-5 13 5 8 12-3 26-18 12zM81 36l19 6 19-6-16 12-3 14-3-14z" />
      <path d="M70 62l30 12 30-12 17 22-19 56-28 14-28-14-19-56z" />
      <path d="M55 88l45 17 45-17-22 26-23 12-23-12zM72 142l28 14 28-14 5 30-33 22-33-22z" />
      {[false,true].map((flip) => <g key={String(flip)} transform={flip ? 'translate(200 0) scale(-1 1)' : undefined}>
        <path d="M68 61L46 67 32 94l26 9 17-26zM38 98l16 8-9 33-14-5zM26 136l22 7-16 45-13-4zM20 187l12 5 1 13-6 9-9-7z" />
        <path d="M67 154l-9 43 27-10 10-11zM61 200l28-12 9 9-12 54-22-2zM61 248l26 6-3 22-15 2zM63 274l22 7-11 54-13-1zM59 334l15 4 2 16-39 2 3-7z" />
      </g>)}
    </g>
    <path d="M100 82l7 10-7 10-7-10z" fill="var(--accent)" />
  </svg>
}
