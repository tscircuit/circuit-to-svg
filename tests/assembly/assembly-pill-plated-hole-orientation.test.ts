import { expect, test } from "bun:test"
import { convertCircuitJsonToAssemblySvg } from "lib"

test("assembly renders vertical, horizontal, square, and rotated pill plated holes", () => {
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
        type: "pcb_plated_hole",
        pcb_plated_hole_id: "pill_vertical",
        shape: "pill",
        x: -7,
        y: 0,
        outer_width: 2.4,
        outer_height: 4.8,
        hole_width: 1.2,
        hole_height: 3.2,
        layers: ["top", "bottom"],
      },
      {
        type: "pcb_plated_hole",
        pcb_plated_hole_id: "pill_horizontal",
        shape: "pill",
        x: 0,
        y: 2.5,
        outer_width: 5.0,
        outer_height: 2.4,
        hole_width: 3.4,
        hole_height: 1.2,
        layers: ["top", "bottom"],
      },
      {
        type: "pcb_plated_hole",
        pcb_plated_hole_id: "pill_rotated_45",
        shape: "pill",
        x: 7,
        y: 0,
        outer_width: 5.0,
        outer_height: 2.4,
        hole_width: 3.4,
        hole_height: 1.2,
        ccw_rotation: 45,
        layers: ["top", "bottom"],
      },
      {
        type: "pcb_plated_hole",
        pcb_plated_hole_id: "pill_square",
        shape: "pill",
        x: 0,
        y: -3,
        outer_width: 2.4,
        outer_height: 2.4,
        hole_width: 1.2,
        hole_height: 1.2,
        layers: ["top", "bottom"],
      },
    ] as any,
    {},
  )

  expect(svg).not.toContain("v--")
  expect(svg).toContain("rotate(-45)")
  expect(svg).toMatchSvgSnapshot(import.meta.path)
})
