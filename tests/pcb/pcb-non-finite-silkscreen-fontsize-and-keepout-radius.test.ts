import { expect, test } from "bun:test"
import type { AnyCircuitElement, PCBKeepout } from "circuit-json"
import { convertCircuitJsonToPcbSvg } from "lib/index"
import { createSvgObjectsFromPcbKeepout } from "lib/pcb/svg-object-fns/create-svg-objects-from-pcb-keepout"
import { DEFAULT_PCB_COLOR_MAP } from "lib/pcb/colors"
import { identity } from "transformation-matrix"

test("pcb silkscreen text degrades non-finite font_size to default 1 without emitting NaN", () => {
  const makeCircuit = (fontSize: number, isKnockout = false) =>
    [
      {
        type: "pcb_board",
        pcb_board_id: "board_0",
        center: { x: 0, y: 0 },
        width: 20,
        height: 20,
        thickness: 1.6,
        num_layers: 2,
      },
      {
        type: "pcb_silkscreen_text",
        pcb_silkscreen_text_id: "silk_0",
        pcb_component_id: "comp_0",
        text: "hi",
        anchor_position: { x: 3, y: 3 },
        anchor_alignment: "center",
        font: "tscircuit2024",
        font_size: fontSize,
        layer: "top",
        ccw_rotation: 0,
        is_knockout: isKnockout,
      },
    ] as AnyCircuitElement[]

  const defaultSvg = convertCircuitJsonToPcbSvg(makeCircuit(1))
  const defaultFontSizeMatch = defaultSvg.match(/font-size="([^"]+)"/)
  expect(defaultFontSizeMatch).not.toBeNull()

  for (const invalidFontSize of [
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
    -1,
  ]) {
    const svg = convertCircuitJsonToPcbSvg(makeCircuit(invalidFontSize))
    expect(svg).not.toContain("NaN")
    expect(svg).not.toContain("Infinity")
    expect(svg).toContain(`font-size="${defaultFontSizeMatch![1]}"`)
  }

  const knockoutSvg = convertCircuitJsonToPcbSvg(makeCircuit(Number.NaN, true))
  expect(knockoutSvg).not.toContain("NaN")
  expect(knockoutSvg).toContain("pcb-silkscreen-text-knockout")

  const customSvg = convertCircuitJsonToPcbSvg(makeCircuit(2))
  const customFontSize = Number(customSvg.match(/font-size="([^"]+)"/)?.[1])
  const defaultFontSize = Number(defaultFontSizeMatch![1])
  expect(customFontSize).toBeCloseTo(defaultFontSize * 2, 5)
})

test("pcb circle keepout degrades non-finite radius to 0 without emitting NaN", () => {
  const makeCircuit = (radius: number) =>
    [
      {
        type: "pcb_board",
        pcb_board_id: "board_0",
        center: { x: 0, y: 0 },
        width: 20,
        height: 20,
        thickness: 1.6,
        num_layers: 2,
      },
      {
        type: "pcb_keepout",
        pcb_keepout_id: "keepout_0",
        shape: "circle",
        center: { x: 5, y: 5 },
        radius,
        layers: ["top"],
      },
    ] as AnyCircuitElement[]

  for (const invalidRadius of [
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
    -2,
  ]) {
    const svg = convertCircuitJsonToPcbSvg(makeCircuit(invalidRadius))
    expect(svg).not.toContain("NaN")
    expect(svg).not.toContain("Infinity")
    expect(svg).toContain('r="0"')

    const boardlessSvg = convertCircuitJsonToPcbSvg([
      {
        type: "pcb_keepout",
        pcb_keepout_id: "keepout_boardless",
        shape: "circle",
        center: { x: 5, y: 5 },
        radius: invalidRadius,
        layers: ["top"],
      },
    ] as AnyCircuitElement[])
    expect(boardlessSvg).not.toContain("NaN")
    expect(boardlessSvg).not.toContain("Infinity")
    expect(boardlessSvg).toContain('r="0"')
  }

  const infinityKeepoutObjects = createSvgObjectsFromPcbKeepout(
    {
      type: "pcb_keepout",
      pcb_keepout_id: "keepout_inf",
      shape: "circle",
      center: { x: 5, y: 5 },
      radius: Number.POSITIVE_INFINITY,
      layers: ["top"],
    } as PCBKeepout,
    {
      transform: identity(),
      colorMap: DEFAULT_PCB_COLOR_MAP,
    },
  )
  expect(infinityKeepoutObjects.length).toBe(2)
  for (const obj of infinityKeepoutObjects) {
    expect(obj.attributes.r).toBe("0")
  }

  const validSvg = convertCircuitJsonToPcbSvg(makeCircuit(2))
  expect(validSvg).not.toContain("NaN")
  const radiusMatch = validSvg.match(
    /class="pcb-keepout pcb-keepout-circle[^"]*"[^>]*r="([^"]+)"/,
  )
  expect(Number(radiusMatch?.[1])).toBeGreaterThan(0)
})
