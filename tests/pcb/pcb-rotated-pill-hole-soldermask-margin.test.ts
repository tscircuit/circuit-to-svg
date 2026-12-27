import { expect, test } from "bun:test"
import type { AnyCircuitElement } from "circuit-json"
import { parseSync } from "svgson"
import { convertCircuitJsonToPcbSvg } from "lib"
import { DEFAULT_PCB_COLOR_MAP } from "lib/pcb/colors"

const circuitJson: AnyCircuitElement[] = [
  {
    type: "pcb_board",
    pcb_board_id: "board_rotated_pill_soldermask",
    center: { x: 0, y: 0 },
    width: 24,
    height: 16,
    thickness: 1.6,
    num_layers: 2,
    material: "fr4",
  },
  {
    type: "pcb_hole",
    pcb_hole_id: "rotated_pill_hole_pos_margin",
    hole_shape: "rotated_pill",
    x: -5,
    y: 2,
    hole_width: 4,
    hole_height: 1.6,
    ccw_rotation: 30,
    is_covered_with_solder_mask: true,
    soldermask_margin: 0.3,
  },
  {
    type: "pcb_plated_hole",
    pcb_plated_hole_id: "rotated_pill_plated_pos_margin",
    shape: "rotated_pill_hole_with_rect_pad",
    hole_shape: "rotated_pill",
    pad_shape: "rect",
    x: 5,
    y: -2,
    hole_width: 3,
    hole_height: 1.2,
    hole_ccw_rotation: 45,
    hole_offset_x: 0,
    hole_offset_y: 0,
    rect_pad_width: 4.4,
    rect_pad_height: 2.6,
    rect_ccw_rotation: 45,
    rect_border_radius: 0.3,
    layers: ["top", "bottom"],
    is_covered_with_solder_mask: true,
    soldermask_margin: 0.35,
  },
]

const findNodes = (
  node: ReturnType<typeof parseSync>,
  predicate: (n: ReturnType<typeof parseSync>) => boolean,
): ReturnType<typeof parseSync>[] => {
  const results: ReturnType<typeof parseSync>[] = []
  if (predicate(node)) results.push(node)
  for (const child of node.children ?? []) {
    results.push(...findNodes(child, predicate))
  }
  return results
}

test("rotated_pill pcb_hole and rotated_pill_hole_with_rect_pad render positive soldermask openings correctly", () => {
  const svg = convertCircuitJsonToPcbSvg(circuitJson, { showSolderMask: true })
  const root = parseSync(svg)

  // 1. rotated_pill pcb_hole substrate cutout must share the hole's translate/rotate transform
  const holeEl = findNodes(
    root,
    (n) => n.name === "path" && n.attributes.class === "pcb-hole",
  )[0]
  const holeCutoutEl = findNodes(
    root,
    (n) => n.name === "path" && n.attributes.class === "pcb-soldermask-cutout",
  )[0]
  expect(holeEl).toBeDefined()
  expect(holeCutoutEl).toBeDefined()
  expect(holeEl!.attributes.transform).toContain("rotate(-30)")
  expect(holeCutoutEl!.attributes.transform).toBe(holeEl!.attributes.transform)
  expect(holeCutoutEl!.attributes.fill).toBe(DEFAULT_PCB_COLOR_MAP.substrate)
  expect(holeCutoutEl!.attributes["data-type"]).toBe("pcb_soldermask_opening")

  // 2. rotated_pill_hole_with_rect_pad positive margin must draw a substrate cutout
  //    BEHIND the copper pad and drill, not a solid soldermask rect on top of them.
  const platedGroup = findNodes(
    root,
    (n) => n.name === "g" && n.attributes["data-type"] === "pcb_plated_hole",
  )[0]
  expect(platedGroup).toBeDefined()
  expect(platedGroup!.children.map((c) => c.attributes.class)).toEqual([
    "pcb-soldermask-cutout",
    "pcb-hole-outer-pad",
    "pcb-hole-inner",
  ])
  const platedCutout = platedGroup!.children[0]!
  expect(platedCutout.attributes.fill).toBe(DEFAULT_PCB_COLOR_MAP.substrate)
  expect(platedCutout.attributes["data-type"]).toBe("pcb_soldermask_opening")
  expect(platedCutout.attributes.transform).toContain("rotate(-45)")

  expect(svg).toMatchSvgSnapshot(import.meta.path)
})
