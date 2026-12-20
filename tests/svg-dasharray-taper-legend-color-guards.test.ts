import { describe, expect, test } from "bun:test"
import { getInterpolatedTracePolygon } from "lib/pcb/get-interpolated-trace-polygon"
import {
  layerNameToColor,
  solderPasteLayerNameToColor,
} from "lib/pcb/layer-name-to-color"
import { getSchematicStrokeDasharray } from "lib/sch/svg-object-fns/get-schematic-stroke-dasharray"
import { createLinearScale } from "lib/sim/simulation-graph-svg/create-axes/create-linear-scale"
import { getScopeLegendGridLayout } from "lib/sim/simulation-graph-svg/create-legend/get-scope-legend-grid-layout"

describe("getSchematicStrokeDasharray", () => {
  test("computes transform scale via hypot for 90-degree rotated transforms", () => {
    const dasharray = getSchematicStrokeDasharray({
      isDashed: true,
      strokeWidth: 0.1,
      transform: { a: 0, b: 10, c: -10, d: 0, e: 0, f: 0 },
    })
    expect(dasharray).toBe("3 3")
  })
})

describe("getInterpolatedTracePolygon", () => {
  test("does not tilt normals 45 degrees at duplicate consecutive vertices on a vertical trace", () => {
    const polygon = getInterpolatedTracePolygon([
      { x: 0, y: 0, width: 2 },
      { x: 0, y: 10, width: 2 },
      { x: 0, y: 10, width: 2 },
      { x: 0, y: 20, width: 2 },
    ])

    // Every left/right offset along a vertical +Y trace must have x === -1 or x === 1
    for (const pt of polygon) {
      expect(Math.abs(Math.abs(pt.x) - 1)).toBeLessThan(1e-9)
    }
  })
})

describe("getScopeLegendGridLayout", () => {
  test("returns zero layout for non-positive graph counts and stays finite for non-finite widths", () => {
    expect(getScopeLegendGridLayout(0, 600)).toEqual({
      columns: 0,
      rows: 0,
      x: 0,
      height: 0,
    })
    expect(getScopeLegendGridLayout(-3, 600)).toEqual({
      columns: 0,
      rows: 0,
      x: 0,
      height: 0,
    })

    const layout = getScopeLegendGridLayout(3, Number.NaN)
    expect(Number.isFinite(layout.columns)).toBe(true)
    expect(Number.isFinite(layout.rows)).toBe(true)
    expect(Number.isFinite(layout.x)).toBe(true)
    expect(Number.isFinite(layout.height)).toBe(true)
  })
})

describe("layerNameToColor and solderPasteLayerNameToColor", () => {
  test("do not return Object.prototype properties for prototype key names", () => {
    expect(layerNameToColor("toString")).toBe("white")
    expect(layerNameToColor("constructor")).toBe("white")
    expect(solderPasteLayerNameToColor("toString")).toBe("rgb(105, 105, 105)")
  })
})

describe("createLinearScale", () => {
  test("handles overflowed domain spans without returning NaN", () => {
    const scale = createLinearScale(-1e308, 1e308, 0, 100)
    expect(scale(0)).toBe(50)
    expect(Number.isFinite(scale(5e307))).toBe(true)
  })
})
