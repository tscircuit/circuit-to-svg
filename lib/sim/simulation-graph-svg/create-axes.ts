import { estimateTextWidth } from "lib/sch/estimate-text-width"
import type { SvgObject } from "lib/svg-object"
import { createScopeValueAxes } from "./create-axes/create-scope-value-axes"
import { formatTickLabel } from "./format-value-with-unit"
import {
  type AxisInfo,
  MARGIN,
  type PreparedSimulationGraph,
  type ScaleFn,
  formatNumber,
  svgElement,
  textNode,
} from "./simulation-graph-svg-shared"

// The axis-label style is 12px. Leave room for Inter/Helvetica in place of Arial.
const labelWidth = (label: string) => estimateTextWidth(label) * 12 * 1.2

export function getValueAxisGutter(axis: AxisInfo): number {
  const widest = Math.max(
    ...axis.ticks.map((tick) => labelWidth(formatTickLabel(tick, axis))),
  )
  // The label ends 10px before the plot, and the rotated title is 64px away.
  return Math.max(0, Math.ceil(widest) - 40)
}

interface AxesOptions {
  timeAxis: AxisInfo
  valueAxis: AxisInfo
  graphs: PreparedSimulationGraph[]
  scaleX: ScaleFn
  scaleY: ScaleFn
  plotLeft: number
  plotWidth: number
  plotHeight: number
  yAxisTitle: string
  xAxisTitle: string
  usesScopeTraceDisplay: boolean
}

export function createAxes({
  timeAxis,
  valueAxis,
  graphs,
  scaleX,
  scaleY,
  plotLeft,
  plotWidth,
  plotHeight,
  yAxisTitle,
  xAxisTitle,
  usesScopeTraceDisplay,
}: AxesOptions): SvgObject {
  const bottom = MARGIN.top + plotHeight
  const left = plotLeft
  const right = plotLeft + plotWidth

  const children: SvgObject[] = [
    svgElement("line", {
      class: "axis axis-x",
      x1: formatNumber(left),
      y1: formatNumber(bottom),
      x2: formatNumber(right),
      y2: formatNumber(bottom),
    }),
    ...(usesScopeTraceDisplay
      ? []
      : [
          svgElement("line", {
            class: "axis axis-y",
            x1: formatNumber(left),
            y1: formatNumber(MARGIN.top),
            x2: formatNumber(left),
            y2: formatNumber(bottom),
          }),
        ]),
  ]

  // Keep the exact endpoints and all grid lines, even when precise labels
  // need more space than the interior ticks have on a narrow chart.
  const lastTick = timeAxis.ticks.at(-1)!
  const lastLabelLeft =
    scaleX(lastTick) - labelWidth(formatTickLabel(lastTick, timeAxis)) / 2
  let previousRight = -Infinity
  for (const tick of timeAxis.ticks) {
    const center = scaleX(tick)
    const x = formatNumber(center)
    children.push(
      svgElement("line", {
        class: "axis-tick axis-tick-x",
        x1: x,
        y1: formatNumber(bottom),
        x2: x,
        y2: formatNumber(bottom + 6),
      }),
    )

    const label = formatTickLabel(tick, timeAxis)
    const halfWidth = labelWidth(label) / 2
    if (
      tick !== timeAxis.ticks[0] &&
      tick !== lastTick &&
      (center - halfWidth < previousRight + 6 ||
        center + halfWidth > lastLabelLeft - 6)
    ) {
      continue
    }
    previousRight = center + halfWidth
    children.push(
      svgElement(
        "text",
        {
          class: "axis-label axis-label-x",
          x,
          y: formatNumber(bottom + 22),
          "text-anchor": "middle",
        },
        [textNode(label)],
      ),
    )
  }

  if (usesScopeTraceDisplay) {
    children.push(
      ...createScopeValueAxes({
        graphs,
        valueAxis,
        scaleY,
        plotLeft,
        plotWidth,
        plotHeight,
      }),
    )
  } else {
    for (const tick of valueAxis.ticks) {
      const y = formatNumber(scaleY(tick))
      children.push(
        svgElement("line", {
          class: "axis-tick axis-tick-y",
          x1: formatNumber(left - 6),
          y1: y,
          x2: formatNumber(left),
          y2: y,
        }),
        svgElement(
          "text",
          {
            class: "axis-label axis-label-y",
            x: formatNumber(left - 10),
            y,
            "text-anchor": "end",
            "dominant-baseline": "middle",
          },
          [textNode(formatTickLabel(tick, valueAxis))],
        ),
      )
    }

    children.push(
      svgElement(
        "text",
        {
          class: "axis-title axis-title-y",
          x: formatNumber(MARGIN.left - 64),
          y: formatNumber(MARGIN.top + plotHeight / 2),
          transform: `rotate(-90 ${formatNumber(MARGIN.left - 64)} ${formatNumber(
            MARGIN.top + plotHeight / 2,
          )})`,
          "text-anchor": "middle",
        },
        [textNode(yAxisTitle)],
      ),
    )
  }

  children.push(
    svgElement(
      "text",
      {
        class: "axis-title axis-title-x",
        x: formatNumber(left + plotWidth / 2),
        y: formatNumber(bottom + 48),
        "text-anchor": "middle",
      },
      [textNode(xAxisTitle)],
    ),
  )

  return svgElement("g", { class: "axes" }, children)
}
