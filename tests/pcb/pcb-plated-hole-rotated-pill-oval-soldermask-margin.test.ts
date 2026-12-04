import { expect, test } from "bun:test"
import { Resvg } from "@resvg/resvg-js"
import type { AnyCircuitElement } from "circuit-json"
import { convertCircuitJsonToPcbSvg } from "lib"
import { parseSync } from "svgson"

const circuitJson: AnyCircuitElement[] = [
  {
    type: "pcb_board",
    pcb_board_id: "board_rotated_pill_oval_mask",
    center: { x: 0, y: 0 },
    width: 24,
    height: 16,
    thickness: 1.6,
    num_layers: 2,
    material: "fr4",
  },
  {
    type: "pcb_plated_hole",
    pcb_plated_hole_id: "rotated_pill_pos_rounded",
    shape: "rotated_pill_hole_with_rect_pad",
    hole_shape: "rotated_pill",
    pad_shape: "rect",
    x: -7.5,
    y: 3.2,
    hole_width: 1.2,
    hole_height: 2.4,
    hole_ccw_rotation: 45,
    rect_pad_width: 3,
    rect_pad_height: 4.4,
    rect_border_radius: 0.4,
    rect_ccw_rotation: 30,
    hole_offset_x: 0,
    hole_offset_y: 0,
    is_covered_with_solder_mask: true,
    soldermask_margin: 0.35,
    layers: ["top", "bottom"],
  },
  {
    type: "pcb_plated_hole",
    pcb_plated_hole_id: "rotated_pill_pos_sharp",
    shape: "rotated_pill_hole_with_rect_pad",
    hole_shape: "rotated_pill",
    pad_shape: "rect",
    x: 0,
    y: 3.2,
    hole_width: 1.1,
    hole_height: 2.2,
    hole_ccw_rotation: 15,
    rect_pad_width: 2.8,
    rect_pad_height: 4.2,
    rect_ccw_rotation: -20,
    hole_offset_x: 0,
    hole_offset_y: 0,
    is_covered_with_solder_mask: true,
    soldermask_margin: 0.35,
    layers: ["top", "bottom"],
  },
  {
    type: "pcb_plated_hole",
    pcb_plated_hole_id: "oval_pos",
    shape: "oval",
    x: 7.5,
    y: 3.2,
    outer_width: 4.2,
    outer_height: 2.4,
    hole_width: 2.2,
    hole_height: 1.1,
    ccw_rotation: 25,
    is_covered_with_solder_mask: true,
    soldermask_margin: 0.35,
    layers: ["top", "bottom"],
  },
  {
    type: "pcb_plated_hole",
    pcb_plated_hole_id: "rotated_pill_neg",
    shape: "rotated_pill_hole_with_rect_pad",
    hole_shape: "rotated_pill",
    pad_shape: "rect",
    x: -7.5,
    y: -3.2,
    hole_width: 1.2,
    hole_height: 2.4,
    hole_ccw_rotation: 45,
    rect_pad_width: 3,
    rect_pad_height: 4.4,
    rect_border_radius: 0.4,
    rect_ccw_rotation: 30,
    hole_offset_x: 0,
    hole_offset_y: 0,
    is_covered_with_solder_mask: true,
    soldermask_margin: -0.3,
    layers: ["top", "bottom"],
  },
  {
    type: "pcb_plated_hole",
    pcb_plated_hole_id: "oval_no_mask",
    shape: "oval",
    x: 0,
    y: -3.2,
    outer_width: 4.2,
    outer_height: 2.4,
    hole_width: 2.2,
    hole_height: 1.1,
    ccw_rotation: 0,
    is_covered_with_solder_mask: false,
    layers: ["top", "bottom"],
  },
  {
    type: "pcb_plated_hole",
    pcb_plated_hole_id: "oval_neg",
    shape: "oval",
    x: 7.5,
    y: -3.2,
    outer_width: 4.2,
    outer_height: 2.4,
    hole_width: 2.2,
    hole_height: 1.1,
    ccw_rotation: 25,
    is_covered_with_solder_mask: true,
    soldermask_margin: -0.3,
    layers: ["top", "bottom"],
  },
  ...[
    { id: "lbl_1", x: -7.5, y: 6.9, text: "rot+pill +0.35" },
    { id: "lbl_2", x: 0, y: 6.9, text: "rot+pill sharp +0.35" },
    { id: "lbl_3", x: 7.5, y: 6.9, text: "oval +0.35" },
    { id: "lbl_4", x: -7.5, y: -6.9, text: "rot+pill -0.3" },
    { id: "lbl_5", x: 0, y: -6.9, text: "oval uncovered" },
    { id: "lbl_6", x: 7.5, y: -6.9, text: "oval -0.3" },
  ].map((label) => ({
    type: "pcb_silkscreen_text" as const,
    pcb_silkscreen_text_id: label.id,
    pcb_component_id: "comp_0",
    font: "tscircuit2024" as const,
    font_size: 0.45,
    layer: "top" as const,
    anchor_position: { x: label.x, y: label.y },
    anchor_alignment: "center" as const,
    text: label.text,
  })),
]

