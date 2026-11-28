import { expect, test } from "bun:test"
import { convertCircuitJsonToAssemblySvg } from "../../lib"

test("assembly SVG renders rotated_pill SMT pads and honors corner_radius on rect pads", async () => {
  const svg = convertCircuitJsonToAssemblySvg([
    {
      type: "pcb_board",
      pcb_board_id: "board_1",
      center: { x: 0, y: 0 },
      width: 12,
      height: 8,
      thickness: 1.6,
      num_layers: 2,
      material: "fr4",
    },
    {
      type: "pcb_smtpad",
      pcb_smtpad_id: "pad_rotated_pill",
      shape: "rotated_pill",
      x: -3,
      y: 0,
      width: 2.4,
      height: 1.2,
      radius: 0.6,
      ccw_rotation: 45,
      layer: "top",
    },
    {
      type: "pcb_smtpad",
      pcb_smtpad_id: "pad_rounded_rect",
      shape: "rect",
      x: 0,
      y: 0,
      width: 2,
      height: 1.2,
      corner_radius: 0.3,
      layer: "top",
    },
    {
      type: "pcb_smtpad",
      pcb_smtpad_id: "pad_rounded_rotated_rect",
      shape: "rotated_rect",
      x: 3,
      y: 0,
      width: 2,
      height: 1.2,
      corner_radius: 0.25,
      ccw_rotation: 30,
      layer: "top",
    },
  ])

  const padMatches = svg.match(/<rect[^>]*class="assembly-pad"[^>]*>/g) ?? []
  expect(padMatches).toHaveLength(3)
  expect(svg).toContain("rotate(-45)")
  expect(svg).toContain("rotate(-30)")
  await expect(svg).toMatchSvgSnapshot(import.meta.path)
})
