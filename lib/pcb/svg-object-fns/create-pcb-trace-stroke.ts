import type { SvgObject } from "../../svg-object"
import { applyToPoint, type Matrix } from "transformation-matrix"
import type { PcbTraceSegment } from "../get-pcb-trace-segments"

const FALLBACK_TRACE_STROKE_WIDTH_SVG_PX = 0.3

export function getPcbTraceStrokeWidth({
  width,
  transform,
}: {
  width: PcbTraceSegment["width"]
  transform: Matrix
}): number {
  return width
    ? width * Math.abs(transform.a)
    : FALLBACK_TRACE_STROKE_WIDTH_SVG_PX
}

export function createPcbTraceStroke(
  {
    start,
    end,
    width,
    layer,
  }: Pick<PcbTraceSegment, "start" | "end" | "width" | "layer">,
  transform: Matrix,
  {
    color,
    className,
    dataType,
    shapeRendering,
  }: {
    color: string
    className: string
    dataType: string
    shapeRendering?: string
  },
  extraAttributes?: Record<string, string>,
): SvgObject {
  const strokeWidth = getPcbTraceStrokeWidth({ width, transform })
  const [x1, y1] = applyToPoint(transform, [start.x, start.y])
  const [x2, y2] = applyToPoint(transform, [end.x, end.y])
  return {
    name: "path",
    type: "element",
    value: "",
    children: [],
    attributes: {
      class: className,
      stroke: color,
      fill: "none",
      d: `M ${x1} ${y1} L ${x2} ${y2}`,
      "stroke-width": String(strokeWidth),
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      // Pixel snapping can erase an entire subpixel horizontal or vertical run.
      "shape-rendering":
        shapeRendering ??
        (strokeWidth < 1 ? "geometricPrecision" : "crispEdges"),
      "data-type": dataType,
      "data-pcb-layer": layer,
      ...extraAttributes,
    },
  }
}
