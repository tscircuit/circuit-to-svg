import {
  type AnyCircuitElement,
  type PcbBoard,
  type PcbCopperStackupLayer,
  type PcbDielectricStackupLayer,
  type PcbStackupLayer,
  type PcbVia,
  layer_ref,
  pcb_stackup,
} from "circuit-json"
import { createBoardOwnerMap } from "../create-board-owner-map"

/** Viewer model of schema fields; inferred rows may have unknown thickness. */
export interface StackupLayer {
  layer_type: PcbStackupLayer["layer_type"]
  layer?: PcbCopperStackupLayer["layer"]
  thickness?: PcbStackupLayer["thickness"]
  dielectric_type?: PcbDielectricStackupLayer["dielectric_type"]
  material_name?: PcbDielectricStackupLayer["material_name"]
  relative_permittivity?: PcbDielectricStackupLayer["relative_permittivity"]
}

export interface ViaSpan {
  from: number
  to: number
  kind: "Through" | "Blind" | "Buried"
  ids: string[]
}

export interface PcbStackupData {
  board: PcbBoard
  layers: StackupLayer[]
  copper: StackupLayer[]
  inferred: boolean
  stackupId?: string
  spans: ViaSpan[]
}

/** Resolve the same layer order and via spans used by the SVG for viewer UI. */
export function prepareStackup(
  circuitJson: AnyCircuitElement[],
  pcbBoardId?: string,
): PcbStackupData {
  const board = circuitJson.find(
    (element): element is PcbBoard =>
      element.type === "pcb_board" &&
      (pcbBoardId === undefined || element.pcb_board_id === pcbBoardId),
  )
  if (!board)
    throw new Error(
      pcbBoardId ? `PCB board '${pcbBoardId}' not found` : "No PCB board found",
    )
  const stackups = circuitJson.filter(
    (element) =>
      element.type === "pcb_stackup" &&
      element.pcb_board_id === board.pcb_board_id,
  )
  if (stackups.length > 1)
    throw new Error(`Multiple stackups for PCB board '${board.pcb_board_id}'`)
  const physicalStackup = stackups[0]
    ? pcb_stackup.parse(stackups[0])
    : undefined
  let layers: StackupLayer[]
  if (physicalStackup) {
    layers = physicalStackup.layers
    if (
      layers.some(
        (layer) =>
          layer.thickness !== undefined &&
          (!Number.isFinite(layer.thickness) || layer.thickness <= 0),
      )
    )
      throw new Error("Stackup layer thicknesses must be positive and finite")
  } else {
    const count = board.num_layers ?? 2
    if (!Number.isInteger(count) || count < 1)
      throw new Error("PCB num_layers must be a positive integer")
    const names = Array.from(
      { length: count },
      (_, index): PcbCopperStackupLayer["layer"] =>
        layer_ref.parse(
          index === 0
            ? "top"
            : index === count - 1
              ? "bottom"
              : `inner${index}`,
        ),
    )
    layers = names.flatMap((layer, index): StackupLayer[] => [
      ...(index === 0
        ? []
        : [
            {
              layer_type: "dielectric" as const,
              material_name: board.material?.toUpperCase(),
            },
          ]),
      { layer_type: "copper", layer },
    ])
  }
  const copper = layers.filter((layer) => layer.layer_type === "copper")
  const copperNames = copper.map((layer) => layer.layer!)
  if (!copper.length || new Set(copperNames).size !== copper.length)
    throw new Error("Stackup must contain distinct copper layers")

  const owners = createBoardOwnerMap(circuitJson)
  const vias = circuitJson.filter(
    (element): element is PcbVia =>
      element.type === "pcb_via" && owners.get(element.pcb_via_id) === board,
  )
  const spans = new Map<string, ViaSpan>()
  for (const via of vias) {
    const indices = via.layers.map((layer) => copperNames.indexOf(layer))
    const fromName =
      via.topmost_drill_layer ??
      (via.through_hole ? copperNames[0] : via.from_layer)
    const toName =
      via.bottommost_drill_layer ??
      (via.through_hole ? copperNames.at(-1) : via.to_layer)
    const endpoints = [
      fromName === undefined
        ? Math.min(...indices)
        : copperNames.indexOf(fromName),
      toName === undefined ? Math.max(...indices) : copperNames.indexOf(toName),
    ]
    const from = Math.min(...endpoints)
    const to = Math.max(...endpoints)
    if (
      !Number.isInteger(from) ||
      !Number.isInteger(to) ||
      from < 0 ||
      to >= copper.length ||
      from === to ||
      indices.some((index) => index < 0)
    )
      throw new Error(`Invalid layer span for PCB via '${via.pcb_via_id}'`)
    const key = `${from}:${to}`
    const span = spans.get(key) ?? {
      from,
      to,
      kind:
        from === 0 && to === copper.length - 1
          ? "Through"
          : from === 0 || to === copper.length - 1
            ? "Blind"
            : "Buried",
      ids: [],
    }
    span.ids.push(via.pcb_via_id)
    spans.set(key, span)
  }
  return {
    board,
    layers,
    copper,
    inferred: !physicalStackup,
    stackupId: physicalStackup?.pcb_stackup_id,
    spans: [...spans.values()].sort((a, b) => a.from - b.from || b.to - a.to),
  }
}
