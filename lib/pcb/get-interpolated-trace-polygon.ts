export interface InterpolatedTracePoint {
  x: number
  y: number
  width: number
}

export function getInterpolatedTracePolygon(
  points: InterpolatedTracePoint[],
): Array<{ x: number; y: number }> {
  const left: Array<{ x: number; y: number }> = []
  const right: Array<{ x: number; y: number }> = []

  for (let index = 0; index < points.length; index++) {
    const point = points[index]
    if (!point) continue
    const direction = getTraceDirectionAt(points, index)
    const normal = normalize(-direction.y, direction.x)
    const offset = point.width / 2

    left.push({
      x: point.x + normal.x * offset,
      y: point.y + normal.y * offset,
    })
    right.push({
      x: point.x - normal.x * offset,
      y: point.y - normal.y * offset,
    })
  }

  return left.concat(right.reverse())
}

function getTraceDirectionAt(
  points: InterpolatedTracePoint[],
  index: number,
): { x: number; y: number } {
  if (points.length < 2) return { x: 1, y: 0 }

  const current = points[index]
  if (!current) return { x: 1, y: 0 }

  let previousDirection: { x: number; y: number } | null = null
  for (let i = index - 1; i >= 0; i--) {
    const prev = points[i]
    if (!prev) continue
    const dir = normalize(current.x - prev.x, current.y - prev.y)
    if (dir.x !== 0 || dir.y !== 0) {
      previousDirection = dir
      break
    }
  }

  let nextDirection: { x: number; y: number } | null = null
  for (let i = index + 1; i < points.length; i++) {
    const next = points[i]
    if (!next) continue
    const dir = normalize(next.x - current.x, next.y - current.y)
    if (dir.x !== 0 || dir.y !== 0) {
      nextDirection = dir
      break
    }
  }

  if (previousDirection && nextDirection) {
    const averagedDirection = normalize(
      previousDirection.x + nextDirection.x,
      previousDirection.y + nextDirection.y,
    )
    if (averagedDirection.x !== 0 || averagedDirection.y !== 0) {
      return averagedDirection
    }
    return previousDirection
  }

  return previousDirection ?? nextDirection ?? { x: 1, y: 0 }
}

function normalize(x: number, y: number): { x: number; y: number } {
  const length = Math.hypot(x, y)
  if (length <= Number.EPSILON) return { x: 0, y: 0 }
  return { x: x / length, y: y / length }
}
