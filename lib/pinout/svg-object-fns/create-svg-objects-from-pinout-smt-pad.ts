import type { PcbSmtPad } from "circuit-json"
import type { SvgObject } from "lib/svg-object"
import { applyToPoint } from "transformation-matrix"
import type { PinoutSvgContext } from "../convert-circuit-json-to-pinout-svg"

const PAD_COLOR = "rgb(218, 165, 32)" // More vibrant gold

export function createSvgObjectsFromPinoutSmtPad(
  pad: PcbSmtPad,
  ctx: PinoutSvgContext,
): SvgObject[] {
  const { transform } = ctx

  if (pad.shape === "rect" || pad.shape === "rotated_rect") {
    const width = pad.width * Math.abs(transform.a)
    const height = pad.height * Math.abs(transform.d)
    const [x, y] = applyToPoint(transform, [pad.x, pad.y])
    const scaledBorderRadius =
      (pad.corner_radius ?? pad.rect_border_radius ?? 0) * Math.abs(transform.a)

    if (pad.shape === "rotated_rect" && pad.ccw_rotation) {
      return [
        {
          name: "rect",
          type: "element",
          attributes: {
            class: "pinout-pad",
            fill: PAD_COLOR,
            x: (-width / 2).toString(),
            y: (-height / 2).toString(),
            width: width.toString(),
            height: height.toString(),
            ...(scaledBorderRadius
              ? {
                  rx: scaledBorderRadius.toString(),
                  ry: scaledBorderRadius.toString(),
                }
              : {}),
            transform: `translate(${x} ${y}) rotate(${-pad.ccw_rotation})`,
            "data-layer": pad.layer,
          },
          value: "",
          children: [],
        },
      ]
    }

    return [
      {
        name: "rect",
        type: "element",
        attributes: {
          class: "pinout-pad",
          fill: PAD_COLOR,
          x: (x - width / 2).toString(),
          y: (y - height / 2).toString(),
          width: width.toString(),
          height: height.toString(),
          ...(scaledBorderRadius
            ? {
                rx: scaledBorderRadius.toString(),
                ry: scaledBorderRadius.toString(),
              }
            : {}),
          "data-layer": pad.layer,
        },
        value: "",
        children: [],
      },
    ]
  }

  if (pad.shape === "pill" || pad.shape === "rotated_pill") {
    const isRotated = pad.shape === "rotated_pill" && Boolean(pad.ccw_rotation)
    const width = pad.width * Math.abs(transform.a)
    const height = pad.height * Math.abs(transform.d)
    const radius = pad.radius * Math.abs(transform.a)
    const [x, y] = applyToPoint(transform, [pad.x, pad.y])

    return [
      {
        name: "rect",
        type: "element",
        attributes: {
          class: "pinout-pad",
          fill: PAD_COLOR,
          x: (isRotated ? -width / 2 : x - width / 2).toString(),
          y: (isRotated ? -height / 2 : y - height / 2).toString(),
          width: width.toString(),
          height: height.toString(),
          rx: radius.toString(),
          ry: radius.toString(),
          ...(isRotated
            ? {
                transform: `translate(${x} ${y}) rotate(${-pad.ccw_rotation})`,
              }
            : {}),
          "data-layer": pad.layer,
        },
        value: "",
        children: [],
      },
    ]
  }
  if (pad.shape === "circle") {
    const radius = pad.radius * Math.abs(transform.a)
    const [x, y] = applyToPoint(transform, [pad.x, pad.y])

    return [
      {
        name: "circle",
        type: "element",
        attributes: {
          class: "pinout-pad",
          fill: PAD_COLOR,
          cx: x.toString(),
          cy: y.toString(),
          r: radius.toString(),
          "data-layer": pad.layer,
        },
        value: "",
        children: [],
      },
    ]
  }

  if (pad.shape === "polygon") {
    const points = (pad.points ?? []).map((point) =>
      applyToPoint(transform, [point.x, point.y]),
    )

    return [
      {
        name: "polygon",
        type: "element",
        attributes: {
          class: "pinout-pad",
          fill: PAD_COLOR,
          points: points.map((p) => p.join(",")).join(" "),
          "data-layer": pad.layer,
        },
        value: "",
        children: [],
      },
    ]
  }

  return []
}
