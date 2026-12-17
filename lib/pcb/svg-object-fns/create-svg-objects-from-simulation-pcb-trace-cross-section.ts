import type {
  AnyCircuitElement,
  SimulationPcbTraceCrossSection,
} from "circuit-json"
import type { SvgObject } from "lib/svg-object"
import type { PcbContext } from "../convert-circuit-json-to-pcb-svg"
import { createPcbTraceStroke } from "./create-pcb-trace-stroke"

/** Drawn 10% wider than the conductor, as the phase skew overlay is, so the colour covers the copper edges. */
const SPAN_WIDTH_FACTOR = 1.1
/** The cut mark is half as wide as the conductor so it reads as a line across the copper. */
const CUT_MARK_WIDTH_FACTOR = 0.5
const CROSS_SECTION_COLOR = "rgb(37, 99, 235)"
const CROSS_SECTION_CLASS = "simulation-pcb-trace-cross-section"
const CROSS_SECTION_TYPE = "simulation_pcb_trace_cross_section"

/**
 * Draw the span a cross-section was solved for over its trace, and a cut mark
 * across its conductors at the middle of the span.
 */
export function createSvgObjectsFromSimulationPcbTraceCrossSection({
  elements,
  simulationPcbTraceCrossSectionId,
  ctx: { layer, transform },
}: {
  elements: readonly AnyCircuitElement[]
  simulationPcbTraceCrossSectionId: string
  ctx: Pick<PcbContext, "layer" | "transform">
}): SvgObject[] {
  const crossSection = elements.find(
    (element): element is SimulationPcbTraceCrossSection =>
      element.type === CROSS_SECTION_TYPE &&
      element.simulation_pcb_trace_cross_section_id ===
        simulationPcbTraceCrossSectionId,
  )
  if (!crossSection) {
    throw new Error(
      `highlightedSimulationPcbTraceCrossSectionId: no simulation_pcb_trace_cross_section with simulation_pcb_trace_cross_section_id '${simulationPcbTraceCrossSectionId}'`,
    )
  }
  const spanConductor = crossSection.conductors.find(
    (conductor) => conductor.pcb_trace_id === crossSection.pcb_trace_id,
  )
  if (!spanConductor) {
    throw new Error(
      `simulation_pcb_trace_cross_section '${simulationPcbTraceCrossSectionId}' has no conductor for its pcb_trace_id '${crossSection.pcb_trace_id}'`,
    )
  }
  if (layer && crossSection.layer !== layer) return []

  const { start, end } = crossSection
  const spanLength = Math.hypot(end.x - start.x, end.y - start.y)
  if (spanLength === 0) {
    throw new Error(
      `simulation_pcb_trace_cross_section '${simulationPcbTraceCrossSectionId}' has the same start and end`,
    )
  }
  // The conductors' x positions are measured across the span, so the cut mark
  // covers all of them, overhanging the outermost copper by one span conductor
  // width on each side. Which side positive x lies on is not needed because
  // the mark is symmetric about the span.
  const conductorReach = Math.max(
    ...crossSection.conductors.map(
      (conductor) => Math.abs(conductor.x) + conductor.width / 2,
    ),
  )
  const cutHalfLength = conductorReach + spanConductor.width
  const across = {
    x: -(end.y - start.y) / spanLength,
    y: (end.x - start.x) / spanLength,
  }
  const middle = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 }
  const style = {
    color: CROSS_SECTION_COLOR,
    className: CROSS_SECTION_CLASS,
    dataType: CROSS_SECTION_TYPE,
    shapeRendering: "geometricPrecision",
  }
  const identity = {
    "data-simulation-pcb-trace-cross-section-id":
      crossSection.simulation_pcb_trace_cross_section_id,
  }

  return [
    createPcbTraceStroke(
      {
        start,
        end,
        layer: crossSection.layer,
        width: spanConductor.width * SPAN_WIDTH_FACTOR,
      },
      transform,
      style,
      identity,
    ),
    createPcbTraceStroke(
      {
        start: {
          x: middle.x - across.x * cutHalfLength,
          y: middle.y - across.y * cutHalfLength,
        },
        end: {
          x: middle.x + across.x * cutHalfLength,
          y: middle.y + across.y * cutHalfLength,
        },
        layer: crossSection.layer,
        width: spanConductor.width * CUT_MARK_WIDTH_FACTOR,
      },
      transform,
      style,
      identity,
    ),
  ]
}
