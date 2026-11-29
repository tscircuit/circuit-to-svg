import { expect, test } from "bun:test"
import { cju } from "@tscircuit/circuit-json-util"
import type { CircuitJson } from "circuit-json"
import { parseSync } from "svgson"
import { convertCircuitJsonToPinoutSvg } from "../../lib"

test("renders rotated_pill and rounded rect SMT pads in pinout SVG", () => {
  const circuitJson: CircuitJson = [
    {
      type: "pcb_board",
      pcb_board_id: "board_0",
      center: { x: 0, y: 0 },
      width: 10,
      height: 10,
      thickness: 1.6,
      num_layers: 2,
      material: "fr4",
    },
    {
      type: "pcb_smtpad",
      pcb_smtpad_id: "pad_rotated_pill",
      shape: "rotated_pill",
      x: 2,
      y: 3,
      width: 2.4,
      height: 1,
      radius: 0.5,
      ccw_rotation: 35,
      layer: "top",
    },
    {
      type: "pcb_smtpad",
      pcb_smtpad_id: "pad_rounded_rect",
      shape: "rect",
      x: -2,
      y: 1,
      width: 2,
      height: 1.2,
      corner_radius: 0.25,
      layer: "top",
    },
    {
      type: "pcb_smtpad",
      pcb_smtpad_id: "pad_rounded_rotated_rect",
      shape: "rotated_rect",
      x: 0,
      y: -1,
      width: 1.8,
      height: 1,
      rect_border_radius: 0.2,
      ccw_rotation: 45,
      layer: "bottom",
    },
  ]

  expect(cju(circuitJson).pcb_smtpad.list()).toHaveLength(3)

  const parsedSvg = parseSync(convertCircuitJsonToPinoutSvg(circuitJson))
  const padNodes = parsedSvg.children.filter(
    (node) => node.attributes.class === "pinout-pad",
  )

  expect(padNodes).toHaveLength(3)

  const [rotatedPillNode, roundedRectNode, roundedRotatedRectNode] = padNodes
  expect(rotatedPillNode?.attributes.transform).toContain("rotate(-35)")
  expect(Number(rotatedPillNode?.attributes.rx)).toBeCloseTo(
    Number(rotatedPillNode?.attributes.width) * (0.5 / 2.4),
    5,
  )
  expect(rotatedPillNode?.attributes.rx).toBe(rotatedPillNode?.attributes.ry)

  expect(Number(roundedRectNode?.attributes.rx)).toBeCloseTo(
    Number(roundedRectNode?.attributes.width) * (0.25 / 2),
    5,
  )
  expect(roundedRectNode?.attributes.rx).toBe(roundedRectNode?.attributes.ry)

  expect(roundedRotatedRectNode?.attributes.transform).toContain("rotate(-45)")
  expect(Number(roundedRotatedRectNode?.attributes.rx)).toBeCloseTo(
    Number(roundedRotatedRectNode?.attributes.width) * (0.2 / 1.8),
    5,
  )
})

