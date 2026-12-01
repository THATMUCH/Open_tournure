import "./score-ring.css";
export function scoreColor(score: number) {
  return score >= 80 ? "var(--status-success-dark)" : score >= 60 ? "var(--status-warning-dark)" : "var(--status-error-dark)";
}

export function scoreTone(score: number) {
  return score >= 80 ? "text-success" : score >= 60 ? "text-warning" : "text-error";
}

/** Pastille à fond pastel, aux mêmes seuils que `scoreTone` (vert à 80, orange à 60, rouge en dessous). */
export function scoreBadge(score: number) {
  return score >= 80 ? "badge badge-ok" : score >= 60 ? "badge badge-warn" : "badge badge-danger";
}

/** `accent` : anneau de complétude, toujours à la couleur d'action (sans seuils de score). */
export function ScoreRing({ value, size = 88, label, accent = false }: { value: number; size?: number; label?: string; accent?: boolean }) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <svg className="ring" width={size} height={size} viewBox="0 0 36 36" role="img" aria-label={label ?? `${v} sur 100`}>
      <circle cx="18" cy="18" r="15.5" fill="none" stroke="var(--surface-default)" strokeWidth="3.2" />
      <circle
        className="value" cx="18" cy="18" r="15.5" fill="none" stroke={accent ? "var(--action-primary)" : scoreColor(v)}
        strokeWidth="3.2" strokeLinecap="round" pathLength={100} strokeDasharray={`${v} 100`} transform="rotate(-90 18 18)"
      />
      <text x="18" y="21" textAnchor="middle" fontSize="9" fontWeight="700" fill="var(--text-default)" fontFamily="var(--font-body)">{v}</text>
    </svg>
  );
}
