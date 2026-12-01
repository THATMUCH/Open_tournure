import "./progress-bar.css";

// Jauge accessible : `value` en pourcentage (0 à 100)
export function ProgressBar({ value }: { value: number }) {
  return <progress className="progress-bar" value={Math.max(0, Math.min(100, value))} max={100} />;
}
