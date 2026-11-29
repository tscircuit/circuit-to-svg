import { expect, test } from "bun:test"
import {
  convertCircuitJsonToAssemblySvg,
  convertCircuitJsonToPinoutSvg,
} from "lib/index"

const holeAndPlatedHoleCircuitJson: any[] = [
  {
    type: "pcb_board",
    pcb_board_id: "pcb_board_0",
    center: { x: 0, y: 0 },
    width: 30,
    height: 20,
    thickness: 1.6,
    num_layers: 2,
    material: "fr4",
  },
  // Horizontal + rotated pill plated hole
  {
    type: "pcb_plated_hole",
    pcb_plated_hole_id: "ph_horizontal_pill",
    shape: "pill",
    x: -10,
    y: 5,
    outer_width: 3.2,
    outer_height: 1.6,
    hole_width: 2.2,
    hole_height: 0.8,
    ccw_rotation: 30,
    layers: ["top", "bottom"],
  },
  // Rotated oval plated hole
  {
    type: "pcb_plated_hole",
    pcb_plated_hole_id: "ph_oval",
    shape: "oval",
    x: -4,
    y: 5,
    outer_width: 3,
    outer_height: 1.6,
    hole_width: 1.8,
    hole_height: 0.8,
    ccw_rotation: 45,
    layers: ["top", "bottom"],
  },
  // circular_hole_with_rect_pad with omitted hole_offset_x/y + rotation + border radius
  {
    type: "pcb_plated_hole",
    pcb_plated_hole_id: "ph_rect_no_offset",
    shape: "circular_hole_with_rect_pad",
    x: 2,
    y: 5,
    hole_diameter: 1,
    rect_pad_width: 2.8,
    rect_pad_height: 1.8,
    rect_border_radius: 0.3,
    rect_ccw_rotation: 25,
    layers: ["top", "bottom"],
  },
  // hole_with_polygon_pad with pill drill + rotation + offset
  {
    type: "pcb_plated_hole",
    pcb_plated_hole_id: "ph_polygon_pad",
    shape: "hole_with_polygon_pad",
    hole_shape: "pill",
    x: 9,
    y: 5,
    hole_width: 1.6,
    hole_height: 0.8,
    hole_offset_x: 0.4,
    hole_offset_y: -0.2,
    ccw_rotation: 60,
    pad_outline: [
      { x: -1.5, y: -1 },
      { x: 1.8, y: -1 },
      { x: 1.8, y: 1 },
      { x: -1.5, y: 1 },
    ],
    layers: ["top", "bottom"],
  },
  // Non-plated holes: rect, pill, rotated_pill, rotated oval, rotated square
  {
    type: "pcb_hole",
    pcb_hole_id: "h_rect",
    hole_shape: "rect",
    x: -10,
    y: -5,
    hole_width: 2.4,
    hole_height: 1.2,
    ccw_rotation: 15,
  },
  {
    type: "pcb_hole",
    pcb_hole_id: "h_pill",
    hole_shape: "pill",
    x: -4,
    y: -5,
    hole_width: 2.6,
    hole_height: 1.2,
  },
  {
    type: "pcb_hole",
    pcb_hole_id: "h_rotated_pill",
    hole_shape: "rotated_pill",
    x: 2,
    y: -5,
    hole_width: 2.6,
    hole_height: 1.2,
    ccw_rotation: 40,
  },
  {
    type: "pcb_hole",
    pcb_hole_id: "h_rotated_oval",
    hole_shape: "oval",
    x: 7,
    y: -5,
    hole_width: 2.4,
    hole_height: 1.2,
    ccw_rotation: 35,
  },
  {
    type: "pcb_hole",
    pcb_hole_id: "h_rotated_square",
    hole_shape: "square",
    x: 11,
    y: -5,
    hole_diameter: 1.6,
    ccw_rotation: 45,
  },
]

test("renders horizontal/rotated pill, oval, polygon-pad, and non-circular holes in assembly SVG without NaN", () => {
  const svg = convertCircuitJsonToAssemblySvg(holeAndPlatedHoleCircuitJson)

  expect(svg).not.toContain("NaN")
  expect(svg).toContain('class="assembly-hole-outer"')
  expect(svg).toContain('class="assembly-hole-outer-pad"')
  expect(svg).toContain('class="assembly-hole-inner"')
  expect(svg).toContain("<polygon")
  expect(svg).toContain("<ellipse")
  expect(svg).toContain("rotate(-30)")
  expect(svg).toContain("rotate(-45)")
  expect(svg).toContain("rotate(-25)")
  expect(svg).toContain("rotate(-60 ")
  expect(svg).toContain("rotate(-40)")

  const assemblyHoleMatches = svg.match(/class="assembly-hole"/g) ?? []
  expect(assemblyHoleMatches).toHaveLength(5)
})

test("renders horizontal/rotated pill, oval, polygon-pad, rect-pad offsets/rotations, and non-circular holes in pinout SVG", () => {
  const svg = convertCircuitJsonToPinoutSvg(holeAndPlatedHoleCircuitJson)

  expect(svg).not.toContain("NaN")
  expect(svg).toContain('class="pinout-hole-outer"')
  expect(svg).toContain('class="pinout-hole-outer-pad"')
  expect(svg).toContain('class="pinout-hole-inner"')
  expect(svg).toContain("<polygon")
  expect(svg).toContain("<ellipse")
  expect(svg).toContain("rotate(-30)")
  expect(svg).toContain("rotate(-45)")
  expect(svg).toContain("rotate(-25)")
  expect(svg).toContain("rotate(-60 ")
  expect(svg).toContain("rotate(-40)")

  const pinoutHoleMatches = svg.match(/class="pinout-hole"/g) ?? []
  expect(pinoutHoleMatches).toHaveLength(5)
})
