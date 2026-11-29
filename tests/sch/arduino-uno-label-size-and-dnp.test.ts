import { expect, test } from "bun:test"
import {
  MM_PER_SCHEMATIC_UNIT,
  pcb_component,
  type AnyCircuitElement,
  type SchematicNetLabel,
} from "circuit-json"
import { convertCircuitJsonToSchematicSvg } from "lib/index"
import { getSchematicBoundsFromCircuitJson } from "lib/sch/get-schematic-bounds-from-circuit-json"
import { parseSync, type INode } from "svgson"
import uno from "./assets/arduino-uno-usb-detail.json"

// Converted from the Arduino Uno (Type-C) USB sheet excerpt in kicad-to-circuit-json.
// U3 has seven consecutive labels on a 2.54 mm pitch. Only R1 is marked DNP.
const circuit = uno as AnyCircuitElement[]
const options = { width: 900, height: 820 }
const flatten = (node: INode): INode[] => [
  node,
  ...node.children.flatMap(flatten),
]

test("Arduino Uno USB labels and do-not-populate resistor", () => {
  const svg = convertCircuitJsonToSchematicSvg(circuit, options)
  const nodes = flatten(parseSync(svg))
  const labels = nodes.filter(
    (n) => n.attributes.class === "net-label sch-net-label",
  )
  expect(labels).toHaveLength(7)
  // Include the outline stroke when checking the gap between neighboring labels.
  const rows = labels
    .map(({ attributes }) => {
      const points = attributes
        .d!.match(/[-\d.]+,[-\d.]+/g)!
        .map((p) => Number(p.split(",")[1]))
      const halfStroke = parseFloat(attributes["stroke-width"]!) / 2
      return {
        top: Math.min(...points) - halfStroke,
        bottom: Math.max(...points) + halfStroke,
      }
    })
    .sort((a, b) => a.top - b.top)
  for (let i = 1; i < rows.length; i++)
    expect(rows[i]!.top).toBeGreaterThan(rows[i - 1]!.bottom)

  const marked = nodes.filter((n) =>
    n.children.some((child) => child.attributes.class === "sch-do-not-place"),
  )
  const r1 = circuit.find(
    (e) => e.type === "schematic_component" && e.symbol_display_value === "1M",
  )
  if (r1?.type !== "schematic_component") throw new Error("Missing R1")
  expect(
    marked.map((n) => n.attributes["data-schematic-component-id"]),
  ).toEqual([r1.schematic_component_id])
  expect(svg).toMatchSvgSnapshot(import.meta.path)
})

test("uses PCB placement status when a schematic has no explicit flag", () => {
  const r1 = circuit.find(
    (e) => e.type === "schematic_component" && e.do_not_place,
  )
  if (r1?.type !== "schematic_component" || !r1.source_component_id)
    throw new Error("Missing R1")
  const { do_not_place, ...symbol } = r1
  const pcb = pcb_component.parse({
    type: "pcb_component",
    pcb_component_id: "pcb_r1",
    source_component_id: r1.source_component_id,
    center: { x: 0, y: 0 },
    width: 1,
    height: 1,
    layer: "top",
    rotation: 0,
    do_not_place: true,
  })
  const render = (...elements: AnyCircuitElement[]) =>
    convertCircuitJsonToSchematicSvg(elements)
  expect(render(symbol, pcb)).toContain("sch-do-not-place")
  expect(render({ ...symbol, do_not_place: false }, pcb)).not.toContain(
    "sch-do-not-place",
  )
  expect(
    render(symbol, { ...pcb, source_component_id: "other" }),
  ).not.toContain("sch-do-not-place")
})

test("keeps explicit label sizes consistent in each orientation and physical unit", () => {
  for (const anchor_side of ["left", "right", "top", "bottom"] as const) {
    const label: SchematicNetLabel = {
      type: "schematic_net_label",
      schematic_net_label_id: "label",
      source_net_id: "net",
      center: { x: 0, y: 0 },
      anchor_side,
      text: "PB7",
      font_size: 0.09,
    }
    const small = getSchematicBoundsFromCircuitJson([label], 0)
    const large = getSchematicBoundsFromCircuitJson(
      [{ ...label, font_size: 0.18 }],
      0,
    )
    expect(large.maxX - large.minX).toBeCloseTo(2 * (small.maxX - small.minX))
    expect(large.maxY - large.minY).toBeCloseTo(2 * (small.maxY - small.minY))
    const font = (el: SchematicNetLabel) => {
      const text = flatten(
        parseSync(convertCircuitJsonToSchematicSvg([el], options)),
      ).find((n) => n.name === "text")
      return parseFloat(text!.attributes["font-size"]!)
    }
    expect(
      font({
        ...label,
        schematic_length_unit: "mm",
        font_size: 0.09 * MM_PER_SCHEMATIC_UNIT,
      }),
    ).toBeCloseTo(font(label), 8)
  }
})

test("centers the DNP cross on an imported symbol with an offset origin", () => {
  const svg = convertCircuitJsonToSchematicSvg([
    {
      type: "schematic_component",
      schematic_component_id: "offset",
      center: { x: 0, y: 0 },
      size: { width: 0.4, height: 1.2 },
      is_box_with_pins: false,
      do_not_place: true,
    },
    {
      type: "schematic_rect",
      schematic_rect_id: "body",
      schematic_component_id: "offset",
      center: { x: 3, y: 2 },
      width: 0.4,
      height: 1.2,
      rotation: 0,
      color: "black",
      is_filled: false,
      is_dashed: false,
    },
  ])
  const nodes = flatten(parseSync(svg))
  const rect = nodes.find((n) => n.attributes.class === "sch-rect")!.attributes
  const marker = nodes.find(
    (n) => n.attributes.class === "sch-do-not-place",
  )!.attributes
  const [x1, y1, x2, y2] = marker.d!.match(/[-\d.]+/g)!.map(Number)
  expect((x1! + x2!) / 2).toBeCloseTo(Number(rect.x) + Number(rect.width) / 2)
  expect((y1! + y2!) / 2).toBeCloseTo(Number(rect.y) + Number(rect.height) / 2)
})
