import type { AnyCircuitElement, PcbTrace } from "circuit-json"
import type { SvgObject } from "lib/svg-object"
import type { PcbContext } from "../convert-circuit-json-to-pcb-svg"
import { getPcbTraceSegments } from "../get-pcb-trace-segments"
import { createPcbTraceStroke } from "./create-pcb-trace-stroke"

/** The halo is three trace widths wide, leaving one trace width of glow on each side of the copper. */
const HALO_WIDTH_FACTOR = 3
// Opaque, so overlapping round caps at bends do not show as brighter spots.
const HALO_COLOR = "rgb(255, 255, 255)"
const HIGHLIGHT_CLASS = "pcb-trace-highlight"
const HIGHLIGHT_TYPE = "pcb_trace_highlight"

/** Draw a halo under each segment of the given traces so they stand out from the rest of the copper. */
export function createSvgObjectsFromHighlightedPcbTraces({
  elements,
  pcbTraceIds,
  ctx: { layer, transform },
}: {
  elements: readonly AnyCircuitElement[]
  pcbTraceIds: readonly string[]
  ctx: Pick<PcbContext, "layer" | "transform">
}): SvgObject[] {
  return pcbTraceIds.flatMap((pcbTraceId) => {
    const pcbTrace = elements.find(
      (element): element is PcbTrace =>
        element.type === "pcb_trace" && element.pcb_trace_id === pcbTraceId,
    )
    if (!pcbTrace) {
      throw new Error(
        `highlightedPcbTraceIds: no pcb_trace with pcb_trace_id '${pcbTraceId}'`,
      )
    }
    return getPcbTraceSegments(pcbTrace.route)
      .filter((segment) => !layer || segment.layer === layer)
      .map((segment) =>
        createPcbTraceStroke(
          { ...segment, width: segment.width * HALO_WIDTH_FACTOR },
          transform,
          {
            color: HALO_COLOR,
            className: HIGHLIGHT_CLASS,
            dataType: HIGHLIGHT_TYPE,
            shapeRendering: "geometricPrecision",
          },
          { "data-pcb-trace-id": pcbTraceId },
        ),
      )
  })
}
