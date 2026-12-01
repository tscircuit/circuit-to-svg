import { expect, test } from "bun:test"
import type { CircuitJson } from "circuit-json"
import { convertCircuitJsonToSchematicSvg } from "lib"
import circuitJson from "./assets/nema14-crystal-symbol-compatibility.circuit.json"

// Clock records extracted unchanged from AnasSarkiz/NEMA14_RP2040 v1.13.2:
// https://registry-api.tscircuit.com/package_files/get?package_release_id=09993ba5-47a4-4aa5-bc46-0791709b7698&file_path=index.circuit.json
// Saved pins use the old crystal_4pin_right geometry; newer artwork moves them.
test("saved four-pin crystal wires remain connected after an artwork update", () => {
  const svg = convertCircuitJsonToSchematicSvg(circuitJson as CircuitJson, {
    schematicSheetId: "schematic_sheet_2",
    width: 1000,
    height: 500,
    grid: false,
  })

  expect(svg).toMatchSvgSnapshot(import.meta.path)
})
