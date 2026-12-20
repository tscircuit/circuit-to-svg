import type { Matrix } from "transformation-matrix"

// 0.02mm -> 2px
export const getSchStrokeSize = (transform: Matrix) => {
  return Math.hypot(transform.a, transform.b) * 0.02
}
