import type {
  PCBPlatedHole,
  PcbHoleCircularWithRectPad,
  PcbHolePillWithRectPad,
  PcbHoleRotatedPillWithRectPad,
} from "circuit-json"
import { applyToPoint } from "transformation-matrix"
import type { SvgObject } from "lib/svg-object"
import type { AssemblySvgContext } from "../convert-circuit-json-to-assembly-svg"

const PAD_COLOR = "rgb(210, 210, 210)" // Lighter gray for pads
const HOLE_COLOR = "rgb(190, 190, 190)" // Darker gray for holes

type HoleWithRectPadOffsets = {
  hole_offset_x?: number
  hole_offset_y?: number
  rect_ccw_rotation?: number
}

function createCenteredOrRotatedRectAttributes({
  cx,
  cy,
  width,
  height,
  radius = 0,
  ccwRotation = 0,
}: {
  cx: number
  cy: number
  width: number
  height: number
  radius?: number
  ccwRotation?: number
}): Record<string, string> {
  const clampedRadius = Math.min(Math.max(0, radius), width / 2, height / 2)
  return {
    ...(ccwRotation
      ? {
          x: (-width / 2).toString(),
          y: (-height / 2).toString(),
          transform: `translate(${cx} ${cy}) rotate(${-ccwRotation})`,
        }
      : {
          x: (cx - width / 2).toString(),
          y: (cy - height / 2).toString(),
        }),
    width: width.toString(),
    height: height.toString(),
    ...(clampedRadius > 0
      ? {
          rx: clampedRadius.toString(),
          ry: clampedRadius.toString(),
        }
      : {}),
  }
}

