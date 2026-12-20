import type { SchematicNetLabel } from "circuit-json"
import { getSchMmFontSize } from "lib/utils/get-sch-font-size"
import { getUnitVectorFromOutsideToEdge } from "lib/utils/get-unit-vector-from-outside-to-edge"
import type { TextPrimitive } from "schematic-symbols"
import type { Matrix } from "transformation-matrix"

export const ARROW_POINT_WIDTH_FSR = 0.3
export const END_PADDING_FSR = 0.3
export const END_PADDING_EXTRA_PER_CHARACTER_FSR = 0.06
export const NET_LABEL_HEIGHT_FSR = 0.2 / getSchMmFontSize("net_label")

// Metadata attributes tagged onto every visible element of a net label so
// consumers can find/classify them by id without a wrapping group.
export const getNetLabelDataAttributes = (
  schNetLabel: SchematicNetLabel,
): Record<string, string> => ({
  "data-circuit-json-type": "schematic_net_label",
  "data-schematic-net-label-id": schNetLabel.schematic_net_label_id,
})

export const ninePointAnchorToTextAnchor: Record<
  TextPrimitive["anchor"],
  "middle" | "start" | "end"
> = {
  top_left: "start",
  top_right: "end",
  middle_left: "start",
  middle_right: "end",
  bottom_left: "start",
  bottom_right: "end",
  center: "middle",
  middle_top: "middle",
  middle_bottom: "middle",
}

export const ninePointAnchorToDominantBaseline: Record<
  TextPrimitive["anchor"],
  "hanging" | "ideographic" | "middle"
> = {
  top_left: "hanging",
  top_right: "hanging",
  bottom_left: "ideographic",
  bottom_right: "ideographic",
  center: "middle",
  middle_left: "middle",
  middle_right: "middle",
  middle_top: "hanging",
  middle_bottom: "ideographic",
}

export function getPathRotation(anchorSide: string): number {
  const rotationMap: Record<string, number> = {
    left: 180,
    top: 90,
    bottom: -90,
    right: 0,
  }
  return Object.hasOwn(rotationMap, anchorSide) ? rotationMap[anchorSide]! : 0
}

export function getTextOffsets(pathRotation: number, transform: Matrix) {
  const scale = Math.hypot(transform.a, transform.b)
  const baseOffset = scale * 0.1

  const rotationOffsetMap: Record<string, { x: number; y: number }> = {
    "0": { x: baseOffset * 0.8, y: -baseOffset }, // Left
    "-90": { x: baseOffset * -3.5, y: baseOffset * 2.8 }, // Top
    "90": { x: -baseOffset * -3.55, y: -baseOffset * 4.2 }, // Bottom
    "180": { x: -baseOffset * 0.85, y: -baseOffset * 0.2 }, // Right
  }

  const key = pathRotation.toString()
  return Object.hasOwn(rotationOffsetMap, key)
    ? rotationOffsetMap[key]!
    : { x: 0, y: 0 }
}

export function calculateAnchorPosition(
  schNetLabel: SchematicNetLabel,
  fontSizeMm: number,
  textWidthFSR: number,
) {
  const fullWidthFsr =
    textWidthFSR +
    ARROW_POINT_WIDTH_FSR * 2 +
    END_PADDING_EXTRA_PER_CHARACTER_FSR * schNetLabel.text.length +
    END_PADDING_FSR

  const realTextGrowthVec = getUnitVectorFromOutsideToEdge(
    schNetLabel.anchor_side,
  )

  return (
    schNetLabel.anchor_position ?? {
      x:
        schNetLabel.center.x -
        (realTextGrowthVec.x * fullWidthFsr * fontSizeMm) / 2,
      y:
        schNetLabel.center.y -
        (realTextGrowthVec.y * fullWidthFsr * fontSizeMm) / 2,
    }
  )
}
