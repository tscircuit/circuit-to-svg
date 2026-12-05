import type { AnyCircuitElement, TimingDiagram } from "circuit-json"
import type { SvgObject } from "lib/svg-object"
import { buildAxisInfo } from "lib/sim/simulation-graph-svg/create-axes/build-axis-info"
import { element, textElement } from "lib/utils/svg-elements"
import { formatNumber as n } from "lib/utils/svg-object-utils"
import { stringifySvg } from "lib/utils/stringify-svg"
import { label, labelWidth, line, scaleLabels, waveform } from "./waveform"

export interface TimingDiagramSvgOptions {
  /** Select a diagram by ID. Defaults to the first timing diagram in document order. */
  timingDiagramId?: string
  /** Output width in pixels. Height scales with the viewBox. */
  width?: number
  /** Label the timeline with elapsed time (default) or a percentage of its span. */
  timeAxis?: "elapsed" | "relative"
  /** Height of one waveform, in viewBox units. Defaults to 28. */
  signalHeight?: number
  /** Vertical space between waveform lanes, in viewBox units. Defaults to 30. */
  rowGap?: number
}

const muted = "#485460"
const guide = "#b6bec5"
const timeUnits = [
  { unit: "s", ms: 1000 },
  { unit: "ms", ms: 1 },
  { unit: "µs", ms: 1e-3 },
  { unit: "ns", ms: 1e-6 },
  { unit: "ps", ms: 1e-9 },
  { unit: "fs", ms: 1e-12 },
]

function intervalMarkers(
  intervals: NonNullable<TimingDiagram["intervals"]>,
  x: (time: number) => number,
  width: number,
) {
  const marks: SvgObject[] = []
  const rowEnds: number[] = []
  // Place arrow spans and their printed labels in the first free row.
  for (const interval of [...intervals].sort(
    (a, b) => a.start_ms - b.start_ms,
  )) {
    const start = x(interval.start_ms)
    const end = x(interval.end_ms)
    const halfLabel = labelWidth(interval.label, 12) / 2 + 2
    const center = Math.max(
      halfLabel,
      Math.min(width - halfLabel, (start + end) / 2),
    )
    const left = Math.min(start, center - halfLabel)
    const right = Math.max(end, center + halfLabel)
    let row = rowEnds.findIndex((occupied) => occupied + 8 <= left)
    if (row < 0) row = rowEnds.length
    rowEnds[row] = right
    const arrow = Math.min(4, (end - start) / 3)
    marks.push(
      element(
        "g",
        { class: "timing-interval", transform: `translate(0 ${row * 31})` },
        [
          line(start, 0, end, 0, { stroke: muted }),
          line(start, -4, start, 4, { stroke: muted }),
          line(end, -4, end, 4, { stroke: muted }),
          element("path", {
            fill: muted,
            d: `M${n(start)} 0 l${n(arrow)} -2.25 v4.5 Z M${n(end)} 0 l-${n(arrow)} -2.25 v4.5 Z`,
          }),
          label(interval.label, center, 16, {
            "font-size": "12",
            "text-anchor": "middle",
          }),
        ],
      ),
    )
  }
  return { marks, height: rowEnds.length * 31 }
}

