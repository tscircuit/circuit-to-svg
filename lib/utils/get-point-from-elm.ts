import type { Point } from "circuit-json"

const toFinitePoint = (
  point: Point | undefined,
): { x: number; y: number } | undefined => {
  if (
    point &&
    typeof point.x === "number" &&
    typeof point.y === "number" &&
    Number.isFinite(point.x) &&
    Number.isFinite(point.y)
  ) {
    return { x: point.x, y: point.y }
  }
  return undefined
}

export function getPointFromElm(
  elm: { anchor_position?: Point; center?: Point } | undefined,
): { x: number; y: number } | undefined {
  return toFinitePoint(elm?.anchor_position) ?? toFinitePoint(elm?.center)
}
