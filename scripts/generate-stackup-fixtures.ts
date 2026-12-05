import { createHash } from "node:crypto"
import { writeFileSync } from "node:fs"
import {
  type LayerRef,
  type PcbStackupLayer,
  layer_ref,
  pcb_board,
  pcb_stackup,
  pcb_via,
} from "circuit-json"
import { KicadToCircuitJsonConverter } from "kicad-to-circuit-json"
import { parseKicadPcb } from "kicadts"

// These are view-specific projections of native CAD, not complete netlists.
// The importer supplies board dimensions and every via. Physical construction
// is mapped from setup/stackup because the importer does not emit pcb_stackup.
const sources = [
  {
    name: "ddr5-testbed",
    title: "Antmicro DDR5 Testbed",
    url: "https://raw.githubusercontent.com/antmicro/ddr5-testbed/5db9286b45b5ad9b44f2d82230609038476f95b9/ddr5-testbed.kicad_pcb",
    sha256: "8cfcf156d523abab998d94b9595d539aaae31baa403f0925d38024add8a64610",
  },
  {
    name: "joule-thief",
    title: "Suneater Labs Joule Thief R1",
    url: "https://raw.githubusercontent.com/tscircuit/kicad-to-circuit-json/6241493d2241d0d380151162f94badf199c2c264/tests/repros/repro01-joule-thief/joule-thief.kicad_pcb",
    sha256: "d4f803045dac50ccb4c30672dea2049d52205f61c0bb93949b836269030f8150",
  },
]
const sha256 = (value: string) =>
  createHash("sha256").update(value).digest("hex")
const toLayerRef = (name: string): LayerRef => {
  if (name === "F.Cu") return "top"
  if (name === "B.Cu") return "bottom"
  const match = /^In(\d+)\.Cu$/.exec(name)
  if (!match) throw new Error(`Unsupported native copper layer: ${name}`)
  return layer_ref.parse(`inner${Number(match[1])}`)
}

for (const source of sources) {
  const response = await fetch(source.url)
  if (!response.ok) throw new Error(`Could not download ${source.url}`)
  const nativeSource = await response.text()
  if (sha256(nativeSource) !== source.sha256)
    throw new Error(`Native source hash mismatch: ${source.name}`)
  const native = parseKicadPcb(nativeSource)
  const converter = new KicadToCircuitJsonConverter()
  converter.addFile(`${source.name}.kicad_pcb`, nativeSource)
  converter.runUntilFinished()
  const converted = converter.getOutput()
  const importedBoard = converted.find(
    (element) => element.type === "pcb_board",
  )
  if (!importedBoard || importedBoard.type !== "pcb_board")
    throw new Error("Native board was not imported")
  const { pcb_board_id, center, width, height, num_layers, thickness } =
    importedBoard
  const board = {
    type: "pcb_board" as const,
    pcb_board_id,
    center,
    width,
    height,
    num_layers,
    thickness,
  }
  // Validate without storing schema defaults as if they came from the board.
  pcb_board.strict().parse(board)
  const nativeLayers = native.setup?.stackup?.layers
  if (!nativeLayers) throw new Error("Native physical stackup is missing")
  const layers = nativeLayers.flatMap((layer): PcbStackupLayer[] => {
    if (
      ["copper", "core", "prepreg"].includes(layer.type ?? "") &&
      layer.thickness === undefined
    )
      throw new Error(`Native layer thickness is missing: ${layer.name}`)
    if (layer.type === "copper")
      return [
        {
          layer_type: "copper",
          layer: toLayerRef(layer.name),
          thickness: layer.thickness!,
        },
      ]
    if (layer.type === "core" || layer.type === "prepreg")
      return [
        {
          layer_type: "dielectric",
          dielectric_type: layer.type,
          thickness: layer.thickness!,
          material_name: layer.material,
          relative_permittivity: layer.epsilonR,
          loss_tangent: layer.lossTangent,
        },
      ]
    if (layer.name === "F.Mask" || layer.name === "B.Mask")
      return [
        {
          layer_type: "soldermask",
          thickness: layer.thickness,
        },
      ]
    // Silk and paste are not physical stackup layer types in Circuit JSON.
    return []
  })
  const stackup = pcb_stackup.parse({
    type: "pcb_stackup",
    pcb_stackup_id: `pcb_stackup_${source.name}`,
    pcb_board_id: board.pcb_board_id,
    layers,
  })
  const vias = converted
    .filter((element) => element.type === "pcb_via")
    .map((via) =>
      pcb_via.parse({
        type: "pcb_via",
        pcb_via_id: via.pcb_via_id,
        x: via.x,
        y: via.y,
        outer_diameter: via.outer_diameter,
        hole_diameter: via.hole_diameter,
        layers: via.layers,
      }),
    )
  if (vias.length !== native.vias.length)
    throw new Error("Not every native via was preserved")
  const fixture = [board, stackup, ...vias]
  const path = `examples/assets/${source.name}-stackup.json`
  writeFileSync(path, `${JSON.stringify(fixture, null, 2)}\n`)
  writeFileSync(
    `examples/assets/${source.name}-stackup.provenance.json`,
    `${JSON.stringify(
      {
        ...source,
        converter: "kicad-to-circuit-json@0.0.154",
        parser: "kicadts@0.0.53",
        schema: "circuit-json@0.0.565",
        projection:
          "Imported board dimensions and all native vias; physical layers mapped from native setup/stackup. No component, trace, or net records.",
        fixtureSha256: sha256(JSON.stringify(fixture)),
        nativeViaCount: native.vias.length,
        copperLayerCount: layers.filter(
          (layer) => layer.layer_type === "copper",
        ).length,
      },
      null,
      2,
    )}\n`,
  )
  process.stdout.write(
    `${path}: ${num_layers} copper layers, ${vias.length} native vias\n`,
  )
}
