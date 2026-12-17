import { expect, test } from "bun:test"
import {
  type AnyCircuitElement,
  type PcbTrace,
  type PcbTraceRoutePointWire,
  simulation_pcb_trace_cross_section,
} from "circuit-json"
import { getTestFixture } from "tests/fixtures/get-test-fixture"
import { convertCircuitJsonToSimulationPcbTraceCrossSectionSvg } from "lib/index"

test("simulation pcb trace cross-section beside its recorded line values", async () => {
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
      <trace from=".R1 > .pin2" to=".R2 > .pin1" />
      <trace from=".R3 > .pin2" to=".R4 > .pin1" />
    </board>,
  )
  await circuit.renderUntilSettled()
  const circuitJson = circuit.getCircuitJson() as AnyCircuitElement[]
  const [upperTrace, lowerTrace] = circuitJson
    .filter((element): element is PcbTrace => element.type === "pcb_trace")
    .sort((a, b) => wirePoints(b)[0]!.y - wirePoints(a)[0]!.y)
  const upperRoute = wirePoints(upperTrace!)
  const crossSection = simulation_pcb_trace_cross_section.parse({
    type: "simulation_pcb_trace_cross_section",
    simulation_pcb_transient_channel_simulation_id: "simulation_dq",
    pcb_trace_id: upperTrace!.pcb_trace_id,
    layer: "top",
    start: { x: upperRoute[0]!.x, y: upperRoute[0]!.y },
    end: {
      x: upperRoute[upperRoute.length - 1]!.x,
      y: upperRoute[upperRoute.length - 1]!.y,
    },
    // The span runs along +x, so the trace below it sits on the right (+x across the span).
    conductors: [
      {
        pcb_trace_id: upperTrace!.pcb_trace_id,
        x: 0,
        z: 1.6,
        width: 0.15,
        thickness: "35um",
      },
      {
        pcb_trace_id: lowerTrace!.pcb_trace_id,
        x: 1,
        z: 1.6,
        width: 0.15,
        thickness: "35um",
      },
    ],
    reference_planes: [{ layer: "inner1", z: 1.5006 }],
    dielectric_layers: [
      {
        z: 1.5006,
        thickness: "99.4um",
        relative_permittivity: 4.1,
        material_name: "3313 RC57%",
      },
    ],
    matrices: [
      {
        frequency_hz: 1e9,
        resistance_ohms_per_meter: [
          [38.1, 2.4],
          [2.4, 38.1],
        ],
        inductance_henries_per_meter: [
          [310e-9, 41e-9],
          [41e-9, 310e-9],
        ],
        capacitance_farads_per_meter: [
          [110e-12, -9.5e-12],
          [-9.5e-12, 110e-12],
        ],
        conductance_siemens_per_meter: [
          [2.8e-3, -2.4e-4],
          [-2.4e-4, 2.8e-3],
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
