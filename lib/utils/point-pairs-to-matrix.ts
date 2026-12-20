import { type Matrix, compose, scale, translate } from "transformation-matrix"

type Point = { x: number; y: number }

export function pointPairsToMatrix(
  a1: Point,
  a2: Point,
  b1: Point,
  b2: Point,
): Matrix {
  // Calculate scaling factors using the distances between points
  const originalDistance = Math.hypot(b1.x - a1.x, b1.y - a1.y)
  const transformedDistance = Math.hypot(b2.x - a2.x, b2.y - a2.y)

  const a =
    Number.isFinite(originalDistance) &&
    originalDistance > 0 &&
    Number.isFinite(transformedDistance)
      ? transformedDistance / originalDistance
      : 1

  // Scaling also moves the anchor. Translate its scaled position to A', so
  // symbols with non-native pin spacing remain attached to both traces.
  const tx = a2.x - a * a1.x
  const ty = a2.y - a * a1.y

  // Create and compose the transformations
  const translateMatrix = translate(tx, ty)
  const scaleMatrix = scale(a, a)

  return compose(translateMatrix, scaleMatrix)
}
