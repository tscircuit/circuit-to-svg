import { expect, test } from "bun:test"
import type { AnyCircuitElement } from "circuit-json"
import { convertCircuitJsonToSchematicSvg } from "lib"
import functionalDiagram from "./assets/tps2117-functional.json"
import applicationSymbol from "./assets/tps2117-vout.json"

// These fixtures are the routed functional figure and the U1 excerpt from the
// TPS2117 application figure. Both use the public schematic renderer directly.
test("TPS2117 wires inside the shaded package", () => {
  const svg = convertCircuitJsonToSchematicSvg(
    functionalDiagram as AnyCircuitElement[],
    { width: 1000, height: 400, includeVersion: false },
  )
  expect(svg).toMatchSvgSnapshot(import.meta.path, "tps2117-functional")
})

test("TPS2117 VOUT package pin numbers", () => {
  const svg = convertCircuitJsonToSchematicSvg(
    applicationSymbol as AnyCircuitElement[],
    { width: 350, height: 340, includeVersion: false },
  )
  expect(svg).toMatchSvgSnapshot(import.meta.path, "tps2117-vout")
})
