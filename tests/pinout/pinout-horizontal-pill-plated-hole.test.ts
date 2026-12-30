import { expect, test } from "bun:test"
import type { AnyCircuitElement } from "circuit-json"
import { convertCircuitJsonToPinoutSvg } from "lib"

test("repro: horizontal and rotated pill plated holes produce invalid SVG paths in pinout view", () => {
  const soup: AnyCircuitElement[] = [
    {
      type: "pcb_board",
      pcb_board_id: "pcb_board_0",
      center: { x: 0, y: 0 },
      width: 18,
      height: 10,
      thickness: 1.6,
      num_layers: 2,
      material: "fr4",
    },
    {
      type: "source_port",
      source_port_id: "source_port_vert",
      name: "VERT",
    } as any,
    {
      type: "pcb_port",
      pcb_port_id: "pcb_port_vert",
      source_port_id: "source_port_vert",
      x: -5,
      y: 0,
      layers: ["top", "bottom"],
      is_board_pinout: true,
    } as any,
    {
      type: "pcb_plated_hole",
      pcb_plated_hole_id: "hole_vertical_pill",
      shape: "pill",
      x: -5,
      y: 0,
      outer_width: 2,
      outer_height: 4,
      hole_width: 1,
      hole_height: 2.5,
      layers: ["top", "bottom"],
      pcb_port_id: "pcb_port_vert",
    } as any,
    {
      type: "source_port",
      source_port_id: "source_port_horiz",
      name: "HORIZ",
    } as any,
    {
      type: "pcb_port",
      pcb_port_id: "pcb_port_horiz",
      source_port_id: "source_port_horiz",
      x: 0,
      y: 0,
      layers: ["top", "bottom"],
      is_board_pinout: true,
    } as any,
    {
      type: "pcb_plated_hole",
      pcb_plated_hole_id: "hole_horizontal_pill",
      shape: "pill",
      x: 0,
      y: 0,
      outer_width: 4,
      outer_height: 2,
      hole_width: 2.5,
      hole_height: 1,
      layers: ["top", "bottom"],
      pcb_port_id: "pcb_port_horiz",
    } as any,
    {
      type: "source_port",
      source_port_id: "source_port_rot",
      name: "ROT45",
    } as any,
    {
      type: "pcb_port",
      pcb_port_id: "pcb_port_rot",
      source_port_id: "source_port_rot",
      x: 5,
      y: 0,
      layers: ["top", "bottom"],
      is_board_pinout: true,
    } as any,
    {
      type: "pcb_plated_hole",
      pcb_plated_hole_id: "hole_rotated_pill",
      shape: "pill",
      x: 5,
      y: 0,
      outer_width: 4,
      outer_height: 2,
      hole_width: 2.5,
      hole_height: 1,
      ccw_rotation: 45,
      layers: ["top", "bottom"],
      pcb_port_id: "pcb_port_rot",
    } as any,
  ]

  const svg = convertCircuitJsonToPinoutSvg(soup)

  // Current bug: horizontal/rotated pills subtract width from height, producing
  // negative straightLength and invalid `v--...` SVG path commands, and drop ccw_rotation.
  expect(svg).toContain("v--")
  expect(svg).not.toContain("rotate(-45)")
  expect(svg).toMatchSvgSnapshot(import.meta.path)
})
