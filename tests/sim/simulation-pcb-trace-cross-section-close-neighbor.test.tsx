import { expect, test } from "bun:test"
import {
  type AnyCircuitElement,
  type PcbTrace,
  type PcbTraceRoutePointWire,
  simulation_pcb_trace_cross_section,
} from "circuit-json"
import { getTestFixture } from "tests/fixtures/get-test-fixture"
import { convertCircuitJsonToSimulationPcbTraceCrossSectionSvg } from "lib/index"

// A 0.35 mm pitch over a full six-dielectric stack: the neighbour's label would
// overlap the selected trace's, and the table needs more than the default height.
test("simulation pcb trace cross-section with a close neighbour over a six-dielectric stack", async () => {
  const { circuit } = getTestFixture()
  circuit.add(
    <board width="12mm" height="6mm" layers={4}>
      <resistor
        name="R1"
        resistance="33"
        footprint="0402"
        pcbX={-4}
        pcbY={0.5}
      />
      <resistor
        name="R2"
        resistance="50"
        footprint="0402"
        pcbX={4}
        pcbY={0.5}
      />
      <resistor
        name="R3"
        resistance="33"
        footprint="0402"
        pcbX={-4}
        pcbY={-0.5}
      />
      <resistor
        name="R4"
        resistance="50"
        footprint="0402"
        pcbX={4}
        pcbY={-0.5}
      />
      {/* pcbPath points are relative to the starting pad at x = -3.49. */}
      <trace
        from=".R1 > .pin2"
        to=".R2 > .pin1"
        pcbPath={[
          { x: 1, y: -0.325 },
          { x: 6, y: -0.325 },
        ]}
      />
      <trace
        from=".R3 > .pin2"
        to=".R4 > .pin1"
        pcbPath={[
          { x: 1, y: 0.325 },
          { x: 6, y: 0.325 },
        ]}
      />
    </board>,
  )
  await circuit.renderUntilSettled()
  const circuitJson = circuit.getCircuitJson() as AnyCircuitElement[]
  const [upperTrace, lowerTrace] = circuitJson
    .filter((element): element is PcbTrace => element.type === "pcb_trace")
    .sort((a, b) => wirePoints(b)[1]!.y - wirePoints(a)[1]!.y)
  const [, start, end] = wirePoints(upperTrace!)
  const crossSection = simulation_pcb_trace_cross_section.parse({
    type: "simulation_pcb_trace_cross_section",
    simulation_pcb_transient_channel_simulation_id: "simulation_dq",
    pcb_trace_id: upperTrace!.pcb_trace_id,
    layer: "top",
    start: { x: start!.x, y: start!.y },
    end: { x: end!.x, y: end!.y },
    // The span runs along +x, so the trace below it sits on the right (+x across the span).
    conductors: [
      {
        pcb_trace_id: upperTrace!.pcb_trace_id,
        x: 0,
        z: 1.565,
        width: 0.1,
        thickness: "35um",
      },
      {
        pcb_trace_id: lowerTrace!.pcb_trace_id,
        x: 0.35,
        z: 1.565,
        width: 0.1,
        thickness: "35um",
      },
    ],
    reference_planes: [{ layer: "bottom", z: 0.035 }],
    dielectric_layers: [
      { z: 0.035, thickness: "55um", relative_permittivity: 3.3 },
      { z: 0.09, thickness: "99.4um", relative_permittivity: 4.1 },
      { z: 0.1894, thickness: "15.2um", relative_permittivity: 4.1 },
      {
        z: 0.2046,
        thickness: "1.265mm",
        relative_permittivity: 4.42,
        material_name: "NP-155F core",
      },
      { z: 1.4696, thickness: "15.2um", relative_permittivity: 4.1 },
      { z: 1.4848, thickness: "80.2um", relative_permittivity: 4.1 },
    ],
    matrices: [
      {
        frequency_hz: 1e9,
        resistance_ohms_per_meter: [
          [48.1, 3.2],
          [3.2, 48.1],
        ],
        inductance_henries_per_meter: [
          [520e-9, 160e-9],
          [160e-9, 520e-9],
        ],
        capacitance_farads_per_meter: [
          [62e-12, -11e-12],
          [-11e-12, 62e-12],
        ],
        conductance_siemens_per_meter: [
          [1.9e-3, -3.4e-4],
          [-3.4e-4, 1.9e-3],
        ],
      },
    ],
  })

  const svg = convertCircuitJsonToSimulationPcbTraceCrossSectionSvg([
    ...circuitJson,
    crossSection,
  ])

  expect(svg).toMatchSvgSnapshot(import.meta.path)
})

function wirePoints(trace: PcbTrace): PcbTraceRoutePointWire[] {
  return trace.route.filter(
    (point): point is PcbTraceRoutePointWire => point.route_type === "wire",
  )
}
