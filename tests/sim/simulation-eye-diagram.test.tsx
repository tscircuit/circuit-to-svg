import { expect, test } from "bun:test"
import { simulation } from "@tscircuit/core"
import type {
  AnyCircuitElement,
  SimulationPcbDriverReceiverChannel,
  SimulationSignalWaveformResult,
} from "circuit-json"
import { convertCircuitJsonToSimulationEyeDiagramSvg } from "lib"
import { getTestFixture } from "tests/fixtures/get-test-fixture"

const IBIS_MODEL_ASSET = {
  mimetype: "text/plain",
  project_relative_path: "models/io.ibs",
  url: "models/io.ibs",
}

/**
 * Receiver voltage for a bit sequence. Each transition arrives after the
 * channel delay, with a little edge-to-edge jitter, and settles with a
 * slightly underdamped second-order response, so short bit runs do not fully
 * settle before the next edge.
 */
function createReceiverWaveform({
  bits,
  unitIntervalMs,
  channelDelayMs,
  highVoltage,
}: {
  bits: number[]
  unitIntervalMs: number
  channelDelayMs: number
  highVoltage: number
}): Pick<SimulationSignalWaveformResult, "timestamps_ms" | "voltage_levels"> {
  const sampleIntervalMs = unitIntervalMs / 40
  const dampingRatio = 0.7
  const naturalRadiansPerMs = 5 / unitIntervalMs
  const decayPerMs = dampingRatio * naturalRadiansPerMs
  const ringingRadiansPerMs =
    naturalRadiansPerMs * Math.sqrt(1 - dampingRatio ** 2)
  const getStepResponse = (elapsedMs: number) =>
    1 -
    Math.exp(-decayPerMs * elapsedMs) *
      (Math.cos(ringingRadiansPerMs * elapsedMs) +
        (decayPerMs / ringingRadiansPerMs) *
          Math.sin(ringingRadiansPerMs * elapsedMs))

  const sampleCount = Math.round(
    (bits.length * unitIntervalMs) / sampleIntervalMs,
  )
  const timestampsMs: number[] = []
  const voltageLevels: number[] = []
  for (let sampleIndex = 0; sampleIndex <= sampleCount; sampleIndex++) {
    const timeMs = sampleIndex * sampleIntervalMs
    let voltage = bits[0]! * highVoltage
    for (let bitIndex = 1; bitIndex < bits.length; bitIndex++) {
      const step = (bits[bitIndex]! - bits[bitIndex - 1]!) * highVoltage
      const jitterMs = 0.04 * unitIntervalMs * Math.sin(bitIndex * 2.3)
      const elapsedMs =
        timeMs - bitIndex * unitIntervalMs - channelDelayMs - jitterMs
      if (step !== 0 && elapsedMs > 0) {
        voltage += step * getStepResponse(elapsedMs)
      }
    }
    timestampsMs.push(timeMs)
    voltageLevels.push(voltage)
  }
  return { timestamps_ms: timestampsMs, voltage_levels: voltageLevels }
}

test("simulation eye diagram folds the receiver waveform into two unit intervals", async () => {
  const { circuit } = getTestFixture()
  circuit.add(
    <board width="30mm" height="12mm" fabricatorPreset="jlcpcb_standard">
      <chip name="U1" footprint="soic8" pcbX={-10} />
      <chip name="U2" footprint="soic8" pcbX={10} />
      <simulation.ibismodel
        componentRef=".U1"
        ibisModelAsset={IBIS_MODEL_ASSET}
        ibisComponentName="IO"
        ibisPinNameToPortLabel={{ "1": "pin1" }}
      />
      <simulation.ibismodel
        componentRef=".U2"
        ibisModelAsset={IBIS_MODEL_ASSET}
        ibisComponentName="IO"
        ibisPinNameToPortLabel={{ "1": "pin1" }}
      />
      <trace from=".U1 > .pin1" to=".U2 > .pin1" />
      <simulation.pcbtransientchannelsimulation name="SI" bitRate="1Gbps">
        <simulation.pcbdriverreceiverchannel
          name="DQ0"
          driverRef=".U1 > .pin1"
          receiverRef=".U2 > .pin1"
        />
      </simulation.pcbtransientchannelsimulation>
      <simulation.eyediagram name="Receiver eye" simulationRef="SI" />
    </board>,
  )
  await circuit.renderUntilSettled()
  const circuitJson = circuit.getCircuitJson() as AnyCircuitElement[]

  // Core declares the channel and eye; the transient solver that records
  // waveforms is not part of core, so the receiver recording is added here.
  const channel = circuitJson.find(
    (element): element is SimulationPcbDriverReceiverChannel =>
      element.type === "simulation_pcb_driver_receiver_channel",
  )!
  const receiver = channel.receivers[0]!
  if (!("source_port_id" in receiver)) throw new Error("Expected one pin")
  const unitIntervalMs = 1000 / channel.bit_rate_bps
  const receiverWaveform: SimulationSignalWaveformResult = {
    type: "simulation_signal_waveform_result",
    simulation_signal_waveform_result_id: "simulation_signal_waveform_result_0",
    simulation_pcb_driver_receiver_channel_id:
      channel.simulation_pcb_driver_receiver_channel_id,
    source_port_id: receiver.source_port_id,
    ...createReceiverWaveform({
      bits: [0, 1, 0, 0, 1, 1, 1, 0, 1, 0, 1, 1, 0, 0, 0, 1, 0, 1],
      unitIntervalMs,
      channelDelayMs: unitIntervalMs * 0.2,
      highVoltage: 3.3,
    }),
  }

  const svg = convertCircuitJsonToSimulationEyeDiagramSvg([
    ...circuitJson,
    receiverWaveform,
  ])

  expect(svg).toMatchSvgSnapshot(import.meta.path)
  expect(() =>
    convertCircuitJsonToSimulationEyeDiagramSvg(circuitJson),
  ).toThrow(
    `No simulation_signal_waveform_result for receiver port "${receiver.source_port_id}"`,
  )
})
