import { expect, test } from "bun:test"
import type { AnyCircuitElement, NinePointAnchor } from "circuit-json"
import { convertCircuitJsonToSchematicSvg } from "lib"
import { getSchematicBoundsFromCircuitJson } from "lib/sch/get-schematic-bounds-from-circuit-json"

const createSingleTableCircuit = (
  anchor: NinePointAnchor,
  anchorPosition = { x: 0, y: 0 },
): AnyCircuitElement[] => [
  {
    type: "schematic_table",
    schematic_table_id: `table_${anchor}`,
    anchor_position: anchorPosition,
    anchor,
    column_widths: [2, 2],
    row_heights: [1, 1],
  } as any,
  {
    type: "schematic_table_cell",
    schematic_table_cell_id: `cell_${anchor}`,
    schematic_table_id: `table_${anchor}`,
    start_row_index: 0,
    end_row_index: 1,
    start_column_index: 0,
    end_column_index: 1,
    text: anchor,
  } as any,
]

test("schematic_table bounds respect all nine-point anchors", () => {
  // Table size is 4 wide (column_widths: [2, 2]) x 2 tall (row_heights: [1, 1])
  // Anchored at (0, 0) in schematic coordinates (+x right, +y up).
  const expectedBounds: Record<
    NinePointAnchor,
    { minX: number; maxX: number; minY: number; maxY: number }
  > = {
    top_left: { minX: 0, maxX: 4, minY: -2, maxY: 0 },
    top_center: { minX: -2, maxX: 2, minY: -2, maxY: 0 },
    top_right: { minX: -4, maxX: 0, minY: -2, maxY: 0 },
    center_left: { minX: 0, maxX: 4, minY: -1, maxY: 1 },
    center: { minX: -2, maxX: 2, minY: -1, maxY: 1 },
    center_right: { minX: -4, maxX: 0, minY: -1, maxY: 1 },
    bottom_left: { minX: 0, maxX: 4, minY: 0, maxY: 2 },
    bottom_center: { minX: -2, maxX: 2, minY: 0, maxY: 2 },
    bottom_right: { minX: -4, maxX: 0, minY: 0, maxY: 2 },
  }

  for (const [anchor, expected] of Object.entries(expectedBounds) as Array<
    [
      NinePointAnchor,
      { minX: number; maxX: number; minY: number; maxY: number },
    ]
  >) {
    const bounds = getSchematicBoundsFromCircuitJson(
      createSingleTableCircuit(anchor),
      0,
    )
    expect(bounds.minX).toBeCloseTo(expected.minX, 6)
    expect(bounds.maxX).toBeCloseTo(expected.maxX, 6)
    expect(bounds.minY).toBeCloseTo(expected.minY, 6)
    expect(bounds.maxY).toBeCloseTo(expected.maxY, 6)
  }
})

test("schematic_table visual snapshot for edge-center anchors", () => {
  const cases: Array<{
    anchor: NinePointAnchor
    pos: { x: number; y: number }
  }> = [
    { anchor: "top_center", pos: { x: 0, y: 3 } },
    { anchor: "bottom_center", pos: { x: 0, y: -3 } },
    { anchor: "center_left", pos: { x: 3, y: 0 } },
    { anchor: "center_right", pos: { x: -3, y: 0 } },
  ]

  const circuitJson: AnyCircuitElement[] = []

  for (const { anchor, pos } of cases) {
    circuitJson.push(...createSingleTableCircuit(anchor, pos), {
      type: "schematic_circle",
      schematic_circle_id: `marker_${anchor}`,
      center: pos,
      radius: 0.12,
      stroke_width: 0.03,
      color: "#d32f2f",
      is_filled: true,
      fill_color: "#d32f2f",
      is_dashed: false,
    } as any)
  }

  const svg = convertCircuitJsonToSchematicSvg(circuitJson, {
    grid: {
      cellSize: 1,
      labelCells: true,
    },
  })

  expect(svg).toMatchSvgSnapshot(import.meta.path)
})
