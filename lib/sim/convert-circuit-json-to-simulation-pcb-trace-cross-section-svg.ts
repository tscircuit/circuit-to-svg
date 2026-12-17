import type {
  AnyCircuitElement,
  SimulationPcbTraceCrossSection,
} from "circuit-json"
import { CIRCUIT_TO_SVG_VERSION } from "lib/package-version"
import {
  createSvgElement,
  createSvgRect,
  createSvgText,
} from "lib/pcb/stackup/create-stackup-svg-objects"
import type { SvgObject } from "lib/svg-object"
import { stringifySvg } from "lib/utils/stringify-svg"
import { formatNumber } from "lib/utils/svg-object-utils"
import {
  CROSS_SECTION_COLORS,
  createCrossSectionDrawingSvgObjects,
  createDimensionArrowMarker,
} from "./pcb-trace-cross-section/create-cross-section-drawing-svg-objects"
import { createCrossSectionPropertyRows } from "./pcb-trace-cross-section/create-cross-section-property-rows"

export interface SimulationPcbTraceCrossSectionSvgOptions {
  /** Defaults to the first simulation_pcb_trace_cross_section in document order. */
  simulationPcbTraceCrossSectionId?: string
  /** Output pixels; defaults to the diagram size. */
  width?: number
  height?: number
  includeVersion?: boolean
}

const DIAGRAM_WIDTH = 960
const DIAGRAM_HEIGHT = 320
const DRAWING_LEFT = 32
const DRAWING_WIDTH = 600
/** Screen y of the board's lowest drawn height, leaving room for plane labels below. */
const DRAWING_BOTTOM = 270
const TABLE_LEFT = 680
const TABLE_RIGHT = 928
const TABLE_FIRST_ROW_Y = 44
const TABLE_ROW_HEIGHT = 24

/** Draw one solved trace span to scale beside a table of its recorded geometry and per-metre line values. */
export function convertCircuitJsonToSimulationPcbTraceCrossSectionSvg(
  circuitJson: AnyCircuitElement[],
  options: SimulationPcbTraceCrossSectionSvgOptions = {},
): string {
  const crossSection = findCrossSection({
    circuitJson,
    simulationPcbTraceCrossSectionId: options.simulationPcbTraceCrossSectionId,
  })
  const children: SvgObject[] = [
    createSvgElement({
      tagName: "defs",
      children: [createDimensionArrowMarker()],
    }),
    createSvgRect({
      x: 0,
      y: 0,
      width: DIAGRAM_WIDTH,
      height: DIAGRAM_HEIGHT,
      attributes: { fill: "#ffffff" },
    }),
    ...createCrossSectionDrawingSvgObjects({
      crossSection,
      area: {
        left: DRAWING_LEFT,
        width: DRAWING_WIDTH,
        bottom: DRAWING_BOTTOM,
      },
    }),
    ...createPropertyTableSvgObjects({ crossSection }),
  ]
  const attributes: Record<string, string> = {
    xmlns: "http://www.w3.org/2000/svg",
    width: formatNumber(options.width ?? DIAGRAM_WIDTH),
    height: formatNumber(options.height ?? DIAGRAM_HEIGHT),
    viewBox: `0 0 ${DIAGRAM_WIDTH} ${DIAGRAM_HEIGHT}`,
    role: "img",
    "aria-label": "Physical cross-section of a solved trace span",
    "font-family": "Arial, Helvetica, sans-serif",
    "font-size": "13",
    fill: CROSS_SECTION_COLORS.text,
    "data-simulation-pcb-trace-cross-section-id":
      crossSection.simulation_pcb_trace_cross_section_id,
  }
  if (options.includeVersion)
    attributes["data-circuit-to-svg-version"] = CIRCUIT_TO_SVG_VERSION
  return stringifySvg(
    createSvgElement({ tagName: "svg", attributes, children }),
  )
}

function findCrossSection({
  circuitJson,
  simulationPcbTraceCrossSectionId,
}: {
  circuitJson: AnyCircuitElement[]
  simulationPcbTraceCrossSectionId?: string
}): SimulationPcbTraceCrossSection {
  const crossSections = circuitJson.filter(
    (element): element is SimulationPcbTraceCrossSection =>
      element.type === "simulation_pcb_trace_cross_section",
  )
  if (simulationPcbTraceCrossSectionId === undefined) {
    const firstCrossSection = crossSections[0]
    if (!firstCrossSection)
      throw new Error("Circuit JSON has no simulation_pcb_trace_cross_section")
    return firstCrossSection
  }
  const crossSection = crossSections.find(
    (element) =>
      element.simulation_pcb_trace_cross_section_id ===
      simulationPcbTraceCrossSectionId,
  )
  if (!crossSection)
    throw new Error(
      `simulation_pcb_trace_cross_section '${simulationPcbTraceCrossSectionId}' not found`,
    )
  return crossSection
}

function createPropertyTableSvgObjects({
  crossSection,
}: {
  crossSection: SimulationPcbTraceCrossSection
}): SvgObject[] {
  const rows = createCrossSectionPropertyRows({ crossSection })
  return rows.flatMap(([label, reading], index) => {
    const y = TABLE_FIRST_ROW_Y + index * TABLE_ROW_HEIGHT
    return [
      createSvgText({
        textContent: label,
        x: TABLE_LEFT,
        y,
        attributes: { fill: CROSS_SECTION_COLORS.dimension },
      }),
      createSvgText({
        textContent: reading,
        x: TABLE_RIGHT,
        y,
        attributes: { "text-anchor": "end", fill: "#1e293b" },
      }),
      createSvgElement({
        tagName: "line",
        attributes: {
          x1: formatNumber(TABLE_LEFT),
          x2: formatNumber(TABLE_RIGHT),
          y1: formatNumber(y + 8),
          y2: formatNumber(y + 8),
          stroke: "#edf0f3",
        },
      }),
    ]
  })
}
