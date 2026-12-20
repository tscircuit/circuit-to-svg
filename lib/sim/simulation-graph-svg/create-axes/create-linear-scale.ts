import type { ScaleFn } from "../simulation-graph-svg-shared"

export function createLinearScale(
  domainMin: number,
  domainMax: number,
  rangeMin: number,
  rangeMax: number,
): ScaleFn {
  if (!Number.isFinite(domainMin) || !Number.isFinite(domainMax)) {
    const midpoint = (rangeMin + rangeMax) / 2
    return () => midpoint
  }

  const span = domainMax - domainMin
  if (!Number.isFinite(span) || Math.abs(span) < Number.EPSILON) {
    if (!Number.isFinite(span)) {
      const halfMin = domainMin / 2
      const halfSpan = domainMax / 2 - halfMin
      if (Number.isFinite(halfSpan) && Math.abs(halfSpan) >= Number.EPSILON) {
        return (value: number) =>
          rangeMin + ((value / 2 - halfMin) / halfSpan) * (rangeMax - rangeMin)
      }
    }
    const midpoint = (rangeMin + rangeMax) / 2
    return () => midpoint
  }

  return (value: number) =>
    rangeMin + ((value - domainMin) / span) * (rangeMax - rangeMin)
}
