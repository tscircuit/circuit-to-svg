import { expect, test } from "bun:test"
import type { AnyCircuitElement } from "circuit-json"
import { convertCircuitJsonToSchematicSvg } from "lib/index"

test("schematic component degrades non-finite size dimensions without emitting NaN", () => {
  const makeCircuit = (width: number, height: number) =>
    [
      {
        type: "source_component",
        source_component_id: "src_0",
        name: "U1",
        ftype: "simple_chip",
      },
      {
        type: "schematic_component",
        schematic_component_id: "sch_comp_0",
        source_component_id: "src_0",
        center: { x: 0, y: 0 },
        size: { width, height },
        is_box_with_pins: true,
      },
      {
        type: "schematic_port",
        schematic_port_id: "sch_port_0",
        schematic_component_id: "sch_comp_0",
        center: { x: -1.5, y: 0 },
        facing_direction: "left",
        pin_number: 1,
        display_pin_label: "IN",
      },
      {
        type: "schematic_port",
        schematic_port_id: "sch_port_1",
        schematic_component_id: "sch_comp_0",
        center: { x: 1.5, y: 0 },
        facing_direction: "right",
        pin_number: 2,
        display_pin_label: "OUT",
      },
    ] as AnyCircuitElement[]

  for (const [width, height] of [
    [Number.NaN, 2],
    [2, Number.NaN],
    [Number.NaN, Number.NaN],
    [Number.POSITIVE_INFINITY, 2],
    [2, Number.NEGATIVE_INFINITY],
    [-2, 2],
  ] as const) {
    const svg = convertCircuitJsonToSchematicSvg(makeCircuit(width, height))
    expect(svg).not.toContain("NaN")
    expect(svg).not.toContain("Infinity")
    expect(svg).toContain('class="component chip sch-component-body"')
    expect(svg).toContain('class="component-overlay sch-component-overlay"')
  }

  const validSvg = convertCircuitJsonToSchematicSvg(makeCircuit(2, 2))
  expect(validSvg).not.toContain("NaN")
  const widthMatch = validSvg.match(
    /class="component chip sch-component-body"[^>]*\swidth="([^"]+)"/,
  )
  const heightMatch = validSvg.match(
    /class="component chip sch-component-body"[^>]*\sheight="([^"]+)"/,
  )
  expect(Number(widthMatch?.[1])).toBeGreaterThan(0)
  expect(Number(heightMatch?.[1])).toBeGreaterThan(0)
})
