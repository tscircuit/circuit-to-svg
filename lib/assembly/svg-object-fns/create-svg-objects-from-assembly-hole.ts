import type { PCBHole } from "circuit-json"
import { applyToPoint } from "transformation-matrix"
import type { SvgObject } from "lib/svg-object"
import type { AssemblySvgContext } from "../convert-circuit-json-to-assembly-svg"

const HOLE_COLOR = "rgb(190, 190, 190)" // Darker gray for holes

function getHoleRotation(hole: PCBHole): number {
  return "ccw_rotation" in hole && typeof hole.ccw_rotation === "number"
    ? hole.ccw_rotation
    : 0
}

export function createSvgObjectsFromAssemblyHole(
  hole: PCBHole,
  ctx: AssemblySvgContext,
): SvgObject[] {
  const { transform } = ctx
  const scale = Math.abs(transform.a)
  const [x, y] = applyToPoint(transform, [hole.x, hole.y])
  const rotation = getHoleRotation(hole)

  if (hole.hole_shape === "circle" || hole.hole_shape === "square") {
    const scaledDiameter = hole.hole_diameter * scale
    const radius = scaledDiameter / 2

    if (hole.hole_shape === "circle") {
      return [
        {
          name: "circle",
          type: "element",
          attributes: {
            class: "assembly-hole",
            cx: x.toString(),
            cy: y.toString(),
            r: radius.toString(),
            fill: HOLE_COLOR,
          },
          children: [],
          value: "",
        },
      ]
    }
    return [
      {
        name: "rect",
        type: "element",
        attributes: {
          class: "assembly-hole",
          ...(rotation
            ? {
                x: (-radius).toString(),
                y: (-radius).toString(),
                transform: `translate(${x} ${y}) rotate(${-rotation})`,
              }
            : {
                x: (x - radius).toString(),
                y: (y - radius).toString(),
              }),
          width: scaledDiameter.toString(),
          height: scaledDiameter.toString(),
          fill: HOLE_COLOR,
        },
        children: [],
        value: "",
      },
    ]
  }

  if (hole.hole_shape === "rect") {
    const scaledWidth = hole.hole_width * scale
    const scaledHeight = hole.hole_height * scale
    return [
      {
        name: "rect",
        type: "element",
        attributes: {
          class: "assembly-hole",
          ...(rotation
            ? {
                x: (-scaledWidth / 2).toString(),
                y: (-scaledHeight / 2).toString(),
                transform: `translate(${x} ${y}) rotate(${-rotation})`,
              }
            : {
                x: (x - scaledWidth / 2).toString(),
                y: (y - scaledHeight / 2).toString(),
              }),
          width: scaledWidth.toString(),
          height: scaledHeight.toString(),
          fill: HOLE_COLOR,
        },
        children: [],
        value: "",
      },
    ]
  }

  if (hole.hole_shape === "oval") {
    const rx = (hole.hole_width * scale) / 2
    const ry = (hole.hole_height * scale) / 2

    return [
      {
        name: "ellipse",
        type: "element",
        attributes: {
          class: "assembly-hole",
          ...(rotation
            ? {
                cx: "0",
                cy: "0",
                transform: `translate(${x} ${y}) rotate(${-rotation})`,
              }
            : {
                cx: x.toString(),
                cy: y.toString(),
              }),
          rx: rx.toString(),
          ry: ry.toString(),
          fill: HOLE_COLOR,
        },
        children: [],
        value: "",
      },
    ]
  }

  if (hole.hole_shape === "pill" || hole.hole_shape === "rotated_pill") {
    const scaledWidth = hole.hole_width * scale
    const scaledHeight = hole.hole_height * scale
    const pillRadius = Math.min(scaledWidth, scaledHeight) / 2

    return [
      {
        name: "rect",
        type: "element",
        attributes: {
          class: "assembly-hole",
          ...(rotation
            ? {
                x: (-scaledWidth / 2).toString(),
                y: (-scaledHeight / 2).toString(),
                transform: `translate(${x} ${y}) rotate(${-rotation})`,
              }
            : {
                x: (x - scaledWidth / 2).toString(),
                y: (y - scaledHeight / 2).toString(),
              }),
          width: scaledWidth.toString(),
          height: scaledHeight.toString(),
          rx: pillRadius.toString(),
          ry: pillRadius.toString(),
          fill: HOLE_COLOR,
        },
        children: [],
        value: "",
      },
    ]
  }

  return []
}
