import { expect, test } from "bun:test"
import type { AnyCircuitElement } from "circuit-json"
import { convertCircuitJsonToPcbSvg } from "lib"
import { parseSync } from "svgson"

const circuitJson: AnyCircuitElement[] = [
  {
    type: "pcb_board",
    pcb_board_id: "board_rotated_pill_hole_mask",
    center: { x: 0, y: 0 },
    width: 28,
    height: 16,
    thickness: 1.6,
    num_layers: 2,
    material: "fr4",
  },
  // Positive soldermask margin on a rotated pill hole (horizontal)
  {
    type: "pcb_hole",
    pcb_hole_id: "rotated_pill_positive_margin",
    hole_shape: "rotated_pill",
    x: -7,
    y: 3,
    hole_width: 4,
    hole_height: 1.5,
    ccw_rotation: 35,
    is_covered_with_solder_mask: true,
    soldermask_margin: 0.3,
  },
  // Negative soldermask margin (partial ring) on a rotated pill hole
  {
    type: "pcb_hole",
    pcb_hole_id: "rotated_pill_negative_margin",
    hole_shape: "rotated_pill",
    x: 0,
    y: 3,
    hole_width: 4,
    hole_height: 1.5,
    ccw_rotation: -30,
    is_covered_with_solder_mask: true,
    soldermask_margin: -0.25,
  },
  // Fully contracted negative soldermask margin on a rotated pill hole
  {
    type: "pcb_hole",
    pcb_hole_id: "rotated_pill_fully_covered",
    hole_shape: "rotated_pill",
    x: 7,
    y: 3,
    hole_width: 4,
    hole_height: 1.5,
    ccw_rotation: 45,
    is_covered_with_solder_mask: true,
    soldermask_margin: -0.9,
  },
  // Fully contracted negative soldermask margin on circle, square, rect, oval, pill holes
  {
    type: "pcb_hole",
    pcb_hole_id: "circle_fully_covered",
    hole_shape: "circle",
    x: -9,
    y: -3.5,
    hole_diameter: 2,
    is_covered_with_solder_mask: true,
    soldermask_margin: -1.2,
  },
  {
    type: "pcb_hole",
    pcb_hole_id: "square_fully_covered",
    hole_shape: "square",
    x: -4.5,
    y: -3.5,
    hole_diameter: 2,
    is_covered_with_solder_mask: true,
    soldermask_margin: -1.2,
  },
  {
    type: "pcb_hole",
    pcb_hole_id: "rect_fully_covered",
    hole_shape: "rect",
    x: 0,
    y: -3.5,
    hole_width: 3,
    hole_height: 1.8,
    is_covered_with_solder_mask: true,
    soldermask_margin: -1.0,
  },
  {
    type: "pcb_hole",
    pcb_hole_id: "oval_fully_covered",
    hole_shape: "oval",
    x: 4.5,
    y: -3.5,
    hole_width: 3,
    hole_height: 1.8,
    is_covered_with_solder_mask: true,
    soldermask_margin: -1.0,
  },
  {
    type: "pcb_hole",
    pcb_hole_id: "pill_fully_covered",
    hole_shape: "pill",
    x: 9,
    y: -3.5,
    hole_width: 3,
    hole_height: 1.5,
    is_covered_with_solder_mask: true,
    soldermask_margin: -0.9,
  },
]

test("rotated_pill pcb_hole soldermask cutout keeps transform, bottom color, and non-negative contracted openings", () => {
  const topSvg = convertCircuitJsonToPcbSvg(circuitJson, {
    showSolderMask: true,
  })
  const topRoot = parseSync(topSvg)

  const cutout = topRoot.children.find(
    (el) => el.attributes.class === "pcb-soldermask-cutout",
  )
  const hole = topRoot.children.find((el) => el.attributes.class === "pcb-hole")
  expect(cutout).toBeDefined()
  expect(hole).toBeDefined()
  expect(cutout!.attributes.transform).toBe(hole!.attributes.transform)
  expect(cutout!.attributes.transform).toContain("rotate(-35)")

  // Only the partial negative-margin rotated pill should emit pcb-hole-exposed;
  // fully contracted holes must not emit negative radii or dimensions.
  const exposedElements = topRoot.children.filter(
    (el) => el.attributes.class === "pcb-hole-exposed",
  )
  expect(exposedElements).toHaveLength(1)
  expect(exposedElements[0]!.attributes.transform).toContain("rotate(30)")

  // Bottom-layer view must use bottom soldermask color for covered holes.
  const customBottomSoldermask = "#1a2b5c"
  const bottomSvg = convertCircuitJsonToPcbSvg(circuitJson, {
    layer: "bottom",
    showSolderMask: true,
    colorOverrides: {
      soldermask: {
        top: "#0c3721",
        bottom: customBottomSoldermask,
      },
    },
  })
  const bottomRoot = parseSync(bottomSvg)
  const bottomCovered = bottomRoot.children.filter(
    (el) => el.attributes.class === "pcb-hole-covered",
  )
  expect(bottomCovered.length).toBeGreaterThan(0)
  for (const el of bottomCovered) {
    expect(el.attributes.fill).toBe(customBottomSoldermask)
  }

  expect(topSvg).toMatchSvgSnapshot(
    import.meta.path,
    "pcb-hole-rotated-pill-soldermask-margin-top",
  )
  expect(bottomSvg).toMatchSvgSnapshot(
    import.meta.path,
    "pcb-hole-rotated-pill-soldermask-margin-bottom",
  )
})
