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
.axis-label { fill: #111827; font-size: 18px; font-weight: 700; font-variant-numeric: tabular-nums; }
.axis-title { fill: #111827; font-size: 20px; font-weight: 700; }
.legend-label { fill: #111827; font-size: ${LEGEND_FONT_SIZE}px; font-weight: 700; }
.legend-line { stroke-width: 3; }
.scope-channel-card { fill: #ffffff; stroke: rgba(0, 0, 0, 0.22); stroke-width: 1; }
.scope-channel-header-text { fill: #ffffff; font-size: ${LEGEND_FONT_SIZE}px; font-weight: 700; }
.scope-channel-detail { fill: #111827; font-size: ${LEGEND_FONT_SIZE}px; font-weight: 700; }
.axis-title-y-scope { font-size: 18px; }
.simulation-line { fill: none; stroke-width: 2.5; }
.simulation-point { stroke-width: 0; }
.chart-title { fill: #111827; font-size: 24px; font-weight: 700; }
`

  return svgElement("style", {}, [textNode(content)])
}
