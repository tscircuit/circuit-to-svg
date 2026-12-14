import { test, expect } from "bun:test"
import type { AnyCircuitElement } from "circuit-json"
import { convertCircuitJsonToPcbSvg } from "lib"
import { getComprehensivePcbBounds } from "lib/pcb/get-pcb-bounds-from-circuit-json"

// A wide silkscreen oval rotated 90deg. The renderer rotates the ellipse, but
// getComprehensivePcbBounds measured the un-rotated radii, so the exported
// bounds were too small on the rotated axis and the oval got clipped.
const wideRotatedOval: AnyCircuitElement[] = [
  {
    type: "pcb_silkscreen_oval",
    layer: "top",
    pcb_component_id: "pcb_component_0",
    pcb_silkscreen_oval_id: "oval_wide_90",
    center: { x: 0, y: 0 },
    radius_x: 4,
    radius_y: 1,
    ccw_rotation: 90,
  },
]

test("getComprehensivePcbBounds accounts for a rotated pcb_silkscreen_oval", () => {
  const bounds = getComprehensivePcbBounds(wideRotatedOval)
  expect(bounds.minX).toBeCloseTo(-1, 6)
  expect(bounds.maxX).toBeCloseTo(1, 6)
  expect(bounds.minY).toBeCloseTo(-4, 6)
  expect(bounds.maxY).toBeCloseTo(4, 6)
})

test("getComprehensivePcbBounds measures a 45deg silkscreen oval exactly", () => {
  const bounds = getComprehensivePcbBounds([
    { ...wideRotatedOval[0]!, ccw_rotation: 45 } as AnyCircuitElement,
  ])
  // sqrt(4^2 * 0.5 + 1^2 * 0.5) = sqrt(8.5) on both axes
  expect(bounds.maxX).toBeCloseTo(Math.sqrt(8.5), 6)
  expect(bounds.maxY).toBeCloseTo(Math.sqrt(8.5), 6)
})

test("wide rotated silkscreen oval is not clipped by the svg viewport", () => {
  const svg = convertCircuitJsonToPcbSvg(wideRotatedOval)
  expect(svg).toMatchSvgSnapshot(import.meta.path)
})
