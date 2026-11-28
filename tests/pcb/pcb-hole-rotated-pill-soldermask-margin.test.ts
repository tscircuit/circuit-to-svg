import { expect, test } from "bun:test"
import type { AnyCircuitElement } from "circuit-json"
import { convertCircuitJsonToPcbSvg } from "lib"
import { parseSync } from "svgson"

test("rotated_pill pcb_hole with positive soldermask_margin transforms soldermask cutout with hole", () => {
  const circuitJson: AnyCircuitElement[] = [
    {
      type: "pcb_board",
      pcb_board_id: "board_1",
      center: { x: 0, y: 0 },
      width: 12,
      height: 12,
      thickness: 1.6,
      num_layers: 2,
      material: "fr4",
    },
    {
      type: "pcb_hole",
      pcb_hole_id: "hole_rp_pos",
      hole_shape: "rotated_pill",
      x: 3,
      y: -2,
      hole_width: 3,
      hole_height: 1.2,
      ccw_rotation: 35,
      is_covered_with_solder_mask: true,
      soldermask_margin: 0.25,
    },
  ]

  const svg = convertCircuitJsonToPcbSvg(circuitJson, {
    showSolderMask: true,
  })
  const parsed = parseSync(svg)
  const holeNode = parsed.children.find(
    (node) => node.attributes["data-type"] === "pcb_hole",
  )
  const maskOpeningNode = parsed.children.find(
    (node) => node.attributes["data-type"] === "pcb_soldermask_opening",
  )

  expect(holeNode).toBeDefined()
  expect(maskOpeningNode).toBeDefined()
  expect(maskOpeningNode?.attributes.transform).toBe(
    holeNode?.attributes.transform,
  )
  expect(maskOpeningNode?.attributes.transform).toContain("rotate(-35)")
  expect(svg).toMatchSvgSnapshot(import.meta.path)
})
