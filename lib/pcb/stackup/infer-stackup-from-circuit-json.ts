import { type AnyCircuitElement, layer_ref } from "circuit-json"
import {
  type PcbStackupDrawingLayer,
  type PcbStackupDrawingObjects,
  getPcbStackupBoard,
  getPcbStackupViaSpans,
} from "./create-stackup-drawing-objects"

/** Explicitly infer drawing layers from num_layers, without physical thicknesses. */
export function inferStackupFromCircuitJson(
  circuitJson: AnyCircuitElement[],
  pcbBoardId?: string,
): PcbStackupDrawingObjects {
  const pcbBoard = getPcbStackupBoard(circuitJson, pcbBoardId)
  if (
    circuitJson.some(
      (circuitJsonElement) =>
        circuitJsonElement.type === "pcb_stackup" &&
        circuitJsonElement.pcb_board_id === pcbBoard.pcb_board_id,
    )
  )
    throw new Error(
      "Cannot infer a stackup when this board already has pcb_stackup",
    )
  const copperLayerCount = pcbBoard.num_layers ?? 2
  if (!Number.isInteger(copperLayerCount) || copperLayerCount < 1)
    throw new Error("PCB num_layers must be a positive integer")
  const copperLayerNames = Array.from(
    { length: copperLayerCount },
    (_, copperLayerIndex) =>
      layer_ref.parse(
        copperLayerIndex === 0
          ? "top"
          : copperLayerIndex === copperLayerCount - 1
            ? "bottom"
            : `inner${copperLayerIndex}`,
      ),
  )
  const stackupLayers = copperLayerNames.flatMap(
    (layer, copperLayerIndex): PcbStackupDrawingLayer[] => [
      ...(copperLayerIndex === 0
        ? []
        : [
            {
              layer_type: "dielectric" as const,
              material_name: pcbBoard.material?.toUpperCase(),
            },
          ]),
      { layer_type: "copper", layer },
    ],
  )
  const copperLayers = stackupLayers.filter(
    (stackupLayer) => stackupLayer.layer_type === "copper",
  )
  return {
    pcbBoard,
    stackupLayers,
    copperLayers,
    viaSpans: getPcbStackupViaSpans(circuitJson, { pcbBoard, copperLayers }),
  }
}
