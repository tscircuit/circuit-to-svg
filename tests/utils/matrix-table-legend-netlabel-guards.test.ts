import { describe, expect, test } from "bun:test"
import { getTableDimensions } from "lib/sch/get-table-dimensions"
import { wrapLegendText } from "lib/sim/simulation-graph-svg/create-legend/wrap-legend-text"
import { getPathRotation, getTextOffsets } from "lib/utils/net-label-utils"
import { pointPairsToMatrix } from "lib/utils/point-pairs-to-matrix"
import { applyToPoint, compose, rotate, scale } from "transformation-matrix"

describe("pointPairsToMatrix guards", () => {
  test("falls back to pure translation instead of Infinity/NaN when source points coincide", () => {
    const matrix = pointPairsToMatrix(
      { x: 2, y: 3 },
      { x: 10, y: 20 },
      { x: 2, y: 3 },
      { x: 15, y: 25 },
    )

    expect(Number.isFinite(matrix.a)).toBe(true)
    expect(Number.isFinite(matrix.d)).toBe(true)
    expect(Number.isFinite(matrix.e)).toBe(true)
    expect(Number.isFinite(matrix.f)).toBe(true)
    expect(applyToPoint(matrix, { x: 2, y: 3 })).toEqual({ x: 10, y: 20 })
  })
})

describe("getTableDimensions unit and index guards", () => {
  test("parses trimmed/case-insensitive mm, cm, mil, and in dimensions and guards invalid values", () => {
    const dims = getTableDimensions(
      {
        type: "schematic_table",
        schematic_table_id: "table_1",
        anchor_position: { x: 0, y: 0 },
        column_widths: ["100mil", "2cm", " 1IN ", "invalid"] as any,
        row_heights: ["10mm", "0.5inch"] as any,
      },
      [],
    )

    expect(dims.column_widths[0]).toBeCloseTo(2.54, 6)
    expect(dims.column_widths[1]).toBeCloseTo(20, 6)
    expect(dims.column_widths[2]).toBeCloseTo(25.4, 6)
    expect(dims.column_widths[3]).toBe(0)
    expect(dims.row_heights[0]).toBeCloseTo(10, 6)
    expect(dims.row_heights[1]).toBeCloseTo(12.7, 6)
  })
})

describe("wrapLegendText guards", () => {
  test("does not emit blank ghost lines for leading underscores before long tokens", () => {
    expect(wrapLegendText("_superlongsignalname")).toEqual([
      "superlongsignalname",
    ])
  })
})

describe("net-label-utils guards", () => {
  test("getPathRotation ignores prototype keys like toString and constructor", () => {
    expect(getPathRotation("toString")).toBe(0)
    expect(getPathRotation("constructor")).toBe(0)
  })

  test("getTextOffsets preserves scale for 90-degree rotated transforms", () => {
    const rotated = compose(rotate(Math.PI / 2), scale(10, 10))
    const offset = getTextOffsets(0, rotated)
    expect(offset.x).toBeCloseTo(0.8, 6)
    expect(offset.y).toBeCloseTo(-1, 6)
  })
})
