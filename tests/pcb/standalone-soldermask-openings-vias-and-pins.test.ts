import { expect, test } from "bun:test"
import { Resvg } from "@resvg/resvg-js"
import type { AnyCircuitElement } from "circuit-json"
import { convertCircuitJsonToPcbSvg } from "lib"

const width = 600
const height = 400

const options = {
  width,
  height,
  showSolderMask: true,
  showPinNumbers: true,
  colorOverrides: {
    copper: {
      top: "#ff0000",
      bottom: "#0000ff",
    },
    substrate: "#c9a26e",
  },
}

const circuit: AnyCircuitElement[] = [
  {
    type: "source_component",
    source_component_id: "src_comp_1",
    name: "U1",
    ftype: "simple_chip",
  },
  {
    type: "source_port",
    source_port_id: "src_port_1",
    source_component_id: "src_comp_1",
    name: "pin1",
    pin_number: 1,
    port_hints: ["1"],
  },
  {
    type: "source_port",
    source_port_id: "src_port_2",
    source_component_id: "src_comp_1",
    name: "pin2",
    pin_number: 2,
    port_hints: ["2"],
  },
  {
    type: "pcb_board",
    pcb_board_id: "board_1",
    center: { x: 0, y: 0 },
    width: 14,
    height: 8,
    thickness: 1.6,
    num_layers: 4,
    material: "fr4",
  },
  {
    type: "pcb_component",
    pcb_component_id: "pcb_comp_1",
    source_component_id: "src_comp_1",
    center: { x: 0, y: 0 },
    width: 10,
    height: 4,
    layer: "bottom",
    rotation: 0,
    obstructs_within_bounds: false,
  },
  {
    type: "pcb_port",
    pcb_port_id: "pcb_port_1",
    source_port_id: "src_port_1",
    pcb_component_id: "pcb_comp_1",
    x: -4,
    y: 0,
    layers: ["bottom"],
  },
  {
    type: "pcb_port",
    pcb_port_id: "pcb_port_2",
    source_port_id: "src_port_2",
    pcb_component_id: "pcb_comp_1",
    x: -1.5,
    y: 0,
    layers: ["top", "bottom"],
  },
  // Bottom SMT pad inside bottom opening (pin number 1)
  {
    type: "pcb_smtpad",
    pcb_smtpad_id: "pad_bottom_1",
    pcb_component_id: "pcb_comp_1",
    pcb_port_id: "pcb_port_1",
    shape: "rect",
    x: -4,
    y: 0,
    width: 1.2,
    height: 1.2,
    layer: "bottom",
  },
  // Through plated hole inside bottom opening (pin number 2)
  {
    type: "pcb_plated_hole",
    pcb_plated_hole_id: "hole_through_1",
    pcb_component_id: "pcb_comp_1",
    pcb_port_id: "pcb_port_2",
    shape: "circle",
    x: -1.5,
    y: 0,
    outer_diameter: 1.4,
    hole_diameter: 0.6,
    layers: ["top", "bottom"],
  },
  // Tented through via inside bottom opening
  {
    type: "pcb_via",
    pcb_via_id: "via_through_1",
    x: 0.8,
    y: 0,
    outer_diameter: 1.2,
    hole_diameter: 0.4,
    layers: ["top", "bottom"],
    tented_on_top: true,
    tented_on_bottom: true,
  },
  // Blind standalone via on top <-> inner1 (must NOT appear in bottom opening)
  {
    type: "pcb_via",
    pcb_via_id: "via_blind_top_inner1",
    x: 2.6,
    y: 0,
    outer_diameter: 1.2,
    hole_diameter: 0.4,
    layers: ["top", "inner1"],
  },
  // Blind synthetic route via on top <-> inner1 (must NOT appear in bottom opening)
  {
    type: "pcb_trace",
    pcb_trace_id: "trace_blind_route_via",
    route: [
      { route_type: "wire", x: 3.6, y: 0, width: 0.2, layer: "top" },
      {
        route_type: "via",
        x: 4.2,
        y: 0,
        from_layer: "top",
        to_layer: "inner1",
      },
      { route_type: "wire", x: 4.8, y: 0, width: 0.2, layer: "inner1" },
    ],
  },
  // Single-face / blind plated hole on top <-> inner1 (must NOT appear in bottom opening)
  {
    type: "pcb_plated_hole",
    pcb_plated_hole_id: "hole_blind_top_inner1",
    shape: "circle",
    x: 5.6,
    y: 0,
    outer_diameter: 1.2,
    hole_diameter: 0.4,
    layers: ["top", "inner1"],
  },
  // Blind standalone via on bottom <-> inner2 (must NOT appear in top opening)
  {
    type: "pcb_via",
    pcb_via_id: "via_blind_bottom_inner2",
    x: 2.6,
    y: 2,
    outer_diameter: 1.2,
    hole_diameter: 0.4,
    layers: ["bottom", "inner2"],
  },
  // Standalone bottom opening covering all elements along y = 0
  {
    type: "pcb_soldermask_opening",
    pcb_soldermask_opening_id: "bottom_opening",
    shape: "rect",
    layer: "bottom",
    x: 0.8,
    y: 0,
    width: 11.6,
    height: 2.4,
  },
  // Standalone top opening covering y = 2
  {
    type: "pcb_soldermask_opening",
    pcb_soldermask_opening_id: "top_opening",
    shape: "rect",
    layer: "top",
    x: 2.6,
    y: 2,
    width: 3,
    height: 2,
  },
]

