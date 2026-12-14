import { expect, test } from "bun:test"
import type { AnyCircuitElement } from "circuit-json"
import { convertCircuitJsonToAssemblySvg } from "lib"

test("assembly SVG renders rect, pill, and rotated_pill non-plated holes", () => {
  const circuitJson: AnyCircuitElement[] = [
    {
      type: "pcb_board",
      pcb_board_id: "board_1",
      center: { x: 0, y: 0 },
      width: 24,
      height: 12,
      thickness: 1.6,
      num_layers: 2,
      material: "fr4",
    },
    {
      type: "pcb_hole",
      pcb_hole_id: "hole_rect",
      hole_shape: "rect",
      x: -6,
      y: 0,
      hole_width: 3,
      hole_height: 1.5,
    },
    {
      type: "pcb_hole",
      pcb_hole_id: "hole_pill",
      hole_shape: "pill",
      x: 0,
      y: 0,
      hole_width: 4,
      hole_height: 1.2,
    },
    {
      type: "pcb_hole",
      pcb_hole_id: "hole_rot_pill",
      hole_shape: "rotated_pill",
      x: 6,
      y: 0,
      hole_width: 4,
      hole_height: 1.2,
      ccw_rotation: 45,
    },
  ]

  const svg = convertCircuitJsonToAssemblySvg(circuitJson)
  expect(svg).not.toContain("NaN")

  const holeMatches = svg.match(/class="assembly-hole"/g) ?? []
  expect(holeMatches).toHaveLength(3)
  expect(svg).toContain("rotate(-45)")
})
