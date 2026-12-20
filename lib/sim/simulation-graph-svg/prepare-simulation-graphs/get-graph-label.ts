import {
  type SimulationProbe,
  type SimulationScopeTraceDisplay,
  type SimulationTransientGraph,
  getGraphId,
  isCurrentGraph,
} from "../simulation-graph-svg-shared"
import { getStringProperty } from "./get-string-property"

const trimNonEmpty = (value?: string): string | undefined => {
  const trimmed = value?.trim()
  return trimmed && trimmed.length > 0 ? trimmed : undefined
}

export function getGraphLabel(
  graph: SimulationTransientGraph,
  probe: SimulationProbe | undefined,
  scopeTraceDisplay: SimulationScopeTraceDisplay | undefined,
  sourceComponentIdToProbeName: Map<string, string>,
): string {
  const prefix = isCurrentGraph(graph) ? "I" : "V"
  const displayName = trimNonEmpty(scopeTraceDisplay?.displayName)
  if (displayName) return displayName
  const graphName = trimNonEmpty(graph.name)
  if (graph.simulation_parameter_sweep_coordinate && graphName) {
    return graphName
  }
  const probeNameFromProbe = trimNonEmpty(probe?.name)
  if (probeNameFromProbe) return `${prefix}(${probeNameFromProbe})`

  const sourceProbeName = trimNonEmpty(
    getStringProperty(graph, "source_probe_name"),
  )
  if (sourceProbeName) return `${prefix}(${sourceProbeName})`

  if (graph.source_component_id) {
    const probeName = trimNonEmpty(
      sourceComponentIdToProbeName.get(graph.source_component_id),
    )
    if (probeName) return `${prefix}(${probeName})`
  }

  if (graphName) return graphName
  if (graph.source_component_id) return `Probe ${graph.source_component_id}`
  return getGraphId(graph)
}
