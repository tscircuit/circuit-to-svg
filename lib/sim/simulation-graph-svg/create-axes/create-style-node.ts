import type { SvgObject } from "lib/svg-object"
import { colorMap } from "lib/utils/colors"
import {
  LEGEND_FONT_SIZE,
  svgElement,
  textNode,
} from "../simulation-graph-svg-shared"

export function createStyleNode(): SvgObject {
  const content = `
:root { color-scheme: light; }
.simulation-graph text { font-family: Arial, Helvetica, sans-serif; }
.background { fill: ${colorMap.schematic.background}; }
.plot-background { fill: #ffffff; }
.grid-line { stroke: rgba(0, 0, 0, 0.08); stroke-width: 1; }
.axis { stroke: rgba(0, 0, 0, 0.6); stroke-width: 1.5; }
.axis-tick { stroke: rgba(0, 0, 0, 0.6); stroke-width: 1; }
.axis-label { fill: #374151; font-size: 14px; font-variant-numeric: tabular-nums; }
.axis-title { fill: #111827; font-size: 16px; font-weight: 600; }
.legend-label { fill: #374151; font-size: ${LEGEND_FONT_SIZE}px; }
.legend-line { stroke-width: 3; }
.scope-channel-card { fill: #ffffff; stroke: rgba(0, 0, 0, 0.22); stroke-width: 1; }
.scope-channel-header-text { fill: #ffffff; font-size: 14px; font-weight: 700; }
.scope-channel-detail { fill: #374151; font-size: 14px; }
.axis-label-y-scope { font-size: 12px; }
.axis-title-y-scope { font-size: 14px; }
.simulation-line { fill: none; stroke-width: 2.5; }
.simulation-point { stroke-width: 0; }
.chart-title { fill: #111827; font-size: 20px; font-weight: 600; }
`

  return svgElement("style", {}, [textNode(content)])
}
