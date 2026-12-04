import { expect, test } from "bun:test"
import Color from "color"
import { getScopeTextColors } from "lib/sim/simulation-graph-svg/get-scope-text-colors"
import { colorMap } from "lib/utils/colors"

test("scope text remains readable for bright, dark, and translucent channel colors", () => {
  const background = Color(colorMap.schematic.background)
  const white = Color("#ffffff")
  const colors = [
    "#315cff",
    "#ff8c00",
    "#00c88a",
    "#ff42e6",
    "#7c4dff",
    "#ffffff",
    "#000000",
    "#808080",
    "rgba(255, 140, 0, 0.2)",
    "rgba(0, 0, 0, 0.3)",
  ]

  for (const color of colors) {
    const trace = Color(color)
    const text = getScopeTextColors(color)
    const headerBackground = trace.alpha(1).mix(white, 1 - trace.alpha())
    expect(Color(text.axisTitle).contrast(background)).toBeGreaterThanOrEqual(4.5)
    expect(
      Color(text.legendHeader).contrast(headerBackground),
    ).toBeGreaterThanOrEqual(4.5)
  }
})
