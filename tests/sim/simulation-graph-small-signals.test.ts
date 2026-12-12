import { expect, test } from "bun:test"
import { convertCircuitJsonToSimulationGraphSvg } from "lib/sim/convert-circuit-json-to-simulation-graph-svg"
import {
  buildAxisInfo,
  buildTimeAxisInfo,
} from "lib/sim/simulation-graph-svg/create-axes/build-axis-info"
import { createLinearScale } from "lib/sim/simulation-graph-svg/create-axes/create-linear-scale"
import { formatTickLabel } from "lib/sim/simulation-graph-svg/format-value-with-unit"

const labels = (svg: string, axis: "x" | "y") =>
  [
    ...svg.matchAll(
      /<text class="axis-label axis-label-([xy])"[^>]*>([^<]+)<\/text>/g,
    ),
  ]
    .filter(([, direction]) => direction === axis)
    .map(([, , text]) => text!)

const currentPulse = (start: number, end: number, width: number) =>
  convertCircuitJsonToSimulationGraphSvg({
    simulation_experiment_id: "pulse",
    width,
    height: 420,
    circuitJson: [
      {
        type: "simulation_transient_current_graph",
        simulation_transient_current_graph_id: "pulse_current",
        simulation_experiment_id: "pulse",
        name: "I(out)",
        start_time_ms: start,
        end_time_ms: end,
        time_per_step: 1e-7,
        current_levels: [0, 1e-7, 2e-7, 1e-7, 0],
      },
    ],
  })

test("a 400 ps transient keeps its time and current scales in ms and A", async () => {
  const svg = currentPulse(0, 4e-7, 760)
  expect(labels(svg, "x").map(Number)).toEqual([0, 1e-7, 2e-7, 3e-7, 4e-7])
  expect(labels(svg, "y").map(Number)).toEqual([
    -5e-8, 0, 5e-8, 1e-7, 1.5e-7, 2e-7, 2.5e-7,
  ])
  expect(svg).toContain(">Time (ms)<")
  expect(svg).toContain(">Current (A)<")
  await expect(svg).toMatchSvgSnapshot(import.meta.path, "sub-ns-current-pulse")
})

test("a narrow plot keeps exact time limits without overlapping interior labels", async () => {
  const svg = currentPulse(0.6975801, 0.6975805, 410)
  expect(labels(svg, "x")).toEqual(["0.6975801", "0.6975803", "0.6975805"])
  expect(svg.match(/class="grid-line grid-line-x"/g)).toHaveLength(5)
  await expect(svg).toMatchSvgSnapshot(
    import.meta.path,
    "narrow-transient-window",
  )
})

test("a narrow DC sweep keeps picoamp steps and small changes around 3.3 V", async () => {
  const svg = convertCircuitJsonToSimulationGraphSvg({
    simulation_experiment_id: "dc",
    width: 640,
    height: 360,
    circuitJson: [
      {
        type: "simulation_experiment",
        simulation_experiment_id: "dc",
        name: "DC current sweep",
        experiment_type: "spice_dc_sweep",
        dc_sweep_current_source_id: "source",
        dc_sweep_start: -2e-12,
        dc_sweep_stop: 2e-12,
        dc_sweep_step: 1e-12,
        dc_sweep_unit: "A",
      },
      {
        type: "simulation_dc_sweep_voltage_graph",
        simulation_dc_sweep_voltage_graph_id: "out",
        simulation_experiment_id: "dc",
        simulation_voltage_probe_id: "probe",
        name: "V(out)",
        sweep_unit: "A",
        sweep_values: [-2e-12, -1e-12, 0, 1e-12, 2e-12],
        voltage_levels: [3.2999998, 3.2999999, 3.3, 3.3000001, 3.3000002],
      },
    ],
  })

  expect(labels(svg, "x")).toEqual(["-2e-12", "-1e-12", "0", "1e-12", "2e-12"])
  expect(svg).toContain(">DC Sweep (A)<")
  const volts = labels(svg, "y").map(Number)
  expect(volts).toContain(3.2999999)
  expect(volts).toContain(3.3000001)
  expect(new Set(volts).size).toBe(volts.length)
  await expect(svg).toMatchSvgSnapshot(import.meta.path, "picoamp-dc-sweep")
})

test("distinct time limits survive even below the old absolute deduplication tolerance", () => {
  const axis = buildTimeAxisInfo({
    values: [0, 4e-13],
    graphs: [
      {
        type: "simulation_transient_voltage_graph",
        simulation_experiment_id: "tiny",
        simulation_transient_voltage_graph_id: "out",
        start_time_ms: 0,
        end_time_ms: 4e-13,
        time_per_step: 1e-13,
        voltage_levels: [0, 1, 2, 3, 4],
      },
    ],
  })
  expect(axis.ticks).toEqual([0, 1e-13, 2e-13, 3e-13, 4e-13])
})

test("the ticks of a small signal on a DC offset stay distinct", () => {
  const axis = buildAxisInfo([1, 1.0000000000004])
  const ticks = axis.ticks.map((tick) => Number(formatTickLabel(tick, axis)))
  expect(ticks.length).toBeGreaterThan(2)
  expect(ticks.every((tick, i) => i === 0 || tick > ticks[i - 1]!)).toBe(true)
  expect(axis.domainMin).toBeLessThanOrEqual(1)
  expect(axis.domainMax).toBeGreaterThanOrEqual(1.0000000000004)
})

test("linear scales keep distinguishable sub-femtoamp samples apart", () => {
  const scale = createLinearScale(-1e-17, 1e-17, 0, 100)
  expect([-1e-17, 0, 1e-17].map(scale)).toEqual([0, 50, 100])
})

test("an AC sweep labels frequencies in Hz, not their logarithms", () => {
  const svg = convertCircuitJsonToSimulationGraphSvg({
    simulation_experiment_id: "ac",
    circuitJson: [
      {
        type: "simulation_ac_sweep_voltage_graph",
        simulation_ac_sweep_voltage_graph_id: "out",
        simulation_experiment_id: "ac",
        simulation_voltage_probe_id: "probe",
        name: "V(out)",
        frequencies_hz: [1e-9, 1e-8, 1e-7, 1e-6, 1e-5, 1e-4],
        complex_voltages: [1, 2, 3, 4, 5, 6].map((re) => ({ re, im: 0 })),
      },
    ],
  })
  expect(labels(svg, "x").map(Number)).toEqual([
    1e-9, 1e-8, 1e-7, 1e-6, 1e-5, 1e-4,
  ])
  expect(svg).toContain(">Frequency (Hz)<")
})
