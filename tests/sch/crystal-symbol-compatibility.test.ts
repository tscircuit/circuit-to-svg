import { expect, test } from "bun:test"
import type { CircuitJson } from "circuit-json"
import { convertCircuitJsonToSchematicSvg } from "lib"
import { symbols, type SchSymbol } from "schematic-symbols"
import { parseSync } from "svgson"
import {
  applyToPoint,
  compose,
  fromString,
  scale,
  translate,
} from "transformation-matrix"

test("old and current crystal terminals meet saved wires in every orientation", () => {
  const circuitJson: CircuitJson = []
  for (const [column, direction] of ["right", "left", "up", "down"].entries()) {
    const symbolName = `crystal_4pin_${direction}` as keyof typeof symbols
    const currentSymbol: SchSymbol = symbols[symbolName]
    for (const [variantIndex, symbol] of [
      currentSymbol,
      currentSymbol.legacyVariants![0]!,
    ].entries()) {
      for (const [scaleIndex, symbolScale] of [0.5, 2].entries()) {
        const id = `${direction}-${variantIndex}-${symbolScale}`
        const transform = compose(
          translate(column * 8, -(variantIndex * 2 + scaleIndex) * 8),
          scale(symbolScale),
        )
        circuitJson.push(
          {
            type: "source_component",
            source_component_id: id,
            name: `${variantIndex ? "legacy" : "current"} ${direction} ${symbolScale}x`,
            ftype: "simple_crystal",
            frequency: 12000000,
          },
          {
            type: "schematic_component",
            is_box_with_pins: true,
            schematic_component_id: id,
            source_component_id: id,
            center: applyToPoint(transform, symbol.center),
            size: symbol.size,
            symbol_name: symbolName,
            symbol_display_value: "12 MHz",
          },
        )
        for (const [pinIndex, port] of symbol.ports.entries()) {
          const portId = `${id}-${pinIndex}`
          const pinNumber = Number(
            port.labels.find((label) => /^\d+$/.test(label)),
          )
          const point = applyToPoint(transform, port)
          const wireEnd = applyToPoint(compose(transform, scale(1.5)), port)
          circuitJson.push(
            {
              type: "source_port",
              source_port_id: portId,
              source_component_id: id,
              name: `pin${pinNumber}`,
              pin_number: pinNumber,
            },
            {
              type: "schematic_port",
              schematic_port_id: portId,
              source_port_id: portId,
              schematic_component_id: id,
              center: point,
              pin_number: pinNumber,
            },
            {
              type: "source_trace",
              source_trace_id: portId,
              connected_source_port_ids: [portId],
              connected_source_net_ids: [],
            },
            {
              type: "schematic_trace",
              schematic_trace_id: portId,
              source_trace_id: portId,
              junctions: [],
              edges: [{ from: point, to: wireEnd }],
            },
          )
        }
      }
    }
  }
  const original = JSON.stringify(circuitJson)
  const svg = convertCircuitJsonToSchematicSvg(circuitJson, {
    width: 1400,
    height: 1400,
    grid: false,
  })
  const realToScreenTransform = fromString(
    svg.match(/data-real-to-screen-transform="([^"]+)"/)![1]!,
  )
  const vertices: { x: number; y: number }[] = []
  const pending = [parseSync(svg)]
  while (pending.length) {
    const node = pending.pop()!
    if (node.attributes.class === "sch-component-symbol-path") {
      for (const match of node.attributes.d!.matchAll(
        /[ML]\s+([-\d.e+]+)\s+([-\d.e+]+)/g,
      )) {
        vertices.push({ x: Number(match[1]), y: Number(match[2]) })
      }
    }
    pending.push(...node.children)
  }
  for (const port of circuitJson.filter(
    (element) => element.type === "schematic_port",
  )) {
    const expected = applyToPoint(realToScreenTransform, port.center)
    expect(
      vertices.some(
        (point) =>
          Math.hypot(point.x - expected.x, point.y - expected.y) < 1e-6,
      ),
    ).toBe(true)
  }
  expect(JSON.stringify(circuitJson)).toBe(original)
  expect(svg).toMatchSvgSnapshot(import.meta.path)
})
