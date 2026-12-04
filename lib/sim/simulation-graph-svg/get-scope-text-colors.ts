import Color from "color"
import { colorMap } from "lib/utils/colors"

interface ScopeTextColors {
  axisTitle: string
  legendHeader: string
}

export function getScopeTextColors(traceColor: string): ScopeTextColors {
  const trace = Color(traceColor)
  const opaqueTrace = trace.alpha(1)
  const background = Color(colorMap.schematic.background)
  const black = Color("#000000")
  const white = Color("#ffffff")
  const target =
    black.contrast(background) >= white.contrast(background) ? black : white

  let axisTitle = opaqueTrace
  for (let step = 0; step <= 100; step++) {
    axisTitle = Color(opaqueTrace.mix(target, step / 100).hex())
    if (axisTitle.contrast(background) >= 4.5) break
  }

  // Translucent header bars are painted over the white channel card.
  const headerBackground = opaqueTrace.mix(white, 1 - trace.alpha())
  const legendHeader =
    black.contrast(headerBackground) >= white.contrast(headerBackground)
      ? black
      : white

  return {
    axisTitle: axisTitle.hex(),
    legendHeader: legendHeader.hex(),
  }
}
