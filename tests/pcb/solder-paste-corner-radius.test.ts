import { expect, test } from "bun:test"
import type { AnyCircuitElement, PcbSolderPaste } from "circuit-json"
import {
  convertCircuitJsonToPcbSvg,
  convertCircuitJsonToSolderPasteMask,
} from "lib"
import { parseSync } from "svgson"

// circuit-json#1068 adds this optional field to rectangular paste apertures.
type RectPaste = Extract<PcbSolderPaste, { shape: "rect" | "rotated_rect" }> & {
  corner_radius?: number
}
type Layer = "top" | "bottom"

const board: AnyCircuitElement = {
  type: "pcb_board",
  pcb_board_id: "board",
  center: { x: 0, y: 0 },
  width: 16,
  height: 12,
  num_layers: 2,
  material: "fr4",
  thickness: 1.6,
}

const makePaste = (
  layer: Layer,
  geometry: { shape: "rect" } | { shape: "rotated_rect"; ccw_rotation: number },
): RectPaste => ({
  type: "pcb_solder_paste",
  pcb_solder_paste_id: `paste_${layer}`,
  layer,
  x: 0,
  y: 0,
  width: 3.2,
  height: 2.2,
  corner_radius: 0.8,
  ...geometry,
})

const renderers = {
  pcb: (circuitJson: AnyCircuitElement[], layer: Layer) =>
    convertCircuitJsonToPcbSvg(circuitJson, {
      layer,
      showSolderPaste: true,
      width: 800,
      height: 600,
    }),
  mask: (circuitJson: AnyCircuitElement[], layer: Layer) =>
    convertCircuitJsonToSolderPasteMask(circuitJson, {
      layer,
      width: 800,
      height: 600,
    }),
}

const getPasteRect = (svg: string) => {
  const paste = parseSync(svg).children.find(
    (node) => node.attributes["data-type"] === "pcb_solder_paste",
  )
  if (!paste || paste.name !== "rect") {
    throw new Error("Expected a rectangular solder-paste aperture")
  }
  return paste.attributes
}

const visualCircuit: AnyCircuitElement[] = [board]
for (const layer of ["top", "bottom"] as const) {
  const roundedRect = makePaste(layer, { shape: "rect" })
  const roundedRotated = makePaste(layer, {
    shape: "rotated_rect",
    ccw_rotation: 30,
  })
  const { corner_radius, ...sharpRect } = roundedRect
  const examples = [
    { paste: roundedRect, x: -4, y: 2.5, label: "rect / radius 0.8" },
    { paste: roundedRotated, x: 4, y: 2.5, label: "30 deg / radius 0.8" },
    { paste: sharpRect, x: -4, y: -2.5, label: "rect / no radius" },
    {
      paste: { ...roundedRotated, corner_radius: 0 },
      x: 4,
      y: -2.5,
      label: "30 deg / radius 0",
    },
  ]

  for (const [index, { paste, x, y, label }] of examples.entries()) {
    visualCircuit.push(
      { ...paste, x, y, pcb_solder_paste_id: `paste_${layer}_${index}` },
      {
        type: "pcb_silkscreen_text",
        pcb_silkscreen_text_id: `label_${layer}_${index}`,
        layer,
        font: "tscircuit2024",
        font_size: 0.45,
        anchor_position: { x, y: y + 1.8 },
        anchor_alignment: "center",
        text: label,
      },
    )
  }
}

const geometries = [
  { shape: "rect" },
  { shape: "rotated_rect", ccw_rotation: 30 },
  { shape: "rotated_rect", ccw_rotation: 0 },
] as const

for (const layer of ["top", "bottom"] as const) {
  for (const [view, render] of Object.entries(renderers)) {
    test(`${layer} ${view} shows rounded paste and sharp controls`, async () => {
      const svg = render(visualCircuit, layer)
      const pastes = parseSync(svg).children.filter(
        (node) => node.attributes["data-type"] === "pcb_solder_paste",
      )
      expect(pastes).toHaveLength(4)
      expect(
        pastes.every((p) => p.attributes["data-pcb-layer"] === layer),
      ).toBe(true)
      await expect(svg).toMatchSvgSnapshot(
        import.meta.path,
        `solder-paste-corner-radius.${layer}-${view}`,
      )
    })

    for (const geometry of geometries) {
      const name =
        geometry.shape === "rect"
          ? "rect"
          : `rotated_rect ${geometry.ccw_rotation} deg`
      const paste = makePaste(layer, geometry)
      // Render and parse outside test.failing so setup errors cannot satisfy it.
      const attributes = getPasteRect(render([board, paste], layer))

      test.failing(`${layer} ${view} ${name} scales its corner radius`, () => {
        expect(Number(attributes.rx) / Number(attributes.width)).toBeCloseTo(
          0.8 / 3.2,
        )
        expect(Number(attributes.ry) / Number(attributes.height)).toBeCloseTo(
          0.8 / 2.2,
        )
      })

      test(`${layer} ${view} ${name} keeps absent and zero radii sharp`, () => {
        const { corner_radius, ...withoutRadius } = paste
        for (const control of [withoutRadius, { ...paste, corner_radius: 0 }]) {
          const sharp = getPasteRect(render([board, control], layer))
          expect(Number(sharp.rx ?? 0)).toBe(0)
          expect(Number(sharp.ry ?? 0)).toBe(0)
        }
      })
    }
  }
}