/** Draw canonical Circuit JSON time/value records on a common, proportional time axis. */
export function convertCircuitJsonToTimingDiagramSvg(
  circuitJson: AnyCircuitElement[],
  options: TimingDiagramSvgOptions = {},
): string {
  const diagram = circuitJson.find(
    (record): record is TimingDiagram =>
      record.type === "timing_diagram" &&
      (options.timingDiagramId === undefined ||
        record.timing_diagram_id === options.timingDiagramId),
  )
  if (!diagram)
    throw new Error(
      options.timingDiagramId === undefined
        ? "No timing diagram in Circuit JSON"
        : `Timing diagram '${options.timingDiagramId}' was not found`,
    )
  const boundsLabels = diagram.signals.map(scaleLabels)
  const relative = options.timeAxis === "relative"
  let left = relative ? 110 : 96
  diagram.signals.forEach((signal, i) => {
    const scaleWidth = boundsLabels[i]!.reduce(
      (max, s) => Math.max(max, labelWidth(s, 11)),
      0,
    )
    left = Math.max(left, 40 + labelWidth(signal.name, 14) + scaleWidth)
  })
  const intervals = diagram.intervals ?? []
  const plotWidth = intervals.reduce(
    (w, it) => Math.max(w, labelWidth(it.label, 12) + 16),
    540,
  )
  const width = Math.max(
    left + plotWidth + 24,
    labelWidth(diagram.title ?? "", 19) + 40,
  )
  const outputWidth = options.width ?? width
  if (!Number.isFinite(outputWidth) || outputWidth <= 0)
    throw new Error("Timing diagram width must be a positive finite number")
  const firstY = diagram.title ? 58 : 22
  const waveHeight = options.signalHeight ?? 28
  if (!Number.isFinite(waveHeight) || waveHeight <= 0)
    throw new Error("Timing diagram signal height must be positive and finite")
  const rowGap = options.rowGap ?? 30
  if (!Number.isFinite(rowGap) || rowGap < 0)
    throw new Error("Timing diagram row gap must be finite and nonnegative")
  const rowHeight = waveHeight + rowGap
  const axisY =
    firstY + (diagram.signals.length - 1) * rowHeight + waveHeight + 20
  const x = (time: number) => (time / diagram.duration_ms) * plotWidth
  const { marks, height: markerHeight } = intervalMarkers(
    intervals,
    x,
    plotWidth,
  )
  const height = axisY + 43 + markerHeight + 10

  const contents: SvgObject[] = []
  const unit =
    timeUnits.find(({ ms }) => diagram.duration_ms >= ms) ??
    timeUnits[timeUnits.length - 1]!
  const durationInUnits = relative ? 100 : diagram.duration_ms / unit.ms
  // Keep both authored endpoints, even when the shared tick generator rounds the domain.
  const interiorTicks = buildAxisInfo([0, durationInUnits]).ticks.filter(
    (value) => value > durationInUnits * 0.08 && value < durationInUnits * 0.92,
  )
  for (const value of [0, ...interiorTicks, durationInUnits]) {
    const tx = (value / durationInUnits) * plotWidth
    contents.push(
      line(tx, firstY - 7, tx, axisY + 4, {
        stroke: guide,
        "stroke-dasharray": "2 4",
      }),
    )
    contents.push(
      label(String(Number(value.toPrecision(5))), tx, axisY + 19, {
        "text-anchor": "middle",
        "font-size": "12",
      }),
    )
  }
  contents.push(line(0, axisY, plotWidth, axisY, { stroke: muted }))
  contents.push(
    label(
      relative ? "Relative time (%)" : `Time (${unit.unit})`,
      -10,
      axisY + 19,
      {
        "text-anchor": "end",
        "font-size": "12",
        fill: muted,
      },
    ),
  )

  const endpoints = new Set(intervals.flatMap((it) => [it.start_ms, it.end_ms]))
  for (const time of endpoints)
    contents.push(
      line(x(time), firstY - 5, x(time), axisY, {
        stroke: "#84919b",
        "stroke-dasharray": "4 4",
      }),
    )

  diagram.signals.forEach((signal, i) => {
    const scales = boundsLabels[i]!
    const lane = [
      label(signal.name, 16 - left, waveHeight / 2 + 5, {
        "font-size": "14",
        "font-weight": "bold",
      }),
    ]
    scales.forEach((value, j) =>
      lane.push(
        label(
          value,
          -10,
          (scales.length === 1 ? waveHeight / 2 : j * waveHeight) + 4,
          { "text-anchor": "end", "font-size": "11", fill: muted },
        ),
      ),
    )
    lane.push(...waveform(signal, x, diagram.duration_ms, waveHeight))
    contents.push(
      element(
        "g",
        {
          "data-signal": signal.name,
          transform: `translate(0 ${firstY + i * rowHeight})`,
        },
        lane,
      ),
    )
  })
  if (marks.length)
    contents.push(
      element("g", { transform: `translate(0 ${axisY + 43})` }, marks),
    )

  const root = [
    textElement("title", diagram.title ?? "Timing diagram"),
    element("rect", { width: n(width), height: n(height), fill: "#fff" }),
  ]
  if (diagram.title)
    root.push(
      label(diagram.title, 16, 28, {
        "font-size": "19",
        "font-weight": "bold",
      }),
    )
  root.push(element("g", { transform: `translate(${n(left)} 0)` }, contents))
  return stringifySvg(
    element(
      "svg",
      {
        xmlns: "http://www.w3.org/2000/svg",
        viewBox: `0 0 ${n(width)} ${n(height)}`,
        width: n(outputWidth),
        height: n((outputWidth / width) * height),
        role: "img",
        "font-family": "Arial, sans-serif",
        fill: "#202a32",
        color: "#202a32",
      },
      root,
    ),
  )
}
