import type { PcbStiffener } from "circuit-json"
import type { SvgObject } from "lib/svg-object"
import {
  applyToPoint,
  compose,
  rotate,
  toString as matrixToString,
  translate,
} from "transformation-matrix"
import type { PcbContext } from "../convert-circuit-json-to-pcb-svg"

const STIFFENER_MATERIAL_COLORS: Record<PcbStiffener["material"], string> = {
  fr4: "#879568",
  polyimide: "#bd7f27",
  stainless_steel: "#b8bdc4",
  aluminum: "#b8bdc4",
}

export function createSvgObjectsFromPcbStiffener(
  stiffener: PcbStiffener,
  ctx: PcbContext,
): SvgObject[] {
  if (ctx.layer && stiffener.layer !== ctx.layer) return []

  const board = ctx.boardOwnerMap?.get(stiffener.pcb_board_id)
  if (!board) return []

  const scaleX = Math.abs(ctx.transform.a)
  const scaleY = Math.abs(ctx.transform.d)
  const color = STIFFENER_MATERIAL_COLORS[stiffener.material] ?? "#b8bdc4"
  const adhesiveSuffix =
    stiffener.adhesive_thickness !== undefined
      ? ` (+${stiffener.adhesive_thickness} mm adhesive)`
      : ""
  const titleText = `${stiffener.name ?? stiffener.pcb_stiffener_id}: ${stiffener.material}, ${stiffener.thickness} mm${adhesiveSuffix} (${stiffener.layer})`
  const titleElement: SvgObject = {
    name: "title",
    type: "element",
    value: "",
    attributes: {},
    children: [
      {
        name: "",
        type: "text",
        value: titleText,
        attributes: {},
        children: [],
      },
    ],
  }

  const baseAttributes: Record<string, string> = {
    class: `pcb-stiffener pcb-stiffener-${stiffener.shape} pcb-stiffener-${stiffener.layer}`,
    fill: color,
    "fill-opacity": "0.35",
    stroke: color,
    "stroke-width": (0.12 * scaleX).toString(),
    "stroke-dasharray": `${0.6 * scaleX} ${0.3 * scaleX}`,
    "stroke-linejoin": "round",
    "data-type": "pcb_stiffener",
    "data-pcb-stiffener-id": stiffener.pcb_stiffener_id,
    "data-pcb-board-id": stiffener.pcb_board_id,
    "data-pcb-layer": stiffener.layer,
    "data-stiffener-material": stiffener.material,
  }

  if (stiffener.shape === "rect") {
    const rotation = stiffener.rotation ?? 0
    if (
      !Number.isFinite(stiffener.center?.x) ||
      !Number.isFinite(stiffener.center?.y) ||
      !Number.isFinite(stiffener.width) ||
      !Number.isFinite(stiffener.height) ||
      stiffener.width <= 0 ||
      stiffener.height <= 0 ||
      !Number.isFinite(rotation)
    ) {
      return []
    }

    // Stiffener coordinates are board-local millimeters (+X right, +Y up in top view).
    const [cx, cy] = applyToPoint(ctx.transform, [
      board.center.x + stiffener.center.x,
      board.center.y + stiffener.center.y,
    ])
    const scaledWidth = stiffener.width * scaleX
    const scaledHeight = stiffener.height * scaleY
    const svgRotation = -rotation

    const rectAttributes: Record<string, string> = {
      ...baseAttributes,
      width: scaledWidth.toString(),
      height: scaledHeight.toString(),
    }

    if (svgRotation !== 0) {
      rectAttributes.x = (-scaledWidth / 2).toString()
      rectAttributes.y = (-scaledHeight / 2).toString()
      rectAttributes.transform = matrixToString(
        compose(translate(cx, cy), rotate((svgRotation * Math.PI) / 180)),
      )
    } else {
      rectAttributes.x = (cx - scaledWidth / 2).toString()
      rectAttributes.y = (cy - scaledHeight / 2).toString()
    }

    return [
      {
        name: "rect",
        type: "element",
        value: "",
        attributes: rectAttributes,
        children: [titleElement],
      },
    ]
  }

  if (stiffener.shape === "polygon") {
    if (!Array.isArray(stiffener.outline) || stiffener.outline.length < 3) {
      return []
    }

    const transformedPoints: string[] = []
    for (const point of stiffener.outline) {
      if (!Number.isFinite(point?.x) || !Number.isFinite(point?.y)) {
        return []
      }
      const [px, py] = applyToPoint(ctx.transform, [
        board.center.x + point.x,
        board.center.y + point.y,
      ])
      transformedPoints.push(`${px},${py}`)
    }

    return [
      {
        name: "polygon",
        type: "element",
        value: "",
        attributes: {
          ...baseAttributes,
          points: transformedPoints.join(" "),
        },
        children: [titleElement],
      },
    ]
  }

  return []
}
