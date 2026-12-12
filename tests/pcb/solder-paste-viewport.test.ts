import { expect, test } from "bun:test"
import type { PcbBoard, PcbSolderPaste } from "circuit-json"
import {
  convertCircuitJsonToPcbSvg,
  convertCircuitJsonToSolderPasteMask,
} from "lib"
import { getComprehensivePcbBounds } from "lib/pcb/get-pcb-bounds-from-circuit-json"
import { parseSync } from "svgson"

const rect = {
  type: "pcb_solder_paste",
  pcb_solder_paste_id: "rect",
  layer: "top",
  shape: "rect",
  x: 11,
  y: -8,
  width: 6,
  height: 3,
} as const satisfies PcbSolderPaste

const farSide = {
  ...rect,
  pcb_solder_paste_id: "far_side",
  layer: "bottom",
  x: -100,
} as const

const renderers = {
  pcb: (paste: PcbSolderPaste[]) =>
    convertCircuitJsonToPcbSvg(paste, { layer: "top", showSolderPaste: true }),
  mask: (paste: PcbSolderPaste[]) =>
    convertCircuitJsonToSolderPasteMask(paste, { layer: "top" }),
}

for (const [view, render] of Object.entries(renderers)) {
  test(`${view} fits the full aperture with 1 mm padding`, () => {
    const svg = render([rect])
    const aperture = parseSync(svg).children.find(
      (node) => node.attributes.class === "pcb-solder-paste",
    )!
    expect(aperture.attributes).toMatchObject({
      x: "100",
      y: "150",
      width: "600",
      height: "300",
    })
  })

  test(`${view} ignores the opposite layer when fitting paste`, () => {
    expect(render([rect, farSide])).toBe(render([rect]))
    expect(render([farSide])).not.toMatch(/NaN|Infinity|pcb-solder-paste/)
  })
}

test("hidden paste does not shrink the board preview", () => {
  const board: PcbBoard = {
    type: "pcb_board",
    pcb_board_id: "board",
    center: { x: 0, y: 0 },
    width: 8,
    height: 5,
    num_layers: 2,
    material: "fr4",
    thickness: 1.6,
  }
  expect(convertCircuitJsonToPcbSvg([board, farSide])).toBe(
    convertCircuitJsonToPcbSvg([board]),
  )
})

test("paste bounds include diameters, dimensions and rotation", () => {
  const { width, height, ...center } = rect
  const cases: [PcbSolderPaste, number, number][] = [
    [{ ...center, shape: "circle", radius: 2 }, 4, 4],
    [{ ...rect, shape: "oval" }, width, height],
    [{ ...rect, shape: "pill", radius: 1.5 }, width, height],
    [
      { ...rect, shape: "rotated_pill", radius: 1.5, ccw_rotation: 90 },
      height,
      width,
    ],
    [
      { ...rect, shape: "rotated_rect", ccw_rotation: 45 },
      9 / Math.SQRT2,
      9 / Math.SQRT2,
    ],
  ]
  for (const [paste, w, h] of cases) {
    const bounds = getComprehensivePcbBounds([paste])
    expect(bounds.maxX - bounds.minX).toBeCloseTo(w)
    expect(bounds.maxY - bounds.minY).toBeCloseTo(h)
  }
})

test("boardless PCB preview fits a row of visible apertures", async () => {
  const svg = renderers.pcb([
    rect,
    {
      ...rect,
      pcb_solder_paste_id: "diagonal",
      shape: "rotated_rect",
      x: 17,
      width: 4,
      height: 2,
      ccw_rotation: 45,
    },
    {
      type: "pcb_solder_paste",
      pcb_solder_paste_id: "circle",
      shape: "circle",
      layer: "top",
      x: 22,
      y: -8,
      radius: 2.5,
    },
    farSide,
  ])
  await expect(svg).toMatchSvgSnapshot(import.meta.path)
})