test("rotated_pill_hole_with_rect_pad and oval plated holes honor soldermask_margin", () => {
  const width = 780
  const height = 540
  const svg = convertCircuitJsonToPcbSvg(circuitJson, {
    showSolderMask: true,
    width,
    height,
  })

  const root = parseSync(svg)
  const platedHoles = root.children.filter(
    (node) => node.attributes["data-type"] === "pcb_plated_hole",
  )
  expect(platedHoles).toHaveLength(6)

  const [
    rotatedRoundedPos,
    rotatedSharpPos,
    ovalPos,
    rotatedNeg,
    ovalUncovered,
    ovalNeg,
  ] = platedHoles

  // Positive margin: substrate cutout first, then copper pad, then drill hole.
  for (const holeNode of [rotatedRoundedPos!, rotatedSharpPos!, ovalPos!]) {
    expect(holeNode.children.map((c) => c.attributes.class)).toEqual([
      "pcb-soldermask-cutout",
      holeNode === ovalPos ? "pcb-hole-outer" : "pcb-hole-outer-pad",
      "pcb-hole-inner",
    ])
    expect(holeNode.children[0]!.attributes["data-type"]).toBe(
      "pcb_soldermask_opening",
    )
  }

  expect(rotatedRoundedPos!.children[0]!.attributes.rx).toBe("22.5")
  expect(rotatedRoundedPos!.children[0]!.attributes.ry).toBe("22.5")
  expect(rotatedSharpPos!.children[0]!.attributes.rx).toBeUndefined()
  expect(rotatedSharpPos!.children[0]!.attributes.ry).toBeUndefined()

  expect(rotatedNeg!.children.map((c) => c.attributes.class)).toEqual([
    "pcb-hole-outer-covered",
    "pcb-hole-outer-exposed",
    "pcb-hole-inner",
  ])
  expect(ovalUncovered!.children.map((c) => c.attributes.class)).toEqual([
    "pcb-hole-outer",
    "pcb-hole-inner",
  ])
  expect(ovalNeg!.children.map((c) => c.attributes.class)).toEqual([
    "pcb-hole-outer-covered",
    "pcb-hole-outer-exposed",
    "pcb-hole-inner",
  ])

  // Verify rasterized pixels so positive-margin pads and drill holes are visible.
  const { pixels } = new Resvg(svg).render()
  const pixelAt = (wx: number, wy: number) => {
    const px = Math.round(390 + wx * 30)
    const py = Math.round(270 - wy * 30)
    const offset = (py * width + px) * 4
    return Array.from(pixels.subarray(offset, offset + 4))
  }

  const drillRgba = [255, 38, 226, 255]
  const copperRgba = [200, 52, 52, 255]
  const substrateRgba = [201, 162, 110, 255]
  const coveredPadRgba = [18, 82, 50, 255]

  // Drill hole centers must not be covered by soldermask.
  expect(pixelAt(-7.5, 3.2)).toEqual(drillRgba)
  expect(pixelAt(0, 3.2)).toEqual(drillRgba)
  expect(pixelAt(7.5, 3.2)).toEqual(drillRgba)

  // Copper pad + substrate opening ring for positive-margin rotated_pill_hole_with_rect_pad.
  const sin30 = Math.sin((30 * Math.PI) / 180)
  const cos30 = Math.cos((30 * Math.PI) / 180)
  expect(pixelAt(-7.5 - 1.7 * sin30, 3.2 + 1.7 * cos30)).toEqual(copperRgba)
  expect(pixelAt(-7.5 - 2.38 * sin30, 3.2 + 2.38 * cos30)).toEqual(
    substrateRgba,
  )

  // Copper pad + substrate opening ring for positive-margin rotated oval.
  const cos25 = Math.cos((25 * Math.PI) / 180)
  const sin25 = Math.sin((25 * Math.PI) / 180)
  expect(pixelAt(7.5 + 1.6 * cos25, 3.2 + 1.6 * sin25)).toEqual(copperRgba)
  expect(pixelAt(7.5 + 2.28 * cos25, 3.2 + 2.28 * sin25)).toEqual(substrateRgba)

  // Negative-margin oval exposes inner copper ring and covers outer edge.
  expect(pixelAt(7.5 + 1.5 * cos25, -3.2 + 1.5 * sin25)).toEqual(copperRgba)
  expect(pixelAt(7.5 + 1.95 * cos25, -3.2 + 1.95 * sin25)).toEqual(
    coveredPadRgba,
  )

  expect(svg).toMatchSvgSnapshot(import.meta.path)
})
