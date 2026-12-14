import { expect, test } from "bun:test"
import type { AnyCircuitElement } from "circuit-json"
import { convertCircuitJsonToAssemblySvg } from "lib"

test("assembly SVG renders horizontal and rotated pill plated holes without negative vertical segments", () => {
  const circuitJson: AnyCircuitElement[] = [
    {
      type: "pcb_board",
      pcb_board_id: "board_1",
      center: { x: 0, y: 0 },
      width: 20,
      height: 10,
      thickness: 1.6,
      num_layers: 2,
      material: "fr4",
    },
    {
      type: "pcb_plated_hole",
      pcb_plated_hole_id: "pill_horiz",
      shape: "pill",
      x: -3,
      y: 0,
      outer_width: 4,
      outer_height: 1.6,
      hole_width: 3,
      hole_height: 0.8,
      ccw_rotation: 30,
      layers: ["top", "bottom"],
    },
  ]

  const svg = convertCircuitJsonToAssemblySvg(circuitJson)
  expect(svg).not.toContain("NaN")
  // Horizontal pill should use horizontal straight segments (`h`), not negative `v-`
  expect(svg).toMatch(/class="assembly-hole-outer"[^>]*d="M[^"]* h\d/)
  expect(svg).toMatch(/class="assembly-hole-inner"[^>]*d="M[^"]* h\d/)
  expect(svg).toContain("rotate(-30 ")
})

test("assembly SVG defaults omitted hole_offset_x/hole_offset_y to 0 on circular_hole_with_rect_pad", () => {
  const circuitJson: AnyCircuitElement[] = [
    {
      type: "pcb_board",
      pcb_board_id: "board_1",
      center: { x: 0, y: 0 },
      width: 15,
      height: 10,
      thickness: 1.6,
      num_layers: 2,
      material: "fr4",
    },
    {
      type: "pcb_plated_hole",
      pcb_plated_hole_id: "rect_pad_hole",
      shape: "circular_hole_with_rect_pad",
      x: 2,
      y: 1,
      hole_diameter: 1,
      rect_pad_width: 3,
      rect_pad_height: 2,
      layers: ["top", "bottom"],
    } as AnyCircuitElement,
  ]

  const svg = convertCircuitJsonToAssemblySvg(circuitJson)
  expect(svg).not.toContain("NaN")
  expect(svg).toContain('class="assembly-hole-outer-pad"')
  expect(svg).toMatch(
    /class="assembly-hole-inner"[^>]*cx="[\d.]+"[^>]*cy="[\d.]+"/,
  )
})
