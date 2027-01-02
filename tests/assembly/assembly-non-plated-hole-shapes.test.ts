import { expect, test } from "bun:test"
import { convertCircuitJsonToAssemblySvg } from "lib"

test("assembly renders rect, pill, and rotated_pill non-plated holes", () => {
  const svg = convertCircuitJsonToAssemblySvg(
    [
      {
        type: "pcb_board",
        pcb_board_id: "pcb_board_0",
        center: { x: 0, y: 0 },
        width: 26,
        height: 14,
        thickness: 1.6,
        num_layers: 2,
        material: "fr4",
      },
      {
        type: "pcb_hole",
        pcb_hole_id: "h_circle",
        hole_shape: "circle",
        x: -9,
        y: 3,
        hole_diameter: 2,
      },
      {
        type: "pcb_hole",
        pcb_hole_id: "h_rect",
        hole_shape: "rect",
        x: -3,
        y: 3,
        hole_width: 3.5,
        hole_height: 1.8,
      },
      {
        type: "pcb_hole",
        pcb_hole_id: "h_pill_h",
        hole_shape: "pill",
        x: 3.5,
        y: 3,
        hole_width: 4.0,
        hole_height: 1.6,
      },
      {
        type: "pcb_hole",
        pcb_hole_id: "h_pill_v",
        hole_shape: "pill",
        x: 9.5,
        y: 3,
        hole_width: 1.6,
        hole_height: 4.0,
      },
      {
        type: "pcb_hole",
        pcb_hole_id: "h_oval",
        hole_shape: "oval",
        x: -9,
        y: -3,
        hole_width: 3.2,
        hole_height: 1.8,
      },
      {
        type: "pcb_hole",
        pcb_hole_id: "h_pill_sq",
        hole_shape: "pill",
        x: -3,
        y: -3,
        hole_width: 2.0,
        hole_height: 2.0,
      },
      {
        type: "pcb_hole",
        pcb_hole_id: "h_rot_pill_h",
        hole_shape: "rotated_pill",
        x: 3.5,
        y: -3,
        hole_width: 4.0,
        hole_height: 1.6,
        ccw_rotation: 45,
      },
      {
        type: "pcb_hole",
        pcb_hole_id: "h_rot_pill_v",
        hole_shape: "rotated_pill",
        x: 9.5,
        y: -3,
        hole_width: 1.6,
        hole_height: 4.0,
        ccw_rotation: 30,
      },
    ] as any,
    {},
  )

  expect(svg.match(/class="assembly-hole"/g)).toHaveLength(8)
  expect(svg).toContain("rotate(-45)")
  expect(svg).toContain("rotate(-30)")
  expect(svg).toMatchSvgSnapshot(import.meta.path)
})
