import { expect, test } from "bun:test"
import type { AnyCircuitElement } from "circuit-json"
import { convertCircuitJsonToPcbSvg } from "lib"
import { parseSync, type INode } from "svgson"

const circuitJson: AnyCircuitElement[] = [
  {
    type: "pcb_board",
    pcb_board_id: "board_rotated_pill_oval_soldermask",
    center: { x: 0, y: 0 },
    width: 30,
    height: 18,
    thickness: 1.6,
    num_layers: 2,
    material: "fr4",
  },
  {
    type: "pcb_plated_hole",
    pcb_plated_hole_id: "rotated_pill_rect_pad_pos",
    shape: "rotated_pill_hole_with_rect_pad",
    hole_shape: "rotated_pill",
    pad_shape: "rect",
    x: -9,
    y: 3,
    hole_width: 2.4,
    hole_height: 1.0,
    hole_ccw_rotation: 30,
    rect_pad_width: 4.0,
    rect_pad_height: 2.4,
    rect_border_radius: 0.3,
    rect_ccw_rotation: 30,
    hole_offset_x: 0,
    hole_offset_y: 0,
    is_covered_with_solder_mask: true,
    soldermask_margin: 0.3,
    layers: ["top", "bottom"],
  },
  {
    type: "pcb_hole",
    pcb_hole_id: "rotated_pill_hole_pos",
    hole_shape: "rotated_pill",
    x: -1,
    y: 3,
    hole_width: 4.0,
    hole_height: 1.8,
    ccw_rotation: 45,
    is_covered_with_solder_mask: true,
    soldermask_margin: 0.3,
  },
  {
    type: "pcb_plated_hole",
    pcb_plated_hole_id: "oval_plated_hole_pos",
    shape: "oval",
    x: 8,
    y: 3,
    outer_width: 4.4,
    outer_height: 2.4,
    hole_width: 2.8,
    hole_height: 1.2,
    ccw_rotation: 30,
    is_covered_with_solder_mask: true,
    soldermask_margin: 0.3,
    layers: ["top", "bottom"],
  },
  {
    type: "pcb_plated_hole",
    pcb_plated_hole_id: "oval_plated_hole_neg",
    shape: "oval",
    x: 8,
    y: -4,
    outer_width: 4.4,
    outer_height: 2.4,
    hole_width: 2.8,
    hole_height: 1.2,
    ccw_rotation: 30,
    is_covered_with_solder_mask: true,
    soldermask_margin: -0.25,
    layers: ["top", "bottom"],
  },
  {
    type: "pcb_silkscreen_text",
    pcb_silkscreen_text_id: "label_rot_pill_rect",
    text: "rot pill pad +0.3",
    anchor_position: { x: -9, y: 6.5 },
    layer: "top",
    anchor_alignment: "center",
    font: "tscircuit2024",
    font_size: 0.4,
    pcb_component_id: "pcb_component_1",
  },
  {
    type: "pcb_silkscreen_text",
    pcb_silkscreen_text_id: "label_rot_pill_hole",
    text: "rot pill hole +0.3",
    anchor_position: { x: -1, y: 6.5 },
    layer: "top",
    anchor_alignment: "center",
    font: "tscircuit2024",
    font_size: 0.4,
    pcb_component_id: "pcb_component_1",
  },
  {
    type: "pcb_silkscreen_text",
    pcb_silkscreen_text_id: "label_oval_pos",
    text: "oval +0.3",
    anchor_position: { x: 8, y: 6.5 },
    layer: "top",
    anchor_alignment: "center",
    font: "tscircuit2024",
    font_size: 0.4,
    pcb_component_id: "pcb_component_1",
  },
  {
    type: "pcb_silkscreen_text",
    pcb_silkscreen_text_id: "label_oval_neg",
    text: "oval -0.25",
    anchor_position: { x: 8, y: -7.2 },
    layer: "top",
    anchor_alignment: "center",
    font: "tscircuit2024",
    font_size: 0.4,
    pcb_component_id: "pcb_component_1",
  },
]

function collectElements(node: INode): INode[] {
  return [node, ...node.children.flatMap(collectElements)]
}

