import type { SimulationPcbTraceCrossSection } from "circuit-json"
import {
  createSvgElement,
  createSvgRect,
  createSvgText,
} from "lib/pcb/stackup/create-stackup-svg-objects"
import type { SvgObject } from "lib/svg-object"
import { formatNumber } from "lib/utils/svg-object-utils"
import { formatMeasurement } from "./format-measurement"

/** Colours matching the signal-integrity viewer's cross-section tab. */
export const CROSS_SECTION_COLORS = {
  dielectricFill: "#eff4f8",
  dielectricStroke: "#dce4eb",
  copperFill: "#eac199",
  copperStroke: "#a87a4d",
  referencePlane: "#bf8751",
  ownTraceStroke: "#2563eb",
  dimension: "#64748b",
  text: "#475569",
} as const

/** Copper shown beyond the outermost conductors on each side, in mm. */
const SIDE_MARGIN_MM = 0.3
/** Tallest the drawing may scale the board's height to, in pixels. */
const MAX_DRAWING_HEIGHT_PX = 150
/** Baseline y of the width dimension text, leaving room for its arrows. */
const DIMENSION_TEXT_Y = 30
const DIMENSION_LINE_Y = 47
/** Gap between a conductor's top and its label. */
const CONDUCTOR_LABEL_GAP_PX = 12
/** Estimated advance of one 13 px label character, used to keep conductor labels apart. */
const LABEL_CHARACTER_WIDTH_PX = 7.5
/** Dielectrics thinner than this on screen are not labelled inside. */
const MIN_LABELLED_DIELECTRIC_PX = 28

/** The drawing's area on the canvas in pixels. */
export interface CrossSectionDrawingArea {
  left: number
  width: number
  /** Screen y of the lowest drawn height. */
  bottom: number
}

/** Draw dielectrics, reference planes and conductors to scale, with the own trace's width dimensioned. */
export function createCrossSectionDrawingSvgObjects({
  crossSection,
  area,
}: {
  crossSection: SimulationPcbTraceCrossSection
  area: CrossSectionDrawingArea
}): SvgObject[] {
  const minX =
    Math.min(...crossSection.conductors.map((c) => c.x - c.width / 2)) -
    SIDE_MARGIN_MM
  const maxX =
    Math.max(...crossSection.conductors.map((c) => c.x + c.width / 2)) +
    SIDE_MARGIN_MM
  const heights = [
    ...crossSection.conductors.flatMap((c) => [c.z, c.z + c.thickness]),
    ...crossSection.reference_planes.map((plane) => plane.z),
    ...crossSection.dielectric_layers.flatMap((layer) => [
      layer.z,
      layer.z + layer.thickness,
    ]),
  ]
  const minZ = Math.min(...heights)
  const maxZ = Math.max(...heights)
  const pixelsPerMm = Math.min(
    area.width / (maxX - minX),
    MAX_DRAWING_HEIGHT_PX / (maxZ - minZ),
  )
  const offsetX = area.left + (area.width - (maxX - minX) * pixelsPerMm) / 2
  const toScreenX = (x: number) => offsetX + (x - minX) * pixelsPerMm
  const toScreenY = (z: number) => area.bottom - (z - minZ) * pixelsPerMm
  const left = toScreenX(minX)
  const right = toScreenX(maxX)

  const svgObjects: SvgObject[] = []
  for (const layer of crossSection.dielectric_layers) {
    const top = toScreenY(layer.z + layer.thickness)
    const height = layer.thickness * pixelsPerMm
    svgObjects.push(
      createSvgRect({
        x: left,
        y: top,
        width: right - left,
        height,
        attributes: {
          fill: CROSS_SECTION_COLORS.dielectricFill,
          stroke: CROSS_SECTION_COLORS.dielectricStroke,
        },
      }),
    )
    if (height < MIN_LABELLED_DIELECTRIC_PX) continue
    let label = `εr ${layer.relative_permittivity}`
    if (layer.material_name) label = `${layer.material_name} · ${label}`
    svgObjects.push(
      createSvgText({
        textContent: label,
        x: (left + right) / 2,
        y: top + height / 2 + 4,
        attributes: { "text-anchor": "middle" },
      }),
    )
  }
  for (const plane of crossSection.reference_planes) {
    const y = toScreenY(plane.z)
    svgObjects.push(
      createSvgElement({
        tagName: "line",
        attributes: {
          x1: formatNumber(left),
          x2: formatNumber(right),
          y1: formatNumber(y),
          y2: formatNumber(y),
          stroke: CROSS_SECTION_COLORS.referencePlane,
          "stroke-width": "3",
        },
      }),
      createSvgText({
        textContent: `Reference · ${plane.layer}`,
        x: right,
        y: y + 20,
        attributes: { "text-anchor": "end" },
      }),
    )
  }
  const placedLabels: LabelSpan[] = []
  for (const conductor of ownTraceFirst({ crossSection })) {
    const isOwnTrace = conductor.pcb_trace_id === crossSection.pcb_trace_id
    const x = toScreenX(conductor.x - conductor.width / 2)
    const y = toScreenY(conductor.z + conductor.thickness)
    const width = conductor.width * pixelsPerMm
    let stroke: string = CROSS_SECTION_COLORS.copperStroke
    let strokeWidth = "1"
    let label = "Neighbor"
    if (isOwnTrace) {
      stroke = CROSS_SECTION_COLORS.ownTraceStroke
      strokeWidth = "2"
      label = "Selected"
    }
    svgObjects.push(
      createSvgRect({
        x,
        y,
        width,
        height: conductor.thickness * pixelsPerMm,
        attributes: {
          fill: CROSS_SECTION_COLORS.copperFill,
          stroke,
          "stroke-width": strokeWidth,
        },
      }),
    )
    const span = labelSpan({ text: label, centerX: x + width / 2, y })
    if (placedLabels.some((placed) => labelsOverlap({ a: placed, b: span })))
      continue
    placedLabels.push(span)
    svgObjects.push(
      createSvgText({
        textContent: label,
        x: x + width / 2,
        y: y - CONDUCTOR_LABEL_GAP_PX,
        attributes: { "text-anchor": "middle" },
      }),
    )
  }
  const ownConductor = crossSection.conductors.find(
    (conductor) => conductor.pcb_trace_id === crossSection.pcb_trace_id,
  )!
  svgObjects.push(
    ...createWidthDimensionSvgObjects({
      left: toScreenX(ownConductor.x - ownConductor.width / 2),
      right: toScreenX(ownConductor.x + ownConductor.width / 2),
      top: toScreenY(ownConductor.z + ownConductor.thickness),
      widthMm: ownConductor.width,
    }),
  )
  return svgObjects
}

