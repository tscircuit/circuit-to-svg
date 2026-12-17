import {
  type LayerRef,
  type PcbTrace,
  type Point,
  distance,
} from "circuit-json"

import { hasWireTaper } from "./get-wire-taper-polygon"

export type PcbTraceRoutePoint = PcbTrace["route"][number]

export interface PcbTraceSegment {
  start: Point
  end: Point
  layer: LayerRef
  width: number
  startWidth: number
  endWidth: number
  isInsideCopperPour: boolean
  startIsInsideCopperPour: boolean
  endIsInsideCopperPour: boolean
  copperPourId?: string
}

export function getPcbTracePoints(point: PcbTraceRoutePoint): readonly Point[] {
  switch (point.route_type) {
    case "through_pad":
      return [point.start, point.end] as const
    default:
      return [point as Point]
  }
}

export function getPcbTraceSegments(
  route: PcbTrace["route"],
): PcbTraceSegment[] {
  const segments: PcbTraceSegment[] = []

  for (let i = 0; i < route.length - 1; i++) {
    const start = route[i]
    const end = route[i + 1]
    if (!start || !end) continue
    // The outgoing taper is drawn as filled copper, never as a duplicate stroke.
    if (hasWireTaper(start)) continue
    const startAnchor =
      start.route_type === "through_pad" ? start.end : (start as Point)
    const endAnchor =
      end.route_type === "through_pad" ? end.start : (end as Point)

    const layer =
      start.route_type === "wire"
        ? start.layer
        : start.route_type === "through_pad"
          ? start.end_layer
          : end.route_type === "wire"
            ? end.layer
            : end.route_type === "through_pad"
              ? end.start_layer
              : null

    if (!layer) continue

    if (isSamePoint(startAnchor, endAnchor)) continue

    const startIsInsideCopperPour = isInsideCopperPour(start)
    const endIsInsideCopperPour = isInsideCopperPour(end)
    const startPourId = startIsInsideCopperPour
      ? getCopperPourId(start)
      : undefined
    const endPourId = endIsInsideCopperPour ? getCopperPourId(end) : undefined
    const sameCopperPour =
      startPourId === undefined ||
      endPourId === undefined ||
      startPourId === endPourId
    const segmentIsInsideCopperPour =
      startIsInsideCopperPour && endIsInsideCopperPour && sameCopperPour
    const copperPourId =
      startIsInsideCopperPour && endIsInsideCopperPour
        ? sameCopperPour
          ? (startPourId ?? endPourId)
          : undefined
        : startIsInsideCopperPour
          ? startPourId
          : endIsInsideCopperPour
            ? endPourId
            : undefined
    const startWidth = getTracePointWidth(start) ?? getTracePointWidth(end) ?? 0
    const endWidth = getTracePointWidth(end) ?? startWidth

    segments.push({
      start: startAnchor,
      end: endAnchor,
      layer,
      width: startWidth,
      startWidth,
      endWidth,
      isInsideCopperPour: segmentIsInsideCopperPour,
      startIsInsideCopperPour,
      endIsInsideCopperPour,
      copperPourId,
    })
  }

  for (const point of route) {
    if (!point || point.route_type !== "through_pad") continue

    for (const layer of new Set([point.start_layer, point.end_layer])) {
      segments.push({
        start: point.start,
        end: point.end,
        layer,
        width: point.width,
        startWidth: point.width,
        endWidth: point.width,
        isInsideCopperPour: false,
        startIsInsideCopperPour: false,
        endIsInsideCopperPour: false,
      })
    }
  }

  return segments
}

function getTracePointWidth(point: PcbTraceRoutePoint): number | undefined {
  return "width" in point ? distance.parse(point.width) : undefined
}

function isInsideCopperPour(point: PcbTraceRoutePoint): boolean {
  return (
    "is_inside_copper_pour" in point && point.is_inside_copper_pour === true
  )
}

function getCopperPourId(point: PcbTraceRoutePoint): string | undefined {
  if (!("copper_pour_id" in point)) return undefined
  return point.copper_pour_id
}

function isSamePoint(a: Point, b: Point): boolean {
  const ax = distance.parse(a.x)
  const ay = distance.parse(a.y)
  const bx = distance.parse(b.x)
  const by = distance.parse(b.y)

  return ax === bx && ay === by
}