test("rotated_pill_hole_with_rect_pad positive soldermask margin renders substrate cutout behind pad and drill", () => {
  const svg = convertCircuitJsonToPcbSvg(circuitJson, { showSolderMask: true })
  const allNodes = collectElements(parseSync(svg))

  const platedHoleGroups = allNodes.filter(
    (n) => n.name === "g" && n.attributes["data-type"] === "pcb_plated_hole",
  )
  expect(platedHoleGroups).toHaveLength(3)

  const rotatedPillRectGroup = platedHoleGroups[0]!
  expect(rotatedPillRectGroup.children.map((c) => c.attributes.class)).toEqual([
    "pcb-soldermask-cutout",
    "pcb-hole-outer-pad",
    "pcb-hole-inner",
  ])
  const cutout = rotatedPillRectGroup.children[0]!
  const pad = rotatedPillRectGroup.children[1]!
  expect(cutout.attributes["data-type"]).toBe("pcb_soldermask_opening")
  expect(cutout.attributes.fill).toBe("rgb(201, 162, 110)")
  expect(cutout.attributes.transform).toBe(pad.attributes.transform)
  expect(Number(cutout.attributes.width)).toBeGreaterThan(
    Number(pad.attributes.width),
  )
  expect(Number(cutout.attributes.height)).toBeGreaterThan(
    Number(pad.attributes.height),
  )
  expect(Number(cutout.attributes.rx)).toBeGreaterThan(
    Number(pad.attributes.rx),
  )
})

test("rotated_pill pcb_hole positive soldermask margin transforms substrate cutout to hole position and rotation", () => {
  const svg = convertCircuitJsonToPcbSvg(circuitJson, { showSolderMask: true })
  const allNodes = collectElements(parseSync(svg))

  const rotatedPillHole = allNodes.find(
    (n) => n.name === "path" && n.attributes.class === "pcb-hole",
  )
  const rotatedPillHoleCutout = allNodes.find(
    (n) => n.name === "path" && n.attributes.class === "pcb-soldermask-cutout",
  )
  expect(rotatedPillHole).toBeDefined()
  expect(rotatedPillHoleCutout).toBeDefined()
  expect(rotatedPillHoleCutout!.attributes["data-type"]).toBe(
    "pcb_soldermask_opening",
  )
  expect(rotatedPillHoleCutout!.attributes.fill).toBe("rgb(201, 162, 110)")
  expect(rotatedPillHoleCutout!.attributes.transform).toBe(
    rotatedPillHole!.attributes.transform,
  )
  expect(rotatedPillHoleCutout!.attributes.transform).toContain("rotate(-45)")
})

test("oval pcb_plated_hole renders positive and negative soldermask margins", () => {
  const svg = convertCircuitJsonToPcbSvg(circuitJson, { showSolderMask: true })
  const allNodes = collectElements(parseSync(svg))

  const platedHoleGroups = allNodes.filter(
    (n) => n.name === "g" && n.attributes["data-type"] === "pcb_plated_hole",
  )
  expect(platedHoleGroups).toHaveLength(3)

  // Positive margin: substrate cutout behind outer copper oval and inner drill
  const ovalPosGroup = platedHoleGroups[1]!
  expect(ovalPosGroup.children.map((c) => c.attributes.class)).toEqual([
    "pcb-soldermask-cutout",
    "pcb-hole-outer",
    "pcb-hole-inner",
  ])
  const ovalPosCutout = ovalPosGroup.children[0]!
  const ovalPosOuter = ovalPosGroup.children[1]!
  expect(ovalPosCutout.name).toBe("ellipse")
  expect(ovalPosCutout.attributes["data-type"]).toBe("pcb_soldermask_opening")
  expect(ovalPosCutout.attributes.fill).toBe("rgb(201, 162, 110)")
  expect(ovalPosCutout.attributes.transform).toBe(
    ovalPosOuter.attributes.transform,
  )
  expect(Number(ovalPosCutout.attributes.rx)).toBeGreaterThan(
    Number(ovalPosOuter.attributes.rx),
  )
  expect(Number(ovalPosCutout.attributes.ry)).toBeGreaterThan(
    Number(ovalPosOuter.attributes.ry),
  )

  // Negative margin: covered outer oval ring + exposed inner copper + drill
  const ovalNegGroup = platedHoleGroups[2]!
  expect(ovalNegGroup.children.map((c) => c.attributes.class)).toEqual([
    "pcb-hole-outer-covered",
    "pcb-hole-outer-exposed",
    "pcb-hole-inner",
  ])
  const ovalNegCovered = ovalNegGroup.children[0]!
  const ovalNegExposed = ovalNegGroup.children[1]!
  expect(ovalNegCovered.name).toBe("ellipse")
  expect(ovalNegExposed.name).toBe("ellipse")
  expect(ovalNegExposed.attributes["data-type"]).toBe("pcb_soldermask")
  expect(ovalNegExposed.attributes.transform).toBe(
    ovalNegCovered.attributes.transform,
  )
  expect(Number(ovalNegExposed.attributes.rx)).toBeLessThan(
    Number(ovalNegCovered.attributes.rx),
  )
  expect(Number(ovalNegExposed.attributes.ry)).toBeLessThan(
    Number(ovalNegCovered.attributes.ry),
  )
})

test("rotated pill and oval hole soldermask margins SVG snapshot", async () => {
  const svg = convertCircuitJsonToPcbSvg(circuitJson, { showSolderMask: true })
  await expect(svg).toMatchSvgSnapshot(import.meta.path)
})
