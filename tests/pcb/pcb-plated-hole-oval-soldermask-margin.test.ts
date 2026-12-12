import { expect, test } from "bun:test"
import type { AnyCircuitElement } from "circuit-json"
import { convertCircuitJsonToPcbSvg } from "lib/index"

test("oval plated holes draw their soldermask margin like pill holes", () => {
  const oval = {
    type: "pcb_plated_hole" as const,
    shape: "oval" as const,
    outer_width: 3,
    outer_height: 1.5,
    hole_width: 2,
    hole_height: 1,
    ccw_rotation: 45,
    layers: ["top" as const, "bottom" as const],
    is_covered_with_solder_mask: true,
  }
  const circuitJson: AnyCircuitElement[] = [
    {
      type: "pcb_board",
      pcb_board_id: "board_1",
      center: { x: 0, y: 0 },
      width: 14,
      height: 8,
      thickness: 1.6,
      num_layers: 2,
      material: "fr4",
    },
    {
      ...oval,
      pcb_plated_hole_id: "positive",
      x: -3,
      y: 0,
      soldermask_margin: 0.3,
    },
    {
      ...oval,
      pcb_plated_hole_id: "negative",
      x: 3,
      y: 0,
      soldermask_margin: -0.2,
    },
  ]

  const svg = convertCircuitJsonToPcbSvg(circuitJson, { showSolderMask: true })

  expect(svg).toContain('class="pcb-soldermask-cutout"')
  expect(svg).toContain('class="pcb-hole-outer-covered"')
  expect(svg).toContain('class="pcb-hole-outer-exposed"')
  expect(svg).toMatchSvgSnapshot(import.meta.path)
})
