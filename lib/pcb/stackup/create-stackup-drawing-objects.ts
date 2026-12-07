import {
  type AnyCircuitElement,
  type PcbBoard,
  type PcbCopperStackupLayer,
  type PcbDielectricStackupLayer,
  type PcbStackupLayer,
  type PcbVia,
  pcb_stackup,
} from "circuit-json"
import { createBoardOwnerMap } from "../create-board-owner-map"

/** Physical layer fields used by the drawing; inferred thicknesses are unknown. */
export interface PcbStackupDrawingLayer {
  layer_type: PcbStackupLayer["layer_type"]
  layer?: PcbCopperStackupLayer["layer"]
  thickness?: PcbStackupLayer["thickness"]
  dielectric_type?: PcbDielectricStackupLayer["dielectric_type"]
  material_name?: PcbDielectricStackupLayer["material_name"]
  relative_permittivity?: PcbDielectricStackupLayer["relative_permittivity"]
}

export interface PcbStackupViaSpan {
  fromCopperLayerIndex: number
  toCopperLayerIndex: number
  viaType: "through" | "blind" | "buried"
  pcb_via_ids: PcbVia["pcb_via_id"][]
}

export interface PcbStackupDrawingObjects {
  pcbBoard: PcbBoard
  stackupLayers: PcbStackupDrawingLayer[]
  copperLayers: PcbStackupDrawingLayer[]
  pcb_stackup_id?: string
  viaSpans: PcbStackupViaSpan[]
}

type PcbViaSpanKey = `${number}:${number}`

export function getPcbStackupBoard(
  circuitJson: AnyCircuitElement[],
  pcbBoardId?: string,
): PcbBoard {
  const pcbBoard = circuitJson.find(
    (circuitJsonElement): circuitJsonElement is PcbBoard =>
      circuitJsonElement.type === "pcb_board" &&
      (pcbBoardId === undefined ||
        circuitJsonElement.pcb_board_id === pcbBoardId),
  )
  if (!pcbBoard)
    throw new Error(
      pcbBoardId ? `PCB board '${pcbBoardId}' not found` : "No PCB board found",
    )
  return pcbBoard
}

export function getPcbStackupViaSpans(
  circuitJson: AnyCircuitElement[],
  {
    pcbBoard,
    copperLayers,
  }: Pick<PcbStackupDrawingObjects, "pcbBoard" | "copperLayers">,
): PcbStackupViaSpan[] {
  const copperLayerNames = copperLayers.map((copperLayer) => copperLayer.layer!)
  const boardOwnerMap = createBoardOwnerMap(circuitJson)
  const pcbVias = circuitJson.filter(
    (circuitJsonElement): circuitJsonElement is PcbVia =>
      circuitJsonElement.type === "pcb_via" &&
      boardOwnerMap.get(circuitJsonElement.pcb_via_id) === pcbBoard,
  )
  const viaSpansByCopperLayerPair = new Map<PcbViaSpanKey, PcbStackupViaSpan>()
  for (const pcbVia of pcbVias) {
    const connectedCopperLayerIndices = pcbVia.layers.map((layer) =>
      copperLayerNames.indexOf(layer),
    )
    const fromCopperLayer =
      pcbVia.topmost_drill_layer ??
      (pcbVia.through_hole ? copperLayerNames[0] : pcbVia.from_layer)
    const toCopperLayer =
      pcbVia.bottommost_drill_layer ??
      (pcbVia.through_hole ? copperLayerNames.at(-1) : pcbVia.to_layer)
    const drillEndpointIndices = [
      fromCopperLayer === undefined
        ? Math.min(...connectedCopperLayerIndices)
        : copperLayerNames.indexOf(fromCopperLayer),
      toCopperLayer === undefined
        ? Math.max(...connectedCopperLayerIndices)
        : copperLayerNames.indexOf(toCopperLayer),
    ]
    const fromCopperLayerIndex = Math.min(...drillEndpointIndices)
    const toCopperLayerIndex = Math.max(...drillEndpointIndices)
    if (
      !Number.isInteger(fromCopperLayerIndex) ||
      !Number.isInteger(toCopperLayerIndex) ||
      fromCopperLayerIndex < 0 ||
      toCopperLayerIndex >= copperLayers.length ||
      fromCopperLayerIndex === toCopperLayerIndex ||
      connectedCopperLayerIndices.some(
        (copperLayerIndex) => copperLayerIndex < 0,
      )
    )
      throw new Error(`Invalid layer span for PCB via '${pcbVia.pcb_via_id}'`)
    const copperLayerPairKey: PcbViaSpanKey = `${fromCopperLayerIndex}:${toCopperLayerIndex}`
    const viaSpan: PcbStackupViaSpan = viaSpansByCopperLayerPair.get(
      copperLayerPairKey,
    ) ?? {
      fromCopperLayerIndex,
      toCopperLayerIndex,
      viaType:
        fromCopperLayerIndex === 0 &&
        toCopperLayerIndex === copperLayers.length - 1
          ? "through"
          : fromCopperLayerIndex === 0 ||
              toCopperLayerIndex === copperLayers.length - 1
            ? "blind"
            : "buried",
      pcb_via_ids: [],
    }
    viaSpan.pcb_via_ids.push(pcbVia.pcb_via_id)
    viaSpansByCopperLayerPair.set(copperLayerPairKey, viaSpan)
  }
  return [...viaSpansByCopperLayerPair.values()].sort(
    (firstViaSpan, secondViaSpan) =>
      firstViaSpan.fromCopperLayerIndex - secondViaSpan.fromCopperLayerIndex ||
      secondViaSpan.toCopperLayerIndex - firstViaSpan.toCopperLayerIndex,
  )
}

/** Build the drawing's layer and drill objects from an existing pcb_stackup. */
export function createStackupDrawingObjects(
  circuitJson: AnyCircuitElement[],
  pcbBoardId?: string,
): PcbStackupDrawingObjects {
  const pcbBoard = getPcbStackupBoard(circuitJson, pcbBoardId)
  const pcbStackups = circuitJson.filter(
    (circuitJsonElement) =>
      circuitJsonElement.type === "pcb_stackup" &&
      circuitJsonElement.pcb_board_id === pcbBoard.pcb_board_id,
  )
  if (pcbStackups.length > 1)
    throw new Error(
      `Multiple stackups for PCB board '${pcbBoard.pcb_board_id}'`,
    )
  if (!pcbStackups[0])
    throw new Error(
      `No pcb_stackup found for PCB board '${pcbBoard.pcb_board_id}'`,
    )
  const pcbStackup = pcb_stackup.parse(pcbStackups[0])
  const stackupLayers = pcbStackup.layers
  if (
    stackupLayers.some(
      (stackupLayer) =>
        stackupLayer.thickness !== undefined &&
        (!Number.isFinite(stackupLayer.thickness) ||
          stackupLayer.thickness <= 0),
    )
  )
    throw new Error("Stackup layer thicknesses must be positive and finite")
  const copperLayers = stackupLayers.filter(
    (stackupLayer) => stackupLayer.layer_type === "copper",
  )
  const copperLayerNames = copperLayers.map((copperLayer) => copperLayer.layer)
  if (
    !copperLayers.length ||
    new Set(copperLayerNames).size !== copperLayers.length
  )
    throw new Error("Stackup must contain distinct copper layers")
  return {
    pcbBoard,
    stackupLayers,
    copperLayers,
    pcb_stackup_id: pcbStackup.pcb_stackup_id,
    viaSpans: getPcbStackupViaSpans(circuitJson, { pcbBoard, copperLayers }),
  }
}
