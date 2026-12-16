import {
  type AnyCircuitElement,
  type LayerRef,
  type PCBVia,
  type PcbTrace,
  distance,
} from "circuit-json"
import type { SvgObject } from "../svg-object"
import type { PcbContext } from "./convert-circuit-json-to-pcb-svg"
import { layerNameToColor } from "./layer-name-to-color"

const copperTypes = new Set([
  "pcb_trace",
  "pcb_smtpad",
  "pcb_via",
  "pcb_plated_hole",
  "pcb_copper_pour",
  "pcb_copper_text",
])
const isCopperLayer = (value: unknown): value is LayerRef =>
  typeof value === "string" && /^(top|bottom|inner\d+)$/.test(value)
const suppressAllRouteVias = { has: () => true } as unknown as Set<string>
const emptyRouteViaKeys = new Set<string>()
const parseDistance = (value: string | number | null | undefined) => {
  if (value === null || value === undefined) return undefined
  const parsed = distance.safeParse(value)
  return parsed.success ? parsed.data : undefined
}
const getPositionKey = (point: { x: string | number; y: string | number }) => {
  const x = parseDistance(point.x)
  const y = parseDistance(point.y)
  return x !== undefined && y !== undefined
    ? `${x}:${y}`
    : `${String(point.x)}:${String(point.y)}`
}
const findAdjacentTraceWidth = (
  route: PcbTrace["route"],
  startIndex: number,
  direction: -1 | 1,
): number | undefined => {
  for (
    let i = startIndex + direction;
    i >= 0 && i < route.length;
    i += direction
  ) {
    const point = route[i]
    if (!point) continue
    if (
      point.route_type === "wire" &&
      "start_width" in point &&
      "end_width" in point &&
      typeof point.start_width === "number" &&
      typeof point.end_width === "number"
    )
      return direction === -1 ? point.end_width : point.start_width
    if ("width" in point && typeof point.width === "number") return point.width
  }
  return undefined
}
const group = (
  attributes: Record<string, string>,
  children: SvgObject[],
): SvgObject => ({
  name: "g",
  type: "element",
  value: "",
  attributes,
  children,
})

/** Preserve parent transforms while separating drill geometry from copper. */
function selectGeometry(objects: SvgObject[], drills: boolean): SvgObject[] {
  return objects.flatMap((object) => {
    if (object.children.length) {
      const children = selectGeometry(object.children, drills)
      return children.length ? [{ ...object, children }] : []
    }
    const isDrill = object.attributes["data-pcb-layer"] === "drill"
    return isDrill === drills ? [object] : []
  })
}

function opaque(object: SvgObject): SvgObject {
  const attributes = { ...object.attributes }
  for (const key of ["opacity", "fill-opacity", "stroke-opacity"])
    if (key in attributes) attributes[key] = "1"
  return { ...object, attributes, children: object.children.map(opaque) }
}

function blacken(object: SvgObject): SvgObject {
  return {
    ...object,
    attributes: {
      ...object.attributes,
      ...(object.attributes.fill && object.attributes.fill !== "none"
        ? { fill: "black" }
        : {}),
      ...(object.attributes.stroke && object.attributes.stroke !== "none"
        ? { stroke: "black" }
        : {}),
    },
    children: object.children.map(blacken),
  }
}

