import { expect, test } from "bun:test"
import type { SchematicComponent, SchematicPort } from "circuit-json"
import { resolveSchematicSymbol } from "lib/utils/resolve-schematic-symbol"
import { symbols, type SchSymbol } from "schematic-symbols"
import { applyToPoint, compose, scale, translate } from "transformation-matrix"

test("legacy symbols require a complete matching terminal layout", () => {
  for (const direction of ["right", "left", "up", "down"] as const) {
    const symbolName = `crystal_4pin_${direction}` as const
    const currentSymbol: SchSymbol = symbols[symbolName]
    const legacySymbol = currentSymbol.legacyVariants![0]!
    for (const symbol of [currentSymbol, legacySymbol]) {
      for (const symbolScale of [0.5, 1, 2]) {
        const transform = compose(translate(8, -3), scale(symbolScale))
        const schComponent: SchematicComponent = {
          type: "schematic_component",
          is_box_with_pins: true,
          schematic_component_id: "crystal",
          source_component_id: "crystal",
          symbol_name: symbolName,
          center: applyToPoint(transform, symbol.center),
          size: symbol.size,
        }
        const schPorts: SchematicPort[] = symbol.ports.map(
          (port, pinIndex) => ({
            type: "schematic_port",
            schematic_port_id: `port_${pinIndex}`,
            schematic_component_id: "crystal",
            source_port_id: `port_${pinIndex}`,
            pin_number: Number(
              port.labels.find((label) => /^\d+$/.test(label)),
            ),
            center: applyToPoint(transform, port),
          }),
        )
        const original = JSON.stringify({ schComponent, schPorts })
        expect(resolveSchematicSymbol({ schComponent, schPorts })).toBe(symbol)
        expect(JSON.stringify({ schComponent, schPorts })).toBe(original)

        if (symbol === legacySymbol) {
          expect(
            resolveSchematicSymbol({
              schComponent,
              schPorts: schPorts.slice(1),
            }),
          ).toBe(currentSymbol)
          const displacedPorts = structuredClone(schPorts)
          displacedPorts[0]!.center.x += 0.1
          expect(
            resolveSchematicSymbol({ schComponent, schPorts: displacedPorts }),
          ).toBe(currentSymbol)
          const mislabeledPorts = structuredClone(schPorts)
          mislabeledPorts[0]!.pin_number = 99
          expect(
            resolveSchematicSymbol({ schComponent, schPorts: mislabeledPorts }),
          ).toBe(currentSymbol)
        }
      }
    }
  }
})
