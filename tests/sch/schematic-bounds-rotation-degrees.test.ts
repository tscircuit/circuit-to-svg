import { expect, test } from "bun:test"
import type { AnyCircuitElement } from "circuit-json"
import { getSchematicBoundsFromCircuitJson } from "lib/sch/get-schematic-bounds-from-circuit-json"

test("schematic_rect rotation is converted from degrees to radians when computing bounds", () => {
  const rect90: AnyCircuitElement[] = [
    {
      type: "schematic_rect",
      schematic_rect_id: "rect1",
      center: { x: 0, y: 0 },
      width: 4,
      height: 2,
      rotation: 90,
      stroke_width: 0.05,
      color: "#000000",
      is_filled: false,
      is_dashed: false,
    },
  ]

  const bounds90 = getSchematicBoundsFromCircuitJson(rect90, 0.5)
  expect(bounds90.minX).toBeCloseTo(-1.5, 5)
  expect(bounds90.maxX).toBeCloseTo(1.5, 5)
  expect(bounds90.minY).toBeCloseTo(-2.5, 5)
  expect(bounds90.maxY).toBeCloseTo(2.5, 5)

  const rect45: AnyCircuitElement[] = [
    {
      type: "schematic_rect",
      schematic_rect_id: "rect2",
      center: { x: 0, y: 0 },
      width: 4,
      height: 2,
      rotation: 45,
      stroke_width: 0.05,
      color: "#000000",
      is_filled: false,
      is_dashed: false,
    },
  ]

  const halfExtent = (4 / 2) * Math.SQRT1_2 + (2 / 2) * Math.SQRT1_2
  const bounds45 = getSchematicBoundsFromCircuitJson(rect45, 0)
  expect(bounds45.minX).toBeCloseTo(-halfExtent, 5)
  expect(bounds45.maxX).toBeCloseTo(halfExtent, 5)
  expect(bounds45.minY).toBeCloseTo(-halfExtent, 5)
  expect(bounds45.maxY).toBeCloseTo(halfExtent, 5)
})

test("ordinary schematic_text rotation is converted from degrees to radians when computing bounds", () => {
  const text90: AnyCircuitElement[] = [
    {
      type: "schematic_text",
      schematic_text_id: "txt1",
      text: "ABCD",
      position: { x: 0, y: 0 },
      rotation: 90,
      font_size: 1,
      anchor: "center",
      color: "#000000",
    },
  ]

  // Width = 4 * fontSize, Height = 1 * fontSize; rotated 90 deg -> X spans height, Y spans width
  const bounds = getSchematicBoundsFromCircuitJson(text90, 0)
  expect(bounds.maxX - bounds.minX).toBeCloseTo(1, 5)
  expect(bounds.maxY - bounds.minY).toBeCloseTo(4, 5)
})