/** Composite dimmed copper, selected copper, then selected drills. */
export function createXRaySvgObjects({
  circuitJson,
  ctx,
  selectedIds,
  hiddenOpacity,
  width,
  height,
  create,
}: {
  circuitJson: AnyCircuitElement[]
  ctx: PcbContext
  selectedIds: readonly string[]
  hiddenOpacity: number
  width: number
  height: number
  create: (element: AnyCircuitElement, context: PcbContext) => SvgObject[]
}): SvgObject[] {
  const selected = new Set(selectedIds)
  const id = (element: AnyCircuitElement) =>
    (element as unknown as Record<string, string>)[`${element.type}_id`]!
  const layers = new Set<LayerRef>(["top", "bottom"])
  const standaloneViaKeys = new Set<string>()
  for (const element of circuitJson) {
    if (element.type === "pcb_board")
      for (let i = 1; i <= (element.num_layers ?? 2) - 2; i++)
        layers.add(`inner${i}` as LayerRef)
    if ("layer" in element && isCopperLayer(element.layer))
      layers.add(element.layer)
    if ("layers" in element && Array.isArray(element.layers))
      for (const layer of element.layers) {
        // Board stackups use structured layers; copper primitives use names.
        const name =
          typeof layer === "string"
            ? layer
            : layer.layer_type === "copper"
              ? layer.layer
              : undefined
        if (isCopperLayer(name)) layers.add(name)
      }
    if (element.type === "pcb_via") {
      standaloneViaKeys.add(getPositionKey(element))
      for (const bound of [
        element.topmost_drill_layer,
        element.bottommost_drill_layer,
        element.from_layer,
        element.to_layer,
      ])
        if (isCopperLayer(bound)) layers.add(bound)
    }
    if (element.type === "pcb_trace")
      for (const point of element.route) {
        if (point.route_type === "wire" && isCopperLayer(point.layer))
          layers.add(point.layer)
        if (point.route_type === "via") {
          if (isCopperLayer(point.from_layer)) layers.add(point.from_layer)
          if (isCopperLayer(point.to_layer)) layers.add(point.to_layer)
        }
      }
  }
  const stackupRank = (layer: string) =>
    layer === "top"
      ? 0
      : layer === "bottom"
        ? Number.POSITIVE_INFINITY
        : Number(layer.slice(5))
  const stackupLayers = [...layers].sort(
    (a, b) => stackupRank(a) - stackupRank(b),
  )
  const spanLayers = (endpoints: readonly LayerRef[]) => {
    const indices = endpoints
      .map((l) => stackupLayers.indexOf(l))
      .filter((i) => i >= 0)
    if (!indices.length) return new Set<LayerRef>()
    return new Set(
      stackupLayers.slice(Math.min(...indices), Math.max(...indices) + 1),
    )
  }
  const getViaDrillLayers = (via: PCBVia) => {
    const from =
      via.topmost_drill_layer ??
      (via.through_hole ? stackupLayers[0] : via.from_layer)
    const to =
      via.bottommost_drill_layer ??
      (via.through_hole ? stackupLayers.at(-1) : via.to_layer)
    return spanLayers(
      [...(from ? [from] : via.layers), ...(to ? [to] : via.layers)].filter(
        isCopperLayer,
      ),
    )
  }
  const front = ctx.layer ?? "top"
  const rank = (layer: string) =>
    layer === front
      ? 100
      : layer === "bottom"
        ? 0
        : layer === "top"
          ? 50
          : 40 - Number(layer.slice(5))
  const orderedLayers = [...layers].sort((a, b) => rank(a) - rank(b))
  const frontMostLayer = orderedLayers.at(-1)
  const frontPiercedLayer = (drillLayers: ReadonlySet<LayerRef>) =>
    orderedLayers.filter((candidate) => drillLayers.has(candidate)).at(-1)
  const baseContext: PcbContext = {
    ...ctx,
    showSolderMask: false,
    showSolderPaste: false,
    showPinNumbers: false,
    showAnchorOffsets: false,
    // X-Ray exposes trace geometry even where ordinary rendering merges it into a pour.
    circuitJson: circuitJson.filter((el) => el.type !== "pcb_copper_pour"),
  }
  const background: SvgObject[] = []
  const foreground: SvgObject[] = []
  const selectedDrills: SvgObject[] = []
  const defs: SvgObject[] = []
  for (const layer of orderedLayers) {
    const context: PcbContext = {
      ...baseContext,
      layer,
      // Existing via geometry uses top copper unless soldermask is enabled.
      colorMap: {
        ...ctx.colorMap,
        copper: {
          ...ctx.colorMap.copper,
          top: layerNameToColor(layer, ctx.colorMap),
        },
      },
    }
    const ordinary: SvgObject[] = []
    const inspected: SvgObject[] = []
    const holes: SvgObject[] = []
    const subLayerDrills: SvgObject[] = []
    const emitElement = ({
      objects,
      hasPad,
      drillLayers,
      isSelected,
    }: {
      objects: SvgObject[]
      hasPad: boolean
      drillLayers?: ReadonlySet<LayerRef>
      isSelected: boolean
    }) => {
      const drills = selectGeometry(objects, true)
      holes.push(...drills.map(blacken))
      if (hasPad) {
        const copper = selectGeometry(objects, false)
        ordinary.push(...copper)
        if (isSelected) inspected.push(...copper)
      }
      if (!isSelected || !drills.length) return
      // A drill may pierce several layers; draw its original color once at its frontmost layer.
      const targetLayer = drillLayers
        ? frontPiercedLayer(drillLayers)
        : frontMostLayer
      if (layer !== targetLayer) return
      if (targetLayer === frontMostLayer) selectedDrills.push(...drills)
      else subLayerDrills.push(...drills)
    }
    for (const element of circuitJson) {
      if (element.type === "pcb_hole" || element.type === "pcb_cutout") {
        holes.push(...create(element, context).map(blacken))
        continue
      }
      if (!copperTypes.has(element.type)) continue
      if ("layer" in element && element.layer !== layer) continue
      const isSelected = selected.has(id(element))
      if (element.type === "pcb_via" || element.type === "pcb_plated_hole") {
        const drillLayers =
          element.type === "pcb_via"
            ? getViaDrillLayers(element)
            : spanLayers(element.layers.filter(isCopperLayer))
        const hasPad =
          element.layers.includes(layer) &&
          (drillLayers.size === 0 || drillLayers.has(layer))
        if (!hasPad && !drillLayers.has(layer)) continue
        const input = { ...element, layers: [layer] }
        emitElement({
          objects: create(input, context).map(opaque),
          hasPad,
          drillLayers,
          isSelected,
        })
        continue
      }
      if (element.type === "pcb_trace") {
        const strippedRoute = element.route.map((point) => {
          const { is_inside_copper_pour, copper_pour_id, ...geometry } =
            point as typeof point & {
              is_inside_copper_pour?: boolean
              copper_pour_id?: string
            }
          return geometry
        })
        emitElement({
          objects: create(
            { ...element, route: strippedRoute },
            { ...context, standaloneViaPositionKeys: suppressAllRouteVias },
          ).map(opaque),
          hasPad: true,
          isSelected,
        })
        for (const [index, point] of strippedRoute.entries()) {
          if (!point || point.route_type !== "via") continue
          if (standaloneViaKeys.has(getPositionKey(point))) continue
          const endpoints = [point.from_layer, point.to_layer].filter(
            isCopperLayer,
          )
          const drillLayers = spanLayers(endpoints)
          const hasPad = endpoints.includes(layer)
          if (!hasPad && !drillLayers.has(layer)) continue
          const adjWidth = Math.max(
            findAdjacentTraceWidth(strippedRoute, index, -1) ?? 0,
            findAdjacentTraceWidth(strippedRoute, index, 1) ?? 0,
          )
          const routeViaTrace: PcbTrace = {
            ...element,
            route: [
              ...(adjWidth > 0
                ? [
                    {
                      route_type: "wire" as const,
                      x: point.x,
                      y: point.y,
                      width: adjWidth,
                      layer: point.from_layer,
                    },
                  ]
                : []),
              point,
            ],
          }
          emitElement({
            objects: create(routeViaTrace, {
              ...context,
              standaloneViaPositionKeys: emptyRouteViaKeys,
            }).map(opaque),
            hasPad,
            drillLayers,
            isSelected,
          })
        }
        continue
      }
      emitElement({
        objects: create(element, context).map(opaque),
        hasPad: true,
        isSelected,
      })
    }
    const maskId = `xray-holes-${layer}`
    defs.push({
      name: "mask",
      type: "element",
      value: "",
      attributes: {
        id: maskId,
        maskUnits: "userSpaceOnUse",
        x: "0",
        y: "0",
        width: String(width),
        height: String(height),
      },
      children: [
        {
          name: "rect",
          type: "element",
          value: "",
          children: [],
          attributes: {
            x: "0",
            y: "0",
            width: String(width),
            height: String(height),
            fill: "white",
          },
        },
        ...holes,
      ],
    })
    const attrs = { "data-pcb-layer": layer, mask: `url(#${maskId})` }
    background.push(
      group({ ...attrs, opacity: String(hiddenOpacity) }, ordinary),
    )
    foreground.push(group(attrs, inspected))
    if (subLayerDrills.length)
      foreground.push(
        group(
          { "data-x-ray": "drills", "data-pcb-layer": layer },
          subLayerDrills,
        ),
      )
  }
  return [
    {
      name: "defs",
      type: "element",
      value: "",
      attributes: {},
      children: defs,
    },
    group({ "data-x-ray": "background" }, background),
    group({ "data-x-ray": "selected" }, foreground),
    group({ "data-x-ray": "drills" }, selectedDrills),
  ]
}