/** A conductor label's estimated horizontal extent and baseline, in pixels. */
interface LabelSpan {
  left: number
  right: number
  y: number
}

/** Conductors in record order, with the span's own trace moved first so its label always shows. */
function ownTraceFirst({
  crossSection,
}: {
  crossSection: SimulationPcbTraceCrossSection
}): SimulationPcbTraceCrossSection["conductors"] {
  const own = crossSection.conductors.filter(
    (conductor) => conductor.pcb_trace_id === crossSection.pcb_trace_id,
  )
  const others = crossSection.conductors.filter(
    (conductor) => conductor.pcb_trace_id !== crossSection.pcb_trace_id,
  )
  return [...own, ...others]
}

/** Estimate where a centred label sits above a conductor whose top is at `y`. */
function labelSpan({
  text,
  centerX,
  y,
}: {
  text: string
  centerX: number
  y: number
}): LabelSpan {
  const halfWidth = (text.length * LABEL_CHARACTER_WIDTH_PX) / 2
  return { left: centerX - halfWidth, right: centerX + halfWidth, y }
}

/** Labels on the same baseline collide when their extents meet. */
function labelsOverlap({ a, b }: { a: LabelSpan; b: LabelSpan }): boolean {
  return a.y === b.y && a.left < b.right && b.left < a.right
}

/** Witness lines, a double-headed arrow and the width reading above the own trace. */
function createWidthDimensionSvgObjects({
  left,
  right,
  top,
  widthMm,
}: {
  left: number
  right: number
  top: number
  widthMm: number
}): SvgObject[] {
  const lineAttributes = {
    stroke: CROSS_SECTION_COLORS.dimension,
    "stroke-width": "1",
  }
  const witnessTop = DIMENSION_LINE_Y - 7
  const witnessBottom = top - CONDUCTOR_LABEL_GAP_PX - 14
  return [
    createSvgElement({
      tagName: "line",
      attributes: {
        x1: formatNumber(left),
        x2: formatNumber(left),
        y1: formatNumber(witnessBottom),
        y2: formatNumber(witnessTop),
        ...lineAttributes,
      },
    }),
    createSvgElement({
      tagName: "line",
      attributes: {
        x1: formatNumber(right),
        x2: formatNumber(right),
        y1: formatNumber(witnessBottom),
        y2: formatNumber(witnessTop),
        ...lineAttributes,
      },
    }),
    createSvgElement({
      tagName: "line",
      attributes: {
        x1: formatNumber(left),
        x2: formatNumber(right),
        y1: formatNumber(DIMENSION_LINE_Y),
        y2: formatNumber(DIMENSION_LINE_Y),
        "marker-start": "url(#cross-section-dimension-arrow)",
        "marker-end": "url(#cross-section-dimension-arrow)",
        ...lineAttributes,
      },
    }),
    createSvgText({
      textContent: `Width ${formatMeasurement({ value: widthMm / 1000, unit: "m" })}`,
      x: (left + right) / 2,
      y: DIMENSION_TEXT_Y,
      attributes: { "text-anchor": "middle" },
    }),
  ]
}

/** Arrowhead used at both ends of the width dimension. */
export function createDimensionArrowMarker(): SvgObject {
  return createSvgElement({
    tagName: "marker",
    attributes: {
      id: "cross-section-dimension-arrow",
      viewBox: "0 0 10 10",
      refX: "5",
      refY: "5",
      markerWidth: "5",
      markerHeight: "5",
      orient: "auto-start-reverse",
    },
    children: [
      createSvgElement({
        tagName: "path",
        attributes: {
          d: "M 0 0 L 10 5 L 0 10 z",
          fill: CROSS_SECTION_COLORS.dimension,
        },
      }),
    ],
  })
}
