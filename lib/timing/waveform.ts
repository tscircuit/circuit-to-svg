import type { TimingDiagramSignal } from "circuit-json"
import { estimateTextWidth } from "lib/sch/estimate-text-width"
import type { SvgObject } from "lib/svg-object"
import { element, textElement } from "lib/utils/svg-elements"
import { formatNumber as n } from "lib/utils/svg-object-utils"

export const waveHeight = 28
export const labelWidth = (s: string, fontSize: number) =>
  estimateTextWidth(s) * fontSize * 1.25

export function label(
  text: string,
  x: number,
  y: number,
  attrs: Record<string, string> = {},
) {
  return textElement("text", text, { x: n(x), y: n(y), ...attrs })
}

export function line(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  attrs: Record<string, string> = {},
) {
  return element("line", {
    x1: n(x1),
    x2: n(x2),
    y1: n(y1),
    y2: n(y2),
    ...attrs,
  })
}

function trace(d: string, attrs: Record<string, string> = {}) {
  return element("path", {
    d,
    stroke: "currentColor",
    "stroke-width": "1.8",
    fill: "none",
    ...attrs,
  })
}

export function analogRange(
  signal: Extract<TimingDiagramSignal, { kind: "analog" }>,
): [number, number] {
  if (signal.value_range) return signal.value_range
  let low = signal.points[0]!.value
  let high = low
  for (const { value } of signal.points) {
    low = Math.min(low, value)
    high = Math.max(high, value)
  }
  return [low, high]
}

export function scaleLabels(
  signal: TimingDiagramSignal,
): [string, string] | [string] | [] {
  if (signal.kind === "bus") return []
  if (signal.kind === "digital") return ["1", "0"]
  const [low, high] = analogRange(signal)
  const suffix = signal.unit ? ` ${signal.unit}` : ""
  return high === low
    ? [`${low}${suffix}`]
    : [`${high}${suffix}`, `${low}${suffix}`]
}

export function waveform(
  signal: TimingDiagramSignal,
  x: (time: number) => number,
  end: number,
): SvgObject[] {
  const mid = waveHeight / 2
  if (signal.kind === "analog") {
    const [low, high] = analogRange(signal)
    const y = (value: number) => {
      if (high === low) return mid
      // Halve before subtracting when two finite extrema span more than MAX_VALUE.
      const fraction = Number.isFinite(high - low)
        ? (high - value) / (high - low)
        : (high / 2 - value / 2) / (high / 2 - low / 2)
      return fraction * waveHeight
    }
    const path = signal.points
      .map(
        ({ time_ms, value }, i) =>
          `${i === 0 ? "M" : "L"}${n(x(time_ms))} ${n(y(value))}`,
      )
      .join(" ")
    return [trace(`${path} H${n(x(end))}`, { class: "timing-analog" })]
  }

  const shapes: SvgObject[] = []
  const logicY = (value: 0 | 1 | "x" | "z") =>
    value === 1 ? 0 : value === 0 ? waveHeight : mid
  if (signal.kind === "digital") {
    signal.points.forEach(({ time_ms, value }, i, points) => {
      const left = x(time_ms)
      const right = x(points[i + 1]?.time_ms ?? end)
      if (i > 0 && logicY(points[i - 1]!.value) !== logicY(value)) {
        shapes.push(
          trace(
            `M${n(left)} ${n(logicY(points[i - 1]!.value))} V${n(logicY(value))}`,
          ),
        )
      }
      if (value === "x") {
        shapes.push(
          element("rect", {
            x: n(left),
            y: "0",
            width: n(right - left),
            height: n(waveHeight),
            fill: "#e4e8ea",
          }),
        )
        shapes.push(
          trace(
            `M${n(left)} 0 L${n(right)} ${waveHeight} M${n(left)} ${waveHeight} L${n(right)} 0`,
            { class: "timing-unknown", "stroke-width": "1" },
          ),
        )
      } else {
        shapes.push(
          trace(
            `M${n(left)} ${logicY(value)} H${n(right)}`,
            value === "z"
              ? { class: "timing-high-impedance", "stroke-dasharray": "5 3" }
              : {},
          ),
        )
      }
    })
    return shapes
  }
  signal.points.forEach(({ time_ms, value }, i, points) => {
    const left = x(time_ms)
    const right = x(points[i + 1]?.time_ms ?? end)
    if (right <= left) return
    const shoulder = Math.min(5, (right - left) / 3)
    const polygon = `M${n(left)} ${mid} L${n(left + shoulder)} 0 H${n(right - shoulder)} L${n(right)} ${mid} L${n(right - shoulder)} ${waveHeight} H${n(left + shoulder)} Z`
    const valueLabel = [
      textElement("title", value),
      trace(polygon, { fill: "#eef1f2", "stroke-width": "1.2" }),
    ]
    if (labelWidth(value, 12) + 2 * shoulder + 4 <= right - left) {
      valueLabel.push(
        label(value, (left + right) / 2, mid + 4, {
          "text-anchor": "middle",
          "font-size": "12",
        }),
      )
    }
    shapes.push(element("g", { class: "timing-bus-value" }, valueLabel))
  })
  return shapes
}