function extractOpeningClipGroup(svg: string, layer: "top" | "bottom"): string {
  const openTag = `<g clip-path="url(#pcb-soldermask-openings-${layer})">`
  const start = svg.indexOf(openTag)
  expect(start).toBeGreaterThan(-1)
  let depth = 0
  const tagRe = /<\/?g\b[^>]*>/g
  tagRe.lastIndex = start
  let m: RegExpExecArray | null
  while ((m = tagRe.exec(svg)) !== null) {
    if (m[0].startsWith("</g")) {
      depth -= 1
      if (depth === 0) {
        return svg.slice(start, m.index + m[0].length)
      }
    } else if (!m[0].endsWith("/>")) {
      depth += 1
    }
  }
  throw new Error(`Unclosed clip group for ${layer}`)
}

function getPixelRgbAtBoardCoord(svg: string, xMm: number, yMm: number) {
  const rendered = new Resvg(svg).render()
  const rectMatch = svg.match(
    /<rect[^>]*data-pcb-soldermask-opening-id="bottom_opening"[^>]*>/,
  )
  expect(rectMatch).not.toBeNull()
  const rectTag = rectMatch![0]
  const attr = (name: string) => {
    const m = rectTag.match(new RegExp(`${name}="([^"]+)"`))
    expect(m).not.toBeNull()
    return Number(m![1])
  }
  const rectX = attr("x")
  const rectY = attr("y")
  const rectW = attr("width")
  const rectH = attr("height")
  const scale = rectW / 11.6
  const cx = rectX + rectW / 2
  const cy = rectY + rectH / 2
  const px = Math.round(cx + (xMm - 0.8) * scale)
  const py = Math.round(cy - yMm * scale)
  const offset = (py * rendered.width + px) * 4
  return [...rendered.pixels.slice(offset, offset + 3)]
}

test("bottom standalone soldermask opening renders bottom copper for vias/holes, excludes blind vias, and avoids duplicate pin numbers", () => {
  const svg = convertCircuitJsonToPcbSvg(circuit, {
    ...options,
    layer: "bottom",
  })

  const openingGroup = extractOpeningClipGroup(svg, "bottom")

  // 1. No top-copper (#ff0000) fills inside the bottom soldermask opening group
  expect(openingGroup).not.toContain('fill="#ff0000"')
  // Through via and through plated hole inside bottom opening render in bottom copper (#0000ff)
  expect(openingGroup).toContain('fill="#0000ff"')
  expect(openingGroup).not.toContain('data-pcb-layer="top"')

  // Exactly 1 through plated hole and 1 through via (the blind top<->inner1 elements are excluded)
  const holeMatches =
    openingGroup.match(
      /data-type="pcb_plated_hole"[^>]*data-pcb-layer="bottom"/g,
    ) ?? []
  expect(holeMatches.length).toBe(1)
  // Only bottom-connected elements (via_through_1 + via_blind_bottom_inner2; both top<->inner1 vias excluded)
  const viaMatches =
    openingGroup.match(/data-type="pcb_via"[^>]*data-pcb-layer="bottom"/g) ?? []
  expect(viaMatches.length).toBe(2)
  expect(openingGroup).not.toContain('cx="397.5" cy="200"')
  expect(openingGroup).not.toContain('cx="457.5" cy="200"')

  // Pixel checks on rendered bottom SVG:
  // Tented through via ring at (0.8 + 0.4, 0) = (1.2, 0) renders in bottom blue (#0000ff)
  expect(getPixelRgbAtBoardCoord(svg, 1.2, 0)).toEqual([0, 0, 255])

  // 2. Blind top<->inner1 via (x=2.6) and blind route via (x=4.2) must NOT bleed into bottom opening
  expect(getPixelRgbAtBoardCoord(svg, 2.6, 0)).toEqual([201, 162, 110])
  expect(getPixelRgbAtBoardCoord(svg, 3.0, 0)).toEqual([201, 162, 110])
  expect(getPixelRgbAtBoardCoord(svg, 4.2, 0)).toEqual([201, 162, 110])

  // 3. Pin numbers must NOT be duplicated inside the soldermask opening clip group
  expect(openingGroup).not.toContain('data-type="pcb_pad_pin_number"')
  const allPinNumbers = svg.match(/data-type="pcb_pad_pin_number"/g) ?? []
  expect(allPinNumbers.length).toBe(2)
})

test("top standalone soldermask opening excludes bottom<->inner2 blind vias and avoids duplicate pin numbers", () => {
  const svg = convertCircuitJsonToPcbSvg(circuit, {
    ...options,
    layer: "top",
  })

  const openingGroup = extractOpeningClipGroup(svg, "top")
  // bottom<->inner2 blind via at y=2 (cy != 200) must not appear in top opening clip group
  expect(openingGroup).not.toContain('cy="125"')
  expect(openingGroup).not.toContain('fill="#0000ff"')
  expect(openingGroup).not.toContain('data-type="pcb_pad_pin_number"')
  // Only the 3 top-connected vias (through via, top<->inner1 blind via, top<->inner1 route via) are included
  const viaMatches =
    openingGroup.match(/data-type="pcb_via"[^>]*data-pcb-layer="top"/g) ?? []
  expect(viaMatches.length).toBe(3)
})
