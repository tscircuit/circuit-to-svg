import { expect, test } from "bun:test"
import type { AnyCircuitElement } from "circuit-json"
import { getPcbBoundsFromCircuitJson } from "lib/pcb/get-pcb-bounds-from-circuit-json"

test("pcb_fabrication_note_text defaults missing ccw_rotation to 0 degrees instead of 1 degree", () => {
  const withoutRotation: AnyCircuitElement[] = [
    {
      type: "pcb_fabrication_note_text",
      pcb_fabrication_note_text_id: "note_default",
      pcb_component_id: "comp_1",
      layer: "top",
      text: "A",
      anchor_position: { x: 0, y: 0 },
      anchor_alignment: "center",
      font: "tscircuit2024",
      font_size: 1,
    },
  ]

  const explicitZero: AnyCircuitElement[] = [
    {
      type: "pcb_fabrication_note_text",
      pcb_fabrication_note_text_id: "note_zero",
      pcb_component_id: "comp_1",
      layer: "top",
      text: "A",
      anchor_position: { x: 0, y: 0 },
      anchor_alignment: "center",
      font: "tscircuit2024",
      font_size: 1,
      ccw_rotation: 0,
    },
  ]

  const boundsDefault = getPcbBoundsFromCircuitJson(withoutRotation)
  const boundsZero = getPcbBoundsFromCircuitJson(explicitZero)

  expect(boundsDefault).toEqual(boundsZero)
  expect(boundsDefault.minX).toBeCloseTo(-0.3, 6)
  expect(boundsDefault.maxX).toBeCloseTo(0.3, 6)
  expect(boundsDefault.minY).toBeCloseTo(-0.5, 6)
  expect(boundsDefault.maxY).toBeCloseTo(0.5, 6)
})
