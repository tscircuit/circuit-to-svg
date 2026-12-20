/**
 * TODO use @tscircuit/pcb-colors when it's published
 */
import type { PcbColorMap } from "./colors"
import { DEFAULT_PCB_COLOR_MAP } from "./colors"

export const LAYER_NAME_TO_COLOR: Record<string, string> = {
  ...DEFAULT_PCB_COLOR_MAP.copper,
}

export function layerNameToColor(
  layerName: string,
  colorMap: PcbColorMap = DEFAULT_PCB_COLOR_MAP,
) {
  if (Object.hasOwn(colorMap.copper, layerName)) {
    return colorMap.copper[layerName as keyof typeof colorMap.copper] ?? "white"
  }
  return "white"
}

export const SOLDER_PASTE_LAYER_NAME_TO_COLOR = {
  bottom: "rgb(105, 105, 105)",
  top: "rgb(105, 105, 105)",
}

export function solderPasteLayerNameToColor(layerName: string) {
  if (Object.hasOwn(SOLDER_PASTE_LAYER_NAME_TO_COLOR, layerName)) {
    return SOLDER_PASTE_LAYER_NAME_TO_COLOR[
      layerName as keyof typeof SOLDER_PASTE_LAYER_NAME_TO_COLOR
    ]
  }
  return "rgb(105, 105, 105)"
}
