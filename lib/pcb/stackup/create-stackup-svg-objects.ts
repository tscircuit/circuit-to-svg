import type { SvgObject } from "lib/svg-object"
import { formatNumber } from "lib/utils/svg-object-utils"

export function createSvgElement({
  tagName,
  attributes = {},
  children = [],
}: {
  tagName: string
  attributes?: Record<string, string>
  children?: SvgObject[]
}): SvgObject {
  return { name: tagName, type: "element", value: "", attributes, children }
}

export function createSvgText({
  textContent,
  x,
  y,
  attributes = {},
}: {
  textContent: string
  x: number
  y: number
  attributes?: Record<string, string>
}): SvgObject {
  return createSvgElement({
    tagName: "text",
    attributes: { x: formatNumber(x), y: formatNumber(y), ...attributes },
    // Split CDATA terminators because svgson escapes one per text node.
    children: textContent.split(/(?<=\]\]>)/).map((textPart) => ({
      name: "",
      type: "text",
      value: textPart,
      attributes: {},
      children: [],
    })),
  })
}

export function createSvgRect({
  x,
  y,
  width,
  height,
  attributes = {},
}: {
  x: number
  y: number
  width: number
  height: number
  attributes?: Record<string, string>
}): SvgObject {
  return createSvgElement({
    tagName: "rect",
    attributes: {
      x: formatNumber(x),
      y: formatNumber(y),
      width: formatNumber(width),
      height: formatNumber(height),
      ...attributes,
    },
  })
}

// A schematic etched-copper profile, not imported trace positions or widths.
export function createCopperProfile({
  x,
  y,
  width,
  height,
  isBottomFacing,
  padCenterXs,
}: {
  x: number
  y: number
  width: number
  height: number
  isBottomFacing: boolean
  padCenterXs: number[]
}): SvgObject {
  const baseY = isBottomFacing ? y + height : y
  const tipY = isBottomFacing ? y : y + height
  const shoulderY = isBottomFacing ? baseY - 2 : baseY + 2
  const traceCount = Math.max(2, Math.floor(width / 96))
  const traceCenterXs = Array.from(
    { length: traceCount },
    (_, traceIndex) => x + 40 + (traceIndex * (width - 80)) / (traceCount - 1),
  ).filter((centerX) =>
    padCenterXs.every((padX) => Math.abs(padX - centerX) >= 52),
  )
  return createSvgElement({
    tagName: "g",
    attributes: { class: "stackup-copper-profile" },
    children: [
      createSvgRect({
        x,
        y: isBottomFacing ? baseY - 2 : baseY,
        width,
        height: 2,
        attributes: { fill: "#c6a668" },
      }),
      ...[
        ...traceCenterXs.map((centerX) => ({
          centerX,
          shoulderHalfWidth: 10,
          tipHalfWidth: 16,
          className: "stackup-copper-trace",
        })),
        ...padCenterXs.map((centerX) => ({
          centerX,
          shoulderHalfWidth: 24,
          tipHalfWidth: 30,
          className: "stackup-copper-pad",
        })),
      ].map(({ centerX, shoulderHalfWidth, tipHalfWidth, className }) =>
        createSvgElement({
          tagName: "path",
          attributes: {
            class: className,
            d: `M${formatNumber(centerX - shoulderHalfWidth)} ${formatNumber(shoulderY)} L${formatNumber(centerX + shoulderHalfWidth)} ${formatNumber(shoulderY)} L${formatNumber(centerX + tipHalfWidth)} ${formatNumber(tipY)} L${formatNumber(centerX - tipHalfWidth)} ${formatNumber(tipY)} Z`,
            fill: "#c6a668",
            stroke: "#9e8753",
            "stroke-width": "0.6",
          },
        }),
      ),
    ],
  })
}

export function formatStackupThickness({
  thicknessMm,
  units,
}: {
  thicknessMm: number | undefined
  units: "mm" | "mil"
}): string {
  return thicknessMm === undefined || !Number.isFinite(thicknessMm)
    ? "—"
    : (units === "mil" ? thicknessMm / 0.0254 : thicknessMm).toFixed(
        units === "mil" ? 2 : 4,
      )
}
