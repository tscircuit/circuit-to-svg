import { expect, test } from "bun:test"
import type { AnyCircuitElement } from "circuit-json"
import { convertCircuitJsonToSchematicSvg } from "lib/index"
import uno from "./assets/arduino-uno-usb-detail.json"

// Converted from the Arduino Uno (Type-C) USB sheet excerpt in kicad-to-circuit-json.
// U3 has seven consecutive labels on a 2.54 mm pitch. Only R1 is marked DNP.
const circuit = uno as AnyCircuitElement[]
const options = { width: 900, height: 820 }

test("Arduino Uno USB labels and do-not-populate resistor", () => {
  const svg = convertCircuitJsonToSchematicSvg(circuit, options)
  expect(svg).toMatchSvgSnapshot(import.meta.path)
})
