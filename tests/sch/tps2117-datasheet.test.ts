import { expect, test } from "bun:test"
import { any_circuit_element, schematic_rect } from "circuit-json"
import { convertCircuitJsonToSchematicSvg } from "lib"
import { parseSync, type INode } from "svgson"
import functionalDiagram from "./assets/tps2117-functional.json"
import applicationSymbol from "./assets/tps2117-vout.json"

// These fixtures are the routed functional figure and the U1 excerpt from the
// TPS2117 application figure. Both use the public schematic renderer directly.
const elements = (node: INode): INode[] => [
  node,
  ...node.children.flatMap(elements),
]

test("TPS2117 wires inside the shaded package", () => {
  const svg = convertCircuitJsonToSchematicSvg(
    functionalDiagram.map((row) => any_circuit_element.parse(row)),
    { width: 1000, height: 400, includeVersion: false },
  )
  const nodes = elements(parseSync(svg))
  const packageRects = nodes.filter(
    (node) =>
      node.attributes["data-schematic-rect-id"] ===
      "package_schematic_component_0",
  )
  expect(packageRects).toHaveLength(1)
  expect(packageRects[0]!.attributes["data-schematic-component-id"]).toBe(
    "schematic_component_0",
  )
  const firstWire = nodes.findIndex(
    (node) => node.attributes.class === "sch-trace-path",
  )
  expect(firstWire).toBeGreaterThan(nodes.indexOf(packageRects[0]!))
  expect(svg).toMatchSvgSnapshot(import.meta.path, "tps2117-functional")
})

test("TPS2117 VOUT package pin numbers", () => {
  const svg = convertCircuitJsonToSchematicSvg(
    applicationSymbol.map((row) => any_circuit_element.parse(row)),
    { width: 350, height: 340, includeVersion: false },
  )
  const pinNumbers = elements(parseSync(svg))
    .filter((node) => node.attributes.class === "pin-number sch-pin-number")
    .map((node) => node.children[0]?.value)
  expect(pinNumbers).toEqual(["1", "2,7", "3", "4", "5", "6", "8"])
  expect(svg).toContain(">VOUT</text>")
  expect(svg).toMatchSvgSnapshot(import.meta.path, "tps2117-vout")
})

test("only background rectangles move behind wires, including on a DNP component", () => {
  const rect = schematic_rect.parse({
    type: "schematic_rect",
    center: { x: 0, y: 0 },
    width: 2,
    height: 1,
    is_filled: true,
  })
  const owned = { ...rect, schematic_component_id: "U1" }
  const svg = convertCircuitJsonToSchematicSvg([
    {
      type: "schematic_component",
      schematic_component_id: "U1",
      center: rect.center,
      size: { width: 2, height: 1 },
      is_box_with_pins: false,
      do_not_place: true,
    },
    { ...owned, schematic_rect_id: "package", layer: "background" },
    { ...rect, schematic_rect_id: "standalone", layer: "background" },
    { ...owned, schematic_rect_id: "ordinary" },
    { ...rect, schematic_rect_id: "foreground", layer: "foreground" },
    {
      type: "schematic_trace",
      schematic_trace_id: "wire",
      edges: [{ from: { x: -2, y: 0 }, to: { x: 2, y: 0 } }],
      junctions: [],
    },
  ])
  const nodes = elements(parseSync(svg))
  const firstWire = nodes.findIndex(
    (node) => node.attributes.class === "sch-trace-path",
  )
  const rectIds = (nodes: INode[]) =>
    nodes
      .map((n) => n.attributes["data-schematic-rect-id"])
      .filter(Boolean)
      .sort()
  expect(rectIds(nodes.slice(0, firstWire))).toEqual(["package", "standalone"])
  expect(rectIds(nodes.slice(firstWire))).toEqual(["foreground", "ordinary"])
  const dimmed = nodes.filter((n) => n.attributes.opacity === "0.45")
  expect(rectIds(dimmed.flatMap(elements))).toEqual(["ordinary", "package"])
})
