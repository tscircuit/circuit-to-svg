import { expect, test } from "bun:test"
import type { AnyCircuitElement, NinePointAnchor } from "circuit-json"
import { convertCircuitJsonToSchematicSvg } from "lib"
import { getSchematicBoundsFromCircuitJson } from "lib/sch/get-schematic-bounds-from-circuit-json"

const ANCHOR_CASES: Array<{
  anchor: NinePointAnchor
  gridX: number
  gridY: number
  expectedBounds: { minX: number; maxX: number; minY: number; maxY: number }
}> = [
  {
    anchor: "top_left",
    gridX: -8,
    gridY: 5,
    expectedBounds: { minX: 0, maxX: 4, minY: -2, maxY: 0 },
  },
  {
    anchor: "top_center",
    gridX: 0,
    gridY: 5,
    expectedBounds: { minX: -2, maxX: 2, minY: -2, maxY: 0 },
  },
  {
    anchor: "top_right",
    gridX: 8,
    gridY: 5,
    expectedBounds: { minX: -4, maxX: 0, minY: -2, maxY: 0 },
  },
  {
    anchor: "center_left",
    gridX: -8,
    gridY: 0,
    expectedBounds: { minX: 0, maxX: 4, minY: -1, maxY: 1 },
  },
  {
    anchor: "center",
    gridX: 0,
    gridY: 0,
    expectedBounds: { minX: -2, maxX: 2, minY: -1, maxY: 1 },
  },
  {
    anchor: "center_right",
    gridX: 8,
    gridY: 0,
    expectedBounds: { minX: -4, maxX: 0, minY: -1, maxY: 1 },
  },
  {
    anchor: "bottom_left",
    gridX: -8,
    gridY: -5,
    expectedBounds: { minX: 0, maxX: 4, minY: 0, maxY: 2 },
  },
  {
    anchor: "bottom_center",
    gridX: 0,
    gridY: -5,
    expectedBounds: { minX: -2, maxX: 2, minY: 0, maxY: 2 },
  },
  {
    anchor: "bottom_right",
    gridX: 8,
    gridY: -5,
    expectedBounds: { minX: -4, maxX: 0, minY: 0, maxY: 2 },
  },
]

const createAnchoredTableCircuit = (
  anchor: NinePointAnchor,
  anchorPosition = { x: 0, y: 0 },
  idSuffix = anchor,
): AnyCircuitElement[] => [
  {
    type: "schematic_table",
    schematic_table_id: `table_${idSuffix}`,
    anchor_position: anchorPosition,
    anchor,
    column_widths: [4],
    row_heights: [2],
  },
  {
    type: "schematic_table_cell",
    schematic_table_cell_id: `cell_${idSuffix}`,
    schematic_table_id: `table_${idSuffix}`,
    start_row_index: 0,
    end_row_index: 0,
    start_column_index: 0,
    end_column_index: 0,
    center: anchorPosition,
    width: 4,
    height: 2,
    text: anchor,
  },
]

test("getSchematicBoundsFromCircuitJson honors all nine schematic table anchors", () => {
  for (const { anchor, expectedBounds } of ANCHOR_CASES) {
    const bounds = getSchematicBoundsFromCircuitJson(
      createAnchoredTableCircuit(anchor),
      0,
    )
    expect(bounds, `bounds for anchor "${anchor}"`).toEqual(expectedBounds)
  }
})

test("renders schematic tables at all nine anchor positions", () => {
  const circuitJson: AnyCircuitElement[] = []

  for (const { anchor, gridX, gridY } of ANCHOR_CASES) {
    circuitJson.push(
      ...createAnchoredTableCircuit(anchor, { x: gridX, y: gridY }),
      {
        type: "schematic_circle",
        schematic_circle_id: `anchor_dot_${anchor}`,
        center: { x: gridX, y: gridY },
        radius: 0.12,
        stroke_width: 0.04,
        color: "#e11d48",
        fill_color: "#e11d48",
        is_filled: true,
        is_dashed: false,
      },
    )
  }

  const svg = convertCircuitJsonToSchematicSvg(circuitJson, {
    grid: {
      cellSize: 1,
      labelCells: true,
    },
  })

  // Verify the four edge-center anchors render at distinct expected positions
  // relative to their anchor dots in SVG screen coordinates (+Y down).
  const borderByTableId = new Map<
    string,
    { x: number; y: number; width: number; height: number }
  >()
  for (const match of svg.matchAll(
    /data-schematic-table-id="(table_[^"]+)"[^>]*><rect class="sch-table-border" x="([^"]+)" y="([^"]+)" width="([^"]+)" height="([^"]+)"/g,
  )) {
    borderByTableId.set(match[1]!, {
      x: Number(match[2]),
      y: Number(match[3]),
      width: Number(match[4]),
      height: Number(match[5]),
    })
  }

  const dotByAnchor = new Map<string, { cx: number; cy: number }>()
  for (const match of svg.matchAll(
    /<circle class="sch-circle" cx="([^"]+)" cy="([^"]+)"[^>]*data-schematic-circle-id="anchor_dot_([^"]+)"/g,
  )) {
    dotByAnchor.set(match[3]!, {
      cx: Number(match[1]),
      cy: Number(match[2]),
    })
  }

  const topCenter = borderByTableId.get("table_top_center")!
  const topCenterDot = dotByAnchor.get("top_center")!
  expect(topCenter.x + topCenter.width / 2).toBeCloseTo(topCenterDot.cx, 4)
  expect(topCenter.y).toBeCloseTo(topCenterDot.cy, 4)

  const bottomCenter = borderByTableId.get("table_bottom_center")!
  const bottomCenterDot = dotByAnchor.get("bottom_center")!
  expect(bottomCenter.x + bottomCenter.width / 2).toBeCloseTo(
    bottomCenterDot.cx,
    4,
  )
  expect(bottomCenter.y + bottomCenter.height).toBeCloseTo(
    bottomCenterDot.cy,
    4,
  )

  const centerLeft = borderByTableId.get("table_center_left")!
  const centerLeftDot = dotByAnchor.get("center_left")!
  expect(centerLeft.x).toBeCloseTo(centerLeftDot.cx, 4)
  expect(centerLeft.y + centerLeft.height / 2).toBeCloseTo(centerLeftDot.cy, 4)

  const centerRight = borderByTableId.get("table_center_right")!
  const centerRightDot = dotByAnchor.get("center_right")!
  expect(centerRight.x + centerRight.width).toBeCloseTo(centerRightDot.cx, 4)
  expect(centerRight.y + centerRight.height / 2).toBeCloseTo(
    centerRightDot.cy,
    4,
  )

  expect(svg).toMatchSvgSnapshot(import.meta.path)
})
