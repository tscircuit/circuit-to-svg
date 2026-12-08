import { expect, test } from "bun:test"
import type { AnyCircuitElement } from "circuit-json"
import { parseSync } from "svgson"
import { convertCircuitJsonToPcbSvg } from "lib/index"

const findAllByClass = (
  node: ReturnType<typeof parseSync>,
  className: string,
) => {
  const matches: ReturnType<typeof parseSync>[] = []
  const stack = [node]
  while (stack.length > 0) {
    const current = stack.pop()!
    if (current.attributes?.class === className) {
      matches.push(current)
    }
    if (current.children) {
      stack.push(...current.children)
    }
  }
  return matches
}

test("rotated_pill pcb_hole with positive soldermask_margin transforms its soldermask cutout", () => {
  const circuitJson: AnyCircuitElement[] = [
    {
      type: "pcb_board",
      pcb_board_id: "board_1",
      center: { x: 0, y: 0 },
      width: 20,
      height: 15,
      thickness: 1.6,
      num_layers: 2,
      material: "fr4",
    },
    {
      type: "pcb_hole",
      pcb_hole_id: "hole_1",
      hole_shape: "rotated_pill",
      x: 4,
      y: 3,
      hole_width: 2,
      hole_height: 1,
      ccw_rotation: 45,
      is_covered_with_solder_mask: true,
      soldermask_margin: 0.3,
    },
  ]

  const svg = convertCircuitJsonToPcbSvg(circuitJson, { showSolderMask: true })
  const root = parseSync(svg)

  const holePaths = findAllByClass(root, "pcb-hole")
  const cutoutPaths = findAllByClass(root, "pcb-soldermask-cutout")

  expect(holePaths).toHaveLength(1)
  expect(cutoutPaths).toHaveLength(1)
  expect(cutoutPaths[0]!.attributes.transform).toBe(
    holePaths[0]!.attributes.transform,
  )
  expect(cutoutPaths[0]!.attributes.transform).toContain("rotate(-45)")
  expect(svg).toMatchSvgSnapshot(import.meta.path, "rotated-pill-hole")
})

test("rotated_pill_hole_with_rect_pad with positive soldermask_margin renders substrate cutout behind pad and hole", () => {
  const circuitJson: AnyCircuitElement[] = [
    {
      type: "pcb_board",
      pcb_board_id: "board_1",
      center: { x: 0, y: 0 },
      width: 20,
      height: 15,
      thickness: 1.6,
      num_layers: 2,
      material: "fr4",
    },
    {
      type: "pcb_plated_hole",
      pcb_plated_hole_id: "ph_1",
      shape: "rotated_pill_hole_with_rect_pad",
      hole_shape: "rotated_pill",
      pad_shape: "rect",
      hole_offset_x: 0,
      hole_offset_y: 0,
      x: 2,
      y: 1,
      hole_width: 1,
      hole_height: 2,
      hole_ccw_rotation: 30,
      rect_pad_width: 2,
      rect_pad_height: 3,
      rect_ccw_rotation: 30,
      layers: ["top", "bottom"],
      is_covered_with_solder_mask: true,
      soldermask_margin: 0.3,
    },
  ]

  const svg = convertCircuitJsonToPcbSvg(circuitJson, { showSolderMask: true })
  const root = parseSync(svg)

  const stack = [root]
  let platedHoleGroup: ReturnType<typeof parseSync> | undefined
  while (stack.length > 0) {
    const current = stack.pop()!
    if (
      current.name === "g" &&
      current.attributes?.["data-type"] === "pcb_plated_hole"
    ) {
      platedHoleGroup = current
      break
    }
    if (current.children) {
      stack.push(...current.children)
    }
  }

  expect(platedHoleGroup).toBeDefined()
  const childClasses = platedHoleGroup!.children.map(
    (child) => child.attributes?.class,
  )
  expect(childClasses).toEqual([
    "pcb-soldermask-cutout",
    "pcb-hole-outer-pad",
    "pcb-hole-inner",
  ])
  expect(platedHoleGroup!.children[0]!.attributes?.["data-type"]).toBe(
    "pcb_soldermask_opening",
  )
  expect(svg).toMatchSvgSnapshot(import.meta.path, "rotated-pill-plated-hole")
})
