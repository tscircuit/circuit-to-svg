import { expect, test } from "bun:test"
import type { CircuitJson } from "circuit-json"
import { convertCircuitJsonToSchematicSvg } from "lib"
import { parseSync } from "svgson"
import { applyToPoint, fromString } from "transformation-matrix"
import circuitJson from "./assets/nema14-crystal-symbol-compatibility.circuit.json"

// Clock records extracted unchanged from AnasSarkiz/NEMA14_RP2040 v1.13.2:
// https://registry-api.tscircuit.com/package_files/get?package_release_id=09993ba5-47a4-4aa5-bc46-0791709b7698&file_path=index.circuit.json
// Saved pins use the old crystal_4pin_right geometry; newer artwork moves them.
test("saved four-pin crystal wires remain connected after an artwork update", () => {
  const circuit = circuitJson as CircuitJson
  const original = JSON.stringify(circuit)
  const svg = convertCircuitJsonToSchematicSvg(circuit, {
    schematicSheetId: "schematic_sheet_2",
    width: 1000,
    height: 500,
    grid: false,
  })

  const root = parseSync(svg)
  const realToScreenTransform = fromString(
    root.attributes["data-real-to-screen-transform"]!,
  )
  const crystal = circuit
    .filter((element) => element.type === "schematic_component")
    .find((element) => element.symbol_name === "crystal_4pin_right")!
  const crystalPorts = circuit
    .filter((element) => element.type === "schematic_port")
    .filter(
      (element) =>
        element.schematic_component_id === crystal.schematic_component_id,
    )
  expect(crystalPorts).toHaveLength(4)
  const crystalGroup = root.children.find(
    (node) =>
      node.attributes["data-schematic-component-id"] ===
      crystal.schematic_component_id,
  )!
  const vertices = crystalGroup.children
    .filter((node) => node.attributes.class === "sch-component-symbol-path")
    .flatMap((path) =>
      Array.from(
        path.attributes.d!.matchAll(/[ML]\s+([-\d.e+]+)\s+([-\d.e+]+)/g),
        ([, x, y]) => ({ x: Number(x), y: Number(y) }),
      ),
    )
  for (const port of crystalPorts) {
    const expected = applyToPoint(realToScreenTransform, port.center)
    expect(
      vertices.some(
        (point) =>
          Math.hypot(point.x - expected.x, point.y - expected.y) < 1e-6,
      ),
    ).toBe(true)
  }
  expect(JSON.stringify(circuit)).toBe(original)
  expect(svg).toMatchSvgSnapshot(import.meta.path)
})
