import { expect, test } from "bun:test"
import { parseSync } from "svgson"
import { convertCircuitJsonToAssemblySvg } from "lib"

test("renders rotated_pill SMT pads and honors corner_radius on rect and rotated_rect pads in assembly SVGs", () => {
  const svg = convertCircuitJsonToAssemblySvg([
    {
      type: "pcb_board",
      pcb_board_id: "board_1",
      center: { x: 0, y: 0 },
      width: 20,
      height: 12,
      material: "fr4",
      num_layers: 2,
      thickness: 1.6,
    },
    {
      type: "pcb_smtpad",
      pcb_smtpad_id: "pad_rotated_pill",
      shape: "rotated_pill",
      x: -5,
      y: 0,
      width: 2.4,
      height: 1.0,
      radius: 0.5,
      ccw_rotation: 45,
      layer: "top",
    },
    {
      type: "pcb_smtpad",
      pcb_smtpad_id: "pad_rect_corner",
      shape: "rect",
      x: 0,
      y: 0,
      width: 2.0,
      height: 1.2,
      corner_radius: 0.3,
      layer: "top",
    },
    {
      type: "pcb_smtpad",
      pcb_smtpad_id: "pad_rotated_rect_corner",
      shape: "rotated_rect",
      x: 5,
      y: 0,
      width: 2.0,
      height: 1.2,
      corner_radius: 0.25,
      ccw_rotation: 30,
      layer: "top",
    },
  ] as any)

  expect(svg).not.toContain("NaN")
  const parsed = parseSync(svg)
  const pads = parsed.children.filter(
    (node) => node.attributes?.class === "assembly-pad",
  )
  expect(pads).toHaveLength(3)

  const rotatedPill = pads[0]!
  expect(rotatedPill.attributes.rx).toBeDefined()
  expect(Number(rotatedPill.attributes.rx)).toBeGreaterThan(0)
  expect(rotatedPill.attributes.transform).toContain("rotate(-45)")

  const rectCorner = pads[1]!
  expect(Number(rectCorner.attributes.rx)).toBeGreaterThan(0)
  expect(rectCorner.attributes.rx).toBe(rectCorner.attributes.ry)

  const rotatedRectCorner = pads[2]!
  expect(Number(rotatedRectCorner.attributes.rx)).toBeGreaterThan(0)
  expect(rotatedRectCorner.attributes.transform).toContain("rotate(-30)")
})

test("computes finite assembly SVG bounds for standalone footprints and outline boards without width/height", () => {
  const standaloneFootprintSvg = convertCircuitJsonToAssemblySvg([
    {
      type: "pcb_smtpad",
      pcb_smtpad_id: "pad_1",
      shape: "rotated_pill",
      x: -1.27,
      y: 0,
      width: 1.6,
      height: 0.6,
      radius: 0.3,
      ccw_rotation: 90,
      layer: "top",
    },
    {
      type: "pcb_smtpad",
      pcb_smtpad_id: "pad_2",
      shape: "rotated_pill",
      x: 1.27,
      y: 0,
      width: 1.6,
      height: 0.6,
      radius: 0.3,
      ccw_rotation: 90,
      layer: "top",
    },
  ] as any)

  expect(standaloneFootprintSvg).not.toContain("NaN")
  expect(standaloneFootprintSvg).not.toContain("Infinity")
  const standaloneParsed = parseSync(standaloneFootprintSvg)
  const standalonePads = standaloneParsed.children.filter(
    (node) => node.attributes?.class === "assembly-pad",
  )
  expect(standalonePads).toHaveLength(2)

  const outlineBoardSvg = convertCircuitJsonToAssemblySvg([
    {
      type: "pcb_board",
      pcb_board_id: "board_outline_only",
      outline: [
        { x: -10, y: -5 },
        { x: 10, y: -5 },
        { x: 10, y: 5 },
        { x: -10, y: 5 },
      ],
      material: "fr4",
      num_layers: 2,
      thickness: 1.6,
    },
    {
      type: "pcb_smtpad",
      pcb_smtpad_id: "pad_center",
      shape: "rect",
      x: 0,
      y: 0,
      width: 2,
      height: 1,
      corner_radius: 0.2,
      layer: "top",
    },
  ] as any)

  expect(outlineBoardSvg).not.toContain("NaN")
  expect(outlineBoardSvg).not.toContain("Infinity")
})
