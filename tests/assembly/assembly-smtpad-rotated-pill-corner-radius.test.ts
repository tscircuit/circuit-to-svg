import { expect, test } from "bun:test"
import { convertCircuitJsonToAssemblySvg } from "lib"

test("assembly renders rotated_pill SMT pads and rect corner_radius", () => {
  const svg = convertCircuitJsonToAssemblySvg(
    [
      {
        type: "pcb_board",
        pcb_board_id: "pcb_board_0",
        center: { x: 0, y: 0 },
        width: 24,
        height: 14,
        thickness: 1.6,
        num_layers: 2,
        material: "fr4",
      },
      {
        type: "pcb_smtpad",
        pcb_smtpad_id: "pad_rect_cr",
        shape: "rect",
        layer: "top",
        x: -7,
        y: 3,
        width: 4.0,
        height: 2.2,
        corner_radius: 0.6,
      },
      {
        type: "pcb_smtpad",
        pcb_smtpad_id: "pad_rot_rect_cr",
        shape: "rotated_rect",
        layer: "top",
        x: 0,
        y: 3,
        width: 4.0,
        height: 2.2,
        corner_radius: 0.6,
        ccw_rotation: 30,
      },
      {
        type: "pcb_smtpad",
        pcb_smtpad_id: "pad_pill",
        shape: "pill",
        layer: "top",
        x: 7,
        y: 3,
        width: 4.0,
        height: 1.6,
        radius: 0.8,
      },
      {
        type: "pcb_smtpad",
        pcb_smtpad_id: "pad_rot_pill_45",
        shape: "rotated_pill",
        layer: "top",
        x: -4,
        y: -3,
        width: 4.0,
        height: 1.6,
        radius: 0.8,
        ccw_rotation: 45,
      },
      {
        type: "pcb_smtpad",
        pcb_smtpad_id: "pad_rot_pill_neg30",
        shape: "rotated_pill",
        layer: "top",
        x: 5,
        y: -3,
        width: 1.6,
        height: 4.0,
        radius: 0.8,
        ccw_rotation: -30,
      },
    ] as any,
    {},
  )

  expect(svg.match(/class="assembly-pad"/g)).toHaveLength(5)
  expect(svg.match(/\brx="/g)).toHaveLength(5)
  expect(svg).toContain("rotate(-45)")
  expect(svg).toContain("rotate(30)")
  expect(svg).toMatchSvgSnapshot(import.meta.path)
})
