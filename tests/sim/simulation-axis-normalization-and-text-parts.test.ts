import { expect, test } from "bun:test"
import type { SimulationAnalysisResult } from "circuit-json"
import { normalizeSimulationAnalysisResults } from "lib/sim/normalize-simulation-analysis-results"
import { buildAxisInfo } from "lib/sim/simulation-graph-svg/create-axes/build-axis-info"
import { createSvgTextPartLines } from "lib/utils/create-svg-text-parts"

test("buildAxisInfo ignores non-finite values instead of producing NaN domains and ticks", () => {
  const axis = buildAxisInfo([Number.NaN, 0, 2, Number.POSITIVE_INFINITY, 4])
  expect(Number.isFinite(axis.domainMin)).toBe(true)
  expect(Number.isFinite(axis.domainMax)).toBe(true)
  expect(axis.domainMin).toBeLessThanOrEqual(0)
  expect(axis.domainMax).toBeGreaterThanOrEqual(4)
  expect(axis.ticks.every((tick) => Number.isFinite(tick))).toBe(true)

  const allNonFinite = buildAxisInfo([Number.NaN, Number.NEGATIVE_INFINITY])
  expect(allNonFinite).toEqual({
    domainMin: 0,
    domainMax: 1,
    ticks: [0, 1],
  })
})

test("normalizeSimulationAnalysisResults computes finite bounds for log AC sweeps containing 0 Hz", () => {
  const results = [
    {
      type: "simulation_ac_sweep_voltage_graph",
      simulation_ac_sweep_voltage_graph_id: "ac_1",
      simulation_experiment_id: "exp_1",
      frequencies_hz: [0, 10, 100, 1000],
      complex_voltages: [
        { re: 1, im: 0 },
        { re: 1, im: 0 },
        { re: 0.7, im: -0.7 },
        { re: 0.1, im: -0.5 },
      ],
    },
  ] as unknown as SimulationAnalysisResult[]

  const normalized = normalizeSimulationAnalysisResults({
    results,
    acSweepView: "magnitude",
  })

  expect(normalized.usesLogarithmicXValues).toBe(true)
  expect(normalized.graphs).toHaveLength(1)
  expect(normalized.graphs[0]!.start_time_ms).toBeCloseTo(1, 6)
  expect(normalized.graphs[0]!.end_time_ms).toBeCloseTo(3, 6)
  expect(normalized.graphs[0]!.time_per_step).toBeCloseTo(1, 6)
})

test("createSvgTextPartLines strips CR from CRLF line endings", () => {
  const lines = createSvgTextPartLines([{ text: "Line 1\r\nLine 2" }])

  expect(lines).toHaveLength(2)
  expect(lines[0]![0]!.children[0]!.value).toBe("Line 1")
  expect(lines[1]![0]!.children[0]!.value).toBe("Line 2")
})
