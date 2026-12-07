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
  padCenterXs = Array.from(
    { length: 7 },
    (_, padIndex) => x + 34 + (padIndex * (width - 68)) / 6,
  ),
}: {
  x: number
  y: number
  width: number
  height: number
  isBottomFacing: boolean
  padCenterXs?: number[]
}): SvgObject {
  const baseY = isBottomFacing ? y + height : y
  const tipY = isBottomFacing ? y : y + height
  const shoulderY = isBottomFacing ? baseY - 2 : baseY + 2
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
      ...padCenterXs.map((centerX) =>
        createSvgElement({
          tagName: "path",
          attributes: {
            class: "stackup-copper-pad",
            d: `M${formatNumber(centerX - 24)} ${formatNumber(shoulderY)} L${formatNumber(centerX + 24)} ${formatNumber(shoulderY)} L${formatNumber(centerX + 30)} ${formatNumber(tipY)} L${formatNumber(centerX - 30)} ${formatNumber(tipY)} Z`,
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
