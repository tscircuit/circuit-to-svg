import { describe, expect, test } from "bun:test"
import type { SchematicSheet } from "circuit-json"
import { getDefaultSchematicSheet } from "lib/sch/get-default-schematic-sheet"
import { getScopeAxisGutters } from "lib/sim/simulation-graph-svg/create-legend/get-scope-axis-gutters"
import { createGraphPoints } from "lib/sim/simulation-graph-svg/prepare-simulation-graphs/create-graph-points"
import type { SimulationTransientGraph } from "lib/sim/simulation-graph-svg/simulation-graph-svg-shared"
import { getSchScreenFontSize } from "lib/utils/get-sch-font-size"
import { getSchStrokeSize } from "lib/utils/get-sch-stroke-size"

describe("getSchScreenFontSize", () => {
  test("preserves scale for 90-degree rotated transforms", () => {
    const rotated = { a: 0, b: 100, c: -100, d: 0, e: 0, f: 0 }
    expect(getSchScreenFontSize(rotated, "net_label")).toBeCloseTo(18, 10)
  })
})

describe("getSchStrokeSize", () => {
  test("preserves scale for 90-degree rotated transforms", () => {
    const rotated = { a: 0, b: 100, c: -100, d: 0, e: 0, f: 0 }
    expect(getSchStrokeSize(rotated)).toBeCloseTo(2, 10)
  })
})

describe("getScopeAxisGutters", () => {
  test("returns zero gutters for non-finite or non-positive graphCount", () => {
    expect(getScopeAxisGutters(Number.NaN)).toEqual({ left: 0, right: 0 })
    expect(getScopeAxisGutters(Number.POSITIVE_INFINITY)).toEqual({
      left: 0,
      right: 0,
    })
    expect(getScopeAxisGutters(-4)).toEqual({ left: 0, right: 0 })
  })
})

describe("createGraphPoints", () => {
  test("sanitizes non-finite scope display offsets and guards missing levels", () => {
    const points = createGraphPoints(
      {
        type: "simulation_transient_voltage_graph",
        simulation_transient_voltage_graph_id: "g1",
        simulation_experiment_id: "exp1",
        start_time_ms: 0,
        end_time_ms: 2,
        time_per_step: 1,
        voltage_levels: [0, 5],
      } as SimulationTransientGraph,
      {
        center: Number.NaN,
        offsetDivs: Number.POSITIVE_INFINITY,
        valuePerDiv: 2.5,
      },
    )
    expect(points).toEqual([
      { timeMs: 0, rawValue: 0, displayValue: 0 },
      { timeMs: 1, rawValue: 5, displayValue: 2 },
    ])

    const emptyPoints = createGraphPoints({
      type: "simulation_transient_voltage_graph",
      simulation_transient_voltage_graph_id: "g2",
      simulation_experiment_id: "exp1",
      start_time_ms: 0,
      end_time_ms: 1,
      time_per_step: 1,
      voltage_levels: undefined as unknown as number[],
    } as SimulationTransientGraph)
    expect(emptyPoints).toEqual([])
  })
})

describe("getDefaultSchematicSheet", () => {
  test("treats non-finite sheet_index as unset instead of shadowing valid indexed sheets", () => {
    const invalidSheet: SchematicSheet = {
      type: "schematic_sheet",
      schematic_sheet_id: "sheet_nan",
      name: "Invalid Sheet",
      sheet_index: Number.NaN,
    }
    const validSheet: SchematicSheet = {
      type: "schematic_sheet",
      schematic_sheet_id: "sheet_1",
      name: "Valid Sheet",
      sheet_index: 1,
    }
    expect(getDefaultSchematicSheet([invalidSheet, validSheet])).toBe(
      validSheet,
    )
  })
})