export function createSvgObjectsFromAssemblyPlatedHole(
  hole: PCBPlatedHole,
  ctx: AssemblySvgContext,
): SvgObject[] {
  const { transform } = ctx
  const scale = Math.abs(transform.a)
  const [x, y] = applyToPoint(transform, [hole.x, hole.y])

  if (hole.shape === "pill") {
    const scaledOuterWidth = hole.outer_width * scale
    const scaledOuterHeight = hole.outer_height * scale
    const scaledHoleWidth = hole.hole_width * scale
    const scaledHoleHeight = hole.hole_height * scale
    const ccwRotation = hole.ccw_rotation ?? 0

    return [
      {
        name: "g",
        type: "element",
        children: [
          {
            name: "rect",
            type: "element",
            attributes: {
              class: "assembly-hole-outer",
              fill: PAD_COLOR,
              ...createCenteredOrRotatedRectAttributes({
                cx: x,
                cy: y,
                width: scaledOuterWidth,
                height: scaledOuterHeight,
                radius: Math.min(scaledOuterWidth, scaledOuterHeight) / 2,
                ccwRotation,
              }),
            },
            value: "",
            children: [],
          },
          {
            name: "rect",
            type: "element",
            attributes: {
              class: "assembly-hole-inner",
              fill: HOLE_COLOR,
              ...createCenteredOrRotatedRectAttributes({
                cx: x,
                cy: y,
                width: scaledHoleWidth,
                height: scaledHoleHeight,
                radius: Math.min(scaledHoleWidth, scaledHoleHeight) / 2,
                ccwRotation,
              }),
            },
            value: "",
            children: [],
          },
        ],
        value: "",
        attributes: {},
      },
    ]
  }

  if (hole.shape === "oval") {
    const scaledOuterRx = (hole.outer_width * scale) / 2
    const scaledOuterRy = (hole.outer_height * scale) / 2
    const scaledHoleRx = (hole.hole_width * scale) / 2
    const scaledHoleRy = (hole.hole_height * scale) / 2
    const ccwRotation = hole.ccw_rotation ?? 0
    const positionAttrs: Record<string, string> = ccwRotation
      ? {
          cx: "0",
          cy: "0",
          transform: `translate(${x} ${y}) rotate(${-ccwRotation})`,
        }
      : {
          cx: x.toString(),
          cy: y.toString(),
        }

    return [
      {
        name: "g",
        type: "element",
        children: [
          {
            name: "ellipse",
            type: "element",
            attributes: {
              class: "assembly-hole-outer",
              fill: PAD_COLOR,
              ...positionAttrs,
              rx: scaledOuterRx.toString(),
              ry: scaledOuterRy.toString(),
            },
            value: "",
            children: [],
          },
          {
            name: "ellipse",
            type: "element",
            attributes: {
              class: "assembly-hole-inner",
              fill: HOLE_COLOR,
              ...positionAttrs,
              rx: scaledHoleRx.toString(),
              ry: scaledHoleRy.toString(),
            },
            value: "",
            children: [],
          },
        ],
        value: "",
        attributes: {},
      },
    ]
  }

  if (hole.shape === "circle") {
    const outerRadius = (hole.outer_diameter * scale) / 2
    const innerRadius = (hole.hole_diameter * scale) / 2
    return [
      {
        name: "g",
        type: "element",
        children: [
          {
            name: "circle",
            type: "element",
            attributes: {
              class: "assembly-hole-outer",
              fill: PAD_COLOR,
              cx: x.toString(),
              cy: y.toString(),
              r: outerRadius.toString(),
            },
            value: "",
            children: [],
          },
          {
            name: "circle",
            type: "element",
            attributes: {
              class: "assembly-hole-inner",
              fill: HOLE_COLOR,
              cx: x.toString(),
              cy: y.toString(),
              r: innerRadius.toString(),
            },
            value: "",
            children: [],
          },
        ],
        value: "",
        attributes: {},
      },
    ]
  }

  if (hole.shape === "circular_hole_with_rect_pad") {
    const circularHole = hole as PcbHoleCircularWithRectPad &
      HoleWithRectPadOffsets
    const scaledHoleDiameter = circularHole.hole_diameter * scale
    const scaledRectPadWidth = circularHole.rect_pad_width * scale
    const scaledRectPadHeight = circularHole.rect_pad_height * scale
    const scaledRectBorderRadius =
      (circularHole.rect_border_radius ?? 0) * scale
    const rectCcwRotation = circularHole.rect_ccw_rotation ?? 0

    const holeRadius = scaledHoleDiameter / 2
    const [holeCx, holeCy] = applyToPoint(transform, [
      circularHole.x + (circularHole.hole_offset_x ?? 0),
      circularHole.y + (circularHole.hole_offset_y ?? 0),
    ])

    return [
      {
        name: "g",
        type: "element",
        children: [
          {
            name: "rect",
            type: "element",
            attributes: {
              class: "assembly-hole-outer-pad",
              fill: PAD_COLOR,
              ...createCenteredOrRotatedRectAttributes({
                cx: x,
                cy: y,
                width: scaledRectPadWidth,
                height: scaledRectPadHeight,
                radius: scaledRectBorderRadius,
                ccwRotation: rectCcwRotation,
              }),
            },
            value: "",
            children: [],
          },
          {
            name: "circle",
            type: "element",
            attributes: {
              class: "assembly-hole-inner",
              fill: HOLE_COLOR,
              cx: holeCx.toString(),
              cy: holeCy.toString(),
              r: holeRadius.toString(),
            },
            value: "",
            children: [],
          },
        ],
        value: "",
        attributes: {},
      },
    ]
  }

  if (hole.shape === "pill_hole_with_rect_pad") {
    const pillHole = hole as PcbHolePillWithRectPad & HoleWithRectPadOffsets
    const scaledRectPadWidth = pillHole.rect_pad_width * scale
    const scaledRectPadHeight = pillHole.rect_pad_height * scale
    const scaledRectBorderRadius = (pillHole.rect_border_radius ?? 0) * scale
    const rectCcwRotation = pillHole.rect_ccw_rotation ?? 0

    const scaledHoleHeight = pillHole.hole_height * scale
    const scaledHoleWidth = pillHole.hole_width * scale

    const [holeCenterX, holeCenterY] = applyToPoint(transform, [
      pillHole.x + (pillHole.hole_offset_x ?? 0),
      pillHole.y + (pillHole.hole_offset_y ?? 0),
    ])
    const holeRadius = Math.min(scaledHoleHeight, scaledHoleWidth) / 2

    return [
      {
        name: "g",
        type: "element",
        children: [
          {
            name: "rect",
            type: "element",
            attributes: {
              class: "assembly-hole-outer-pad",
              fill: PAD_COLOR,
              ...createCenteredOrRotatedRectAttributes({
                cx: x,
                cy: y,
                width: scaledRectPadWidth,
                height: scaledRectPadHeight,
                radius: scaledRectBorderRadius,
                ccwRotation: rectCcwRotation,
              }),
            },
            value: "",
            children: [],
          },
          {
            name: "rect",
            type: "element",
            attributes: {
              class: "assembly-hole-inner",
              fill: HOLE_COLOR,
              ...createCenteredOrRotatedRectAttributes({
                cx: holeCenterX,
                cy: holeCenterY,
                width: scaledHoleWidth,
                height: scaledHoleHeight,
                radius: holeRadius,
              }),
            },
            value: "",
            children: [],
          },
        ],
        value: "",
        attributes: {},
      },
    ]
  }

  if (hole.shape === "rotated_pill_hole_with_rect_pad") {
    const rotatedHole = hole as PcbHoleRotatedPillWithRectPad &
      HoleWithRectPadOffsets
    const scaledRectPadWidth = rotatedHole.rect_pad_width * scale
    const scaledRectPadHeight = rotatedHole.rect_pad_height * scale
    const scaledRectBorderRadius = (rotatedHole.rect_border_radius ?? 0) * scale

    const scaledHoleHeight = rotatedHole.hole_height * scale
    const scaledHoleWidth = rotatedHole.hole_width * scale

    const [holeCenterX, holeCenterY] = applyToPoint(transform, [
      rotatedHole.x + (rotatedHole.hole_offset_x ?? 0),
      rotatedHole.y + (rotatedHole.hole_offset_y ?? 0),
    ])
    const holeRadius = Math.min(scaledHoleHeight, scaledHoleWidth) / 2

    return [
      {
        name: "g",
        type: "element",
        children: [
          {
            name: "rect",
            type: "element",
            attributes: {
              class: "assembly-hole-outer-pad",
              fill: PAD_COLOR,
              x: (-scaledRectPadWidth / 2).toString(),
              y: (-scaledRectPadHeight / 2).toString(),
              width: scaledRectPadWidth.toString(),
              height: scaledRectPadHeight.toString(),
              transform: `translate(${x} ${y}) rotate(${-(rotatedHole.rect_ccw_rotation ?? 0)})`,
              ...(scaledRectBorderRadius
                ? {
                    rx: scaledRectBorderRadius.toString(),
                    ry: scaledRectBorderRadius.toString(),
                  }
                : {}),
            },
            value: "",
            children: [],
          },
          {
            name: "rect",
            type: "element",
            attributes: {
              class: "assembly-hole-inner",
              fill: HOLE_COLOR,
              x: (-scaledHoleWidth / 2).toString(),
              y: (-scaledHoleHeight / 2).toString(),
              width: scaledHoleWidth.toString(),
              height: scaledHoleHeight.toString(),
              rx: holeRadius.toString(),
              ry: holeRadius.toString(),
              transform: `translate(${holeCenterX} ${holeCenterY}) rotate(${-(rotatedHole.hole_ccw_rotation ?? 0)})`,
            },
            value: "",
            children: [],
          },
        ],
        value: "",
        attributes: {},
      },
    ]
  }

  if (hole.shape === "hole_with_polygon_pad") {
    const padOutline = hole.pad_outline ?? []
    if (padOutline.length < 3) return []
    const rotation = hole.ccw_rotation ?? 0
    const holeX = hole.x ?? 0
    const holeY = hole.y ?? 0

    const padPointsString = padOutline
      .map((point) =>
        applyToPoint(transform, [holeX + point.x, holeY + point.y]),
      )
      .map((p) => p.join(","))
      .join(" ")

    const [holeCenterX, holeCenterY] = applyToPoint(transform, [
      holeX + (hole.hole_offset_x ?? 0),
      holeY + (hole.hole_offset_y ?? 0),
    ])

    const children: SvgObject[] = [
      {
        name: "polygon",
        type: "element",
        attributes: {
          class: "assembly-hole-outer-pad",
          fill: PAD_COLOR,
          points: padPointsString,
        },
        value: "",
        children: [],
      },
    ]

    if (hole.hole_shape === "circle") {
      const radius = ((hole.hole_diameter ?? 0) * scale) / 2
      children.push({
        name: "circle",
        type: "element",
        attributes: {
          class: "assembly-hole-inner",
          fill: HOLE_COLOR,
          cx: holeCenterX.toString(),
          cy: holeCenterY.toString(),
          r: radius.toString(),
        },
        value: "",
        children: [],
      })
    } else if (hole.hole_shape === "oval") {
      const rx = ((hole.hole_width ?? 0) * scale) / 2
      const ry = ((hole.hole_height ?? 0) * scale) / 2
      children.push({
        name: "ellipse",
        type: "element",
        attributes: {
          class: "assembly-hole-inner",
          fill: HOLE_COLOR,
          cx: holeCenterX.toString(),
          cy: holeCenterY.toString(),
          rx: rx.toString(),
          ry: ry.toString(),
        },
        value: "",
        children: [],
      })
    } else if (
      hole.hole_shape === "pill" ||
      hole.hole_shape === "rotated_pill"
    ) {
      const scaledWidth = (hole.hole_width ?? 0) * scale
      const scaledHeight = (hole.hole_height ?? 0) * scale
      children.push({
        name: "rect",
        type: "element",
        attributes: {
          class: "assembly-hole-inner",
          fill: HOLE_COLOR,
          ...createCenteredOrRotatedRectAttributes({
            cx: holeCenterX,
            cy: holeCenterY,
            width: scaledWidth,
            height: scaledHeight,
            radius: Math.min(scaledWidth, scaledHeight) / 2,
          }),
        },
        value: "",
        children: [],
      })
    }

    return [
      {
        name: "g",
        type: "element",
        attributes: rotation
          ? { transform: `rotate(${-rotation} ${x} ${y})` }
          : {},
        children,
        value: "",
      },
    ]
  }

  return []
}
