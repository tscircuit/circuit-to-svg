import { expect, test } from "bun:test"
import type { AnyCircuitElement, NinePointAnchor } from "circuit-json"
import { parseSync } from "svgson"
import { convertCircuitJsonToSchematicSvg } from "lib/index"
import { getSchematicBoundsFromCircuitJson } from "lib/sch/get-schematic-bounds-from-circuit-json"

const createTableCircuit = (anchor: NinePointAnchor): AnyCircuitElement[] => [
  {
    type: "schematic_table",
    schematic_table_id: "table_1",
    anchor_position: { x: 10, y: 20 },
    anchor,
    column_widths: [2, 2],
    row_heights: [1, 1],
    cell_padding: 0.1,
    border_width: 0.05,
  },
  {
    type: "schematic_table_cell",
    schematic_table_cell_id: "cell_1",
    schematic_table_id: "table_1",
    start_row_index: 0,
    end_row_index: 0,
    start_column_index: 0,
    end_column_index: 0,
    text: "A",
    center: { x: 0, y: 0 },
    width: 2,
    height: 1,
  },
]

test("getSchematicBoundsFromCircuitJson respects all 9 schematic_table anchor alignments", () => {
  const expectedBounds: Record<
    NinePointAnchor,
    { minX: number; minY: number; maxX: number; maxY: number }
  > = {
    top_left: { minX: 10, minY: 18, maxX: 14, maxY: 20 },
    top_center: { minX: 8, minY: 18, maxX: 12, maxY: 20 },
    top_right: { minX: 6, minY: 18, maxX: 10, maxY: 20 },
    center_left: { minX: 10, minY: 19, maxX: 14, maxY: 21 },
    center: { minX: 8, minY: 19, maxX: 12, maxY: 21 },
    center_right: { minX: 6, minY: 19, maxX: 10, maxY: 21 },
    bottom_left: { minX: 10, minY: 20, maxX: 14, maxY: 22 },
    bottom_center: { minX: 8, minY: 20, maxX: 12, maxY: 22 },
    bottom_right: { minX: 6, minY: 20, maxX: 10, maxY: 22 },
  }

  for (const [anchor, expected] of Object.entries(expectedBounds) as [
    NinePointAnchor,
    { minX: number; minY: number; maxX: number; maxY: number },
  ][]) {
    const bounds = getSchematicBoundsFromCircuitJson(
      createTableCircuit(anchor),
      0,
    )
    expect(bounds.minX).toBeCloseTo(expected.minX, 6)
    expect(bounds.minY).toBeCloseTo(expected.minY, 6)
    expect(bounds.maxX).toBeCloseTo(expected.maxX, 6)
    expect(bounds.maxY).toBeCloseTo(expected.maxY, 6)
  }
})

test("convertCircuitJsonToSchematicSvg positions edge-center schematic_table anchors distinctly", () => {
  const getBorderRect = (anchor: NinePointAnchor) => {
    const svg = convertCircuitJsonToSchematicSvg(
      [
        // Reference box at a fixed world position so all renders share the same viewport transform
        {
          type: "schematic_box",
          x: 0,
          y: 0,
          width: 30,
          height: 30,
          is_dashed: false,
        },
        ...createTableCircuit(anchor),
      ],
      { width: 600, height: 600 },
    )
    const root = parseSync(svg)
    const stack = [root]
    while (stack.length > 0) {
      const node = stack.pop()!
      if (node.attributes?.class === "sch-table-border") {
        return {
          x: Number(node.attributes.x),
          y: Number(node.attributes.y),
          width: Number(node.attributes.width),
          height: Number(node.attributes.height),
        }
      }
      if (node.children) stack.push(...node.children)
    }
    throw new Error("sch-table-border not found")
  }

  const center = getBorderRect("center")
  const topCenter = getBorderRect("top_center")
  const bottomCenter = getBorderRect("bottom_center")
  const centerLeft = getBorderRect("center_left")
  const centerRight = getBorderRect("center_right")

  // top_center & bottom_center share x with center, but shift vertically by ±height/2
  expect(topCenter.x).toBeCloseTo(center.x, 4)
  expect(topCenter.y).toBeCloseTo(center.y + center.height / 2, 4)
  expect(bottomCenter.x).toBeCloseTo(center.x, 4)
  expect(bottomCenter.y).toBeCloseTo(center.y - center.height / 2, 4)

  // center_left & center_right share y with center, but shift horizontally by ±width/2
  expect(centerLeft.y).toBeCloseTo(center.y, 4)
  expect(centerLeft.x).toBeCloseTo(center.x + center.width / 2, 4)
  expect(centerRight.y).toBeCloseTo(center.y, 4)
  expect(centerRight.x).toBeCloseTo(center.x - center.width / 2, 4)
})

test("schematic_table edge-center anchors render at their anchor edges", () => {
  const anchors: { anchor: NinePointAnchor; x: number; y: number }[] = [
    { anchor: "top_center", x: -6, y: 4 },
    { anchor: "bottom_center", x: 6, y: 4 },
    { anchor: "center_left", x: -6, y: -4 },
    { anchor: "center_right", x: 6, y: -4 },
  ]

  const circuitJson: AnyCircuitElement[] = anchors.flatMap(
    ({ anchor, x, y }, i) => [
      {
        type: "schematic_circle",
        schematic_circle_id: `anchor_dot_${i}`,
        center: { x, y },
        radius: 0.12,
        color: "#cc0000",
        is_filled: true,
        is_dashed: false,
      },
      {
        type: "schematic_table",
        schematic_table_id: `table_${i}`,
        anchor_position: { x, y },
        anchor,
        column_widths: [3.2],
        row_heights: [1.2],
        cell_padding: 0.1,
        border_width: 0.05,
      },
      {
        type: "schematic_table_cell",
        schematic_table_cell_id: `cell_${i}`,
        schematic_table_id: `table_${i}`,
        start_row_index: 0,
        end_row_index: 0,
        start_column_index: 0,
        end_column_index: 0,
        text: anchor,
        center: { x: 0, y: 0 },
        width: 3.2,
        height: 1.2,
      },
    ],
  )

  const svg = convertCircuitJsonToSchematicSvg(circuitJson, {
    width: 800,
    height: 600,
    grid: true,
  })
  expect(svg).toMatchSvgSnapshot(import.meta.path, "edge-center-anchors")
})
