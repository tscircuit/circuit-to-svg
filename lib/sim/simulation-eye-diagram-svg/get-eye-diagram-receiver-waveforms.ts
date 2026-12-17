import type {
  AnyCircuitElement,
  SimulationEyeDiagram,
  SimulationPcbDriverReceiverChannel,
  SimulationSignalWaveformResult,
} from "circuit-json"

export interface EyeDiagramReceiverWaveform {
  channel: SimulationPcbDriverReceiverChannel
  receiverIndex: number
  waveform: SimulationSignalWaveformResult
}

export function getSimulationEyeDiagram(
  circuitJson: AnyCircuitElement[],
  simulationEyeDiagramId: string | undefined,
): SimulationEyeDiagram {
  const eyeDiagrams = circuitJson.filter(
    (element): element is SimulationEyeDiagram =>
      element.type === "simulation_eye_diagram",
  )
  const eyeDiagram =
    simulationEyeDiagramId === undefined
      ? eyeDiagrams[0]
      : eyeDiagrams.find(
          (candidate) =>
            candidate.simulation_eye_diagram_id === simulationEyeDiagramId,
        )
  if (!eyeDiagram) {
    throw new Error(
      simulationEyeDiagramId === undefined
        ? "Circuit JSON has no simulation_eye_diagram"
        : `simulation_eye_diagram "${simulationEyeDiagramId}" was not found`,
    )
  }
  return eyeDiagram
}

/**
 * Find the receiver waveforms an eye diagram draws. Channels come from
 * `simulation_pcb_driver_receiver_channel_ids`, or, when that is omitted,
 * every driven channel of the simulation (constant patterns and disabled
 * drivers are skipped, as circuit-json documents for that case).
 */
export function getEyeDiagramReceiverWaveforms(
  circuitJson: AnyCircuitElement[],
  eyeDiagram: SimulationEyeDiagram,
): EyeDiagramReceiverWaveform[] {
  const simulationChannels = circuitJson.filter(
    (element): element is SimulationPcbDriverReceiverChannel =>
      element.type === "simulation_pcb_driver_receiver_channel" &&
      element.simulation_pcb_transient_channel_simulation_id ===
        eyeDiagram.simulation_pcb_transient_channel_simulation_id,
  )
  const channels = eyeDiagram.simulation_pcb_driver_receiver_channel_ids
    ? eyeDiagram.simulation_pcb_driver_receiver_channel_ids.map((channelId) => {
        const channel = simulationChannels.find(
          (candidate) =>
            candidate.simulation_pcb_driver_receiver_channel_id === channelId,
        )
        if (!channel) {
          throw new Error(
            `simulation_eye_diagram "${eyeDiagram.simulation_eye_diagram_id}" references simulation_pcb_driver_receiver_channel "${channelId}", which is not in its simulation`,
          )
        }
        return channel
      })
    : simulationChannels.filter(isDrivenChannel)
  if (channels.length === 0) {
    throw new Error(
      `simulation_eye_diagram "${eyeDiagram.simulation_eye_diagram_id}" has no driven simulation_pcb_driver_receiver_channel`,
    )
  }

  const waveforms = circuitJson.filter(
    (element): element is SimulationSignalWaveformResult =>
      element.type === "simulation_signal_waveform_result",
  )
  return channels.flatMap((channel) =>
    channel.receivers.map((receiver, receiverIndex) => {
      if (!("source_port_id" in receiver)) {
        throw new Error(
          `simulation_pcb_driver_receiver_channel "${channel.simulation_pcb_driver_receiver_channel_id}" has a differential receiver; differential eye diagrams are not supported yet`,
        )
      }
      const sourcePortId = receiver.source_port_id
      const waveform = waveforms.find(
        (candidate) =>
          candidate.simulation_pcb_driver_receiver_channel_id ===
            channel.simulation_pcb_driver_receiver_channel_id &&
          candidate.source_port_id === sourcePortId,
      )
      if (!waveform) {
        throw new Error(
          `No simulation_signal_waveform_result for receiver port "${sourcePortId}" of simulation_pcb_driver_receiver_channel "${channel.simulation_pcb_driver_receiver_channel_id}"`,
        )
      }
      return { channel, receiverIndex, waveform }
    }),
  )
}

function isDrivenChannel(channel: SimulationPcbDriverReceiverChannel): boolean {
  return (
    channel.driver_disabled !== true &&
    !/^(0+|1+)$/.test(channel.pattern.replace(/\s/g, ""))
  )
}
