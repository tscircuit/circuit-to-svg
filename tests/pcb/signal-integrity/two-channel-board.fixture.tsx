import { Circuit } from "@tscircuit/core"
import type {
  AnyCircuitElement,
  PcbTrace,
  SimulationPcbTraceCrossSection,
} from "circuit-json"
import { Fragment } from "react"

export const TWO_CHANNEL_SVG_SIZE = { width: 800, height: 400 }

/** Both channels run straight, jog up 1 mm, then run straight into RX. */
const RX_OFFSET_Y = 1
const JOG = [
  { x: 10, y: 0 },
  { x: 10 + RX_OFFSET_Y, y: RX_OFFSET_Y },
]

const CHANNELS = [
  { name: "DQ0", y: 0.6 },
  { name: "DQ1", y: -0.6 },
]

/** Two parallel routed channels, TX.DQ0 → RX.DQ0 and TX.DQ1 → RX.DQ1. */
export async function renderTwoChannelBoard(): Promise<AnyCircuitElement[]> {
  const circuit = new Circuit({ platform: { drcChecksDisabled: true } })
  circuit.add(
    <board width={28} height={10} routeRemaining={false}>
      {CHANNELS.map(({ name, y }) => (
        <Fragment key={name}>
          <testpoint
            name={`TX_${name}`}
            footprintVariant="pad"
            padDiameter={0.65}
            doNotPlace
            pcbX={-12}
            pcbY={y}
          />
          <testpoint
            name={`RX_${name}`}
            footprintVariant="pad"
            padDiameter={0.65}
            doNotPlace
            pcbX={12}
            pcbY={y + RX_OFFSET_Y}
          />
          <trace
            name={name}
            from={`.TX_${name} > .pin1`}
            to={`.RX_${name} > .pin1`}
            thickness="0.24mm"
            pcbPath={JOG}
          />
        </Fragment>
      ))}
    </board>,
  )
  await circuit.renderUntilSettled()
  return circuit
    .getCircuitJson()
    .filter(
      (element) =>
        element.type !== "pcb_silkscreen_text" || !element.pcb_component_id,
    )
}

/** Look up the routed trace of a named channel, as a caller would. */
export function getChannelPcbTrace(
  circuitJson: AnyCircuitElement[],
  channelName: string,
): PcbTrace {
  const sourceTrace = circuitJson.find(
    (element) =>
      element.type === "source_trace" && element.name === channelName,
  )
  const pcbTrace = circuitJson.find(
    (element): element is PcbTrace =>
      element.type === "pcb_trace" &&
      sourceTrace?.type === "source_trace" &&
      element.source_trace_id === sourceTrace.source_trace_id,
  )
  if (!pcbTrace) throw new Error(`No pcb_trace routed for ${channelName}`)
  return pcbTrace
}

/**
 * Core does not produce simulation_pcb_trace_cross_section records yet, so
 * the fixture appends one for the first straight span of DQ0, with DQ1 as
 * the neighbouring conductor.
 */
export function createCrossSectionOfFirstChannelSpan(
  circuitJson: AnyCircuitElement[],
): SimulationPcbTraceCrossSection {
  const dq0 = getChannelPcbTrace(circuitJson, "DQ0")
  const dq1 = getChannelPcbTrace(circuitJson, "DQ1")
  const [start, end] = dq0.route
  if (start?.route_type !== "wire" || end?.route_type !== "wire")
    throw new Error("Expected DQ0 to start with a straight wire span")
  const conductorZ = 1.6
  return {
    type: "simulation_pcb_trace_cross_section",
    simulation_pcb_trace_cross_section_id: "cross_section_dq0_span_0",
    simulation_pcb_transient_channel_simulation_id: "channel_simulation_0",
    pcb_trace_id: dq0.pcb_trace_id,
    layer: start.layer,
    start: { x: start.x, y: start.y },
    end: { x: end.x, y: end.y },
    conductors: [
      {
        pcb_trace_id: dq0.pcb_trace_id,
        x: 0,
        z: conductorZ,
        width: start.width,
        thickness: 0.035,
      },
      {
        pcb_trace_id: dq1.pcb_trace_id,
        x: -1.2,
        z: conductorZ,
        width: start.width,
        thickness: 0.035,
      },
    ],
    reference_planes: [{ layer: "bottom", z: 0.035 }],
    dielectric_layers: [
      { z: 0.035, thickness: 1.565, relative_permittivity: 4.5 },
    ],
  }
}
