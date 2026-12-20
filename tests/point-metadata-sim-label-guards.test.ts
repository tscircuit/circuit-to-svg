import { describe, expect, test } from "bun:test"
import type {
  AnyCircuitElement,
  SimulationOscilloscopeTrace,
  SimulationVoltageProbe,
} from "circuit-json"
import { getGraphLabel } from "lib/sim/simulation-graph-svg/prepare-simulation-graphs/get-graph-label"
import { getScopeTraceDisplay } from "lib/sim/simulation-graph-svg/prepare-simulation-graphs/get-scope-trace-display"
import { getStringProperty } from "lib/sim/simulation-graph-svg/prepare-simulation-graphs/get-string-property"
import type { SimulationTransientGraph } from "lib/sim/simulation-graph-svg/simulation-graph-svg-shared"
import { getPointFromElm } from "lib/utils/get-point-from-elm"
import { getSoftwareUsedString } from "lib/utils/get-software-used-string"

describe("getPointFromElm", () => {
  test("rejects non-finite coordinates and falls back from invalid anchor_position to valid center", () => {
    expect(
      getPointFromElm({
        anchor_position: { x: Number.NaN, y: 1 },
        center: { x: 4, y: 5 },
      }),
    ).toEqual({ x: 4, y: 5 })
    expect(
      getPointFromElm({
        center: { x: Number.POSITIVE_INFINITY, y: 0 },
      }),
    ).toBeUndefined()
  })
})

describe("getSoftwareUsedString", () => {
  test("skips metadata entries without a non-empty software_used_string", () => {
    const circuitJson = [
      { type: "source_project_metadata", software_used_string: "   " },
      {
        type: "project_software_metadata",
        software_used_string: "tscircuit 1.2.3",
      },
    ] as unknown as AnyCircuitElement[]

    expect(getSoftwareUsedString(circuitJson)).toBe("tscircuit 1.2.3")
  })
})

describe("getStringProperty", () => {
  test("ignores inherited prototype properties", () => {
    const obj = Object.create({ source_probe_name: "inherited" }) as object
    expect(getStringProperty(obj, "source_probe_name")).toBeUndefined()
    expect(
      getStringProperty({ source_probe_name: "own" }, "source_probe_name"),
    ).toBe("own")
  })
})

describe("getGraphLabel", () => {
  test("ignores whitespace-only displayName and probe names and falls through to meaningful labels", () => {
    const graph = {
      type: "simulation_transient_voltage_graph",
      simulation_transient_voltage_graph_id: "g1",
      simulation_experiment_id: "exp1",
      start_time_ms: 0,
      end_time_ms: 1,
      time_per_step: 0.1,
      voltage_levels: [0, 1],
      name: "VOUT",
    } as SimulationTransientGraph
    const probe = {
      type: "simulation_voltage_probe",
      simulation_voltage_probe_id: "p1",
      name: "   ",
    } as unknown as SimulationVoltageProbe

    expect(getGraphLabel(graph, probe, { displayName: "   " }, new Map())).toBe(
      "VOUT",
    )
  })
})

describe("getScopeTraceDisplay", () => {
  test("normalizes whitespace-only display_name and color to undefined", () => {
    const graph = {
      type: "simulation_transient_voltage_graph",
      simulation_transient_voltage_graph_id: "g1",
      simulation_experiment_id: "exp1",
      start_time_ms: 0,
      end_time_ms: 1,
      time_per_step: 0.1,
      voltage_levels: [0, 1],
    } as SimulationTransientGraph
    const trace = {
      type: "simulation_oscilloscope_trace",
      display_name: "   ",
      color: "\t",
      volts_per_div: 2,
    } as unknown as SimulationOscilloscopeTrace

    expect(getScopeTraceDisplay(graph, trace)).toEqual({
      displayName: undefined,
      color: undefined,
      center: undefined,
      offsetDivs: undefined,
      valuePerDiv: 2,
    })
  })
})
