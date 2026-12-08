import { expect, test } from "bun:test"
import type { AnyCircuitElement } from "circuit-json"
import { convertCircuitJsonToPcbSvg } from "lib"
import { DEFAULT_PCB_COLOR_MAP } from "lib/pcb/colors"
import { type INode, parseSync } from "svgson"

const circuitJson: AnyCircuitElement[] = [
  {
    type: "pcb_board",
    pcb_board_id: "board_4l",
    center: { x: 0, y: 0 },
    width: 28,
    height: 18,
    thickness: 1.6,
    num_layers: 4,
    material: "fr4",
  },
  {
    type: "pcb_copper_pour",
    pcb_copper_pour_id: "pour_inner1",
    layer: "inner1",
    shape: "rect",
    center: { x: -5.5, y: 6 },
    width: 10,
    height: 2.5,
    covered_with_solder_mask: true,
  },
  {
    type: "pcb_copper_pour",
    pcb_copper_pour_id: "pour_inner2_uncovered",
    layer: "inner2",
    shape: "rect",
    center: { x: 5.5, y: 6 },
    width: 10,
    height: 2.5,
    covered_with_solder_mask: false,
  },
  {
    type: "pcb_copper_pour",
    pcb_copper_pour_id: "pour_top",
    layer: "top",
    shape: "rect",
    center: { x: 0, y: -6 },
    width: 21,
    height: 2.5,
    covered_with_solder_mask: true,
  },
  {
    type: "pcb_trace",
    pcb_trace_id: "trace_inner1_const",
    route: [
      { route_type: "wire", x: -10.5, y: 2.6, width: 0.45, layer: "inner1" },
      { route_type: "wire", x: 10.5, y: 2.6, width: 0.45, layer: "inner1" },
    ],
  },
  {
    type: "pcb_trace",
    pcb_trace_id: "trace_inner1_taper",
    route: [
      {
        route_type: "wire",
        x: -10.5,
        y: 0.6,
        width: 0.9,
        start_width: 0.9,
        end_width: 0.35,
        width_interpolation_mode: "linear",
        layer: "inner1",
      },
      { route_type: "wire", x: 10.5, y: 0.6, width: 0.35, layer: "inner1" },
    ],
  },
  {
    type: "pcb_trace",
    pcb_trace_id: "trace_inner2_interpolated",
    route_thickness_mode: "interpolated",
    route: [
      { route_type: "wire", x: -10.5, y: -1.4, width: 0.9, layer: "inner2" },
      { route_type: "wire", x: 10.5, y: -1.4, width: 0.35, layer: "inner2" },
    ],
  },
  {
    type: "pcb_trace",
    pcb_trace_id: "trace_top",
    route: [
      { route_type: "wire", x: -10.5, y: -3.4, width: 0.45, layer: "top" },
      { route_type: "wire", x: 10.5, y: -3.4, width: 0.45, layer: "top" },
    ],
  },
  {
    type: "pcb_note_text",
    pcb_note_text_id: "label_inner1_pour",
    layer: "top",
    font: "tscircuit2024",
    font_size: 0.55,
    anchor_position: { x: -5.5, y: 7.9 },
    anchor_alignment: "center",
    text: "INNER1 POUR",
  },
  {
    type: "pcb_note_text",
    pcb_note_text_id: "label_inner2_pour",
    layer: "top",
    font: "tscircuit2024",
    font_size: 0.55,
    anchor_position: { x: 5.5, y: 7.9 },
    anchor_alignment: "center",
    text: "INNER2 POUR",
  },
  {
    type: "pcb_note_text",
    pcb_note_text_id: "label_inner1_const",
    layer: "top",
    font: "tscircuit2024",
    font_size: 0.5,
    anchor_position: { x: 0, y: 3.4 },
    anchor_alignment: "center",
    text: "INNER1 CONSTANT TRACE",
  },
  {
    type: "pcb_note_text",
    pcb_note_text_id: "label_inner1_taper",
    layer: "top",
    font: "tscircuit2024",
    font_size: 0.5,
    anchor_position: { x: 0, y: 1.5 },
    anchor_alignment: "center",
    text: "INNER1 TAPERED TRACE",
  },
  {
    type: "pcb_note_text",
    pcb_note_text_id: "label_inner2_interp",
    layer: "top",
    font: "tscircuit2024",
    font_size: 0.5,
    anchor_position: { x: 0, y: -0.5 },
    anchor_alignment: "center",
    text: "INNER2 INTERPOLATED TRACE",
  },
  {
    type: "pcb_note_text",
    pcb_note_text_id: "label_top_trace",
    layer: "top",
    font: "tscircuit2024",
    font_size: 0.5,
    anchor_position: { x: 0, y: -2.6 },
    anchor_alignment: "center",
    text: "TOP TRACE (MASKED)",
  },
  {
    type: "pcb_note_text",
    pcb_note_text_id: "label_top_pour",
    layer: "top",
    font: "tscircuit2024",
    font_size: 0.55,
    anchor_position: { x: 0, y: -7.9 },
    anchor_alignment: "center",
    text: "TOP POUR (MASKED)",
  },
]

function collectElements(node: INode, acc: INode[] = []): INode[] {
  acc.push(node)
  for (const child of node.children) {
    collectElements(child, acc)
  }
  return acc
}

test("inner-layer traces and pours keep copper styling when showSolderMask is enabled", () => {
  const svg = convertCircuitJsonToPcbSvg(circuitJson, {
    showSolderMask: true,
    width: 800,
    height: 600,
  })
  const elements = collectElements(parseSync(svg))

  const inner1ConstantTrace = elements.find(
    (el) =>
      el.name === "path" &&
      el.attributes["data-pcb-layer"] === "inner1" &&
      el.attributes.fill === "none",
  )
  const inner1TaperTrace = elements.find(
    (el) =>
      el.name === "path" &&
      el.attributes["data-pcb-layer"] === "inner1" &&
      el.attributes["data-wire-taper"] === "true",
  )
  const inner2InterpolatedTrace = elements.find(
    (el) =>
      el.name === "path" &&
      el.attributes["data-pcb-layer"] === "inner2" &&
      el.attributes["shape-rendering"] === "geometricPrecision",
  )
  const topTrace = elements.find(
    (el) =>
      el.name === "path" &&
      el.attributes["data-pcb-layer"] === "top" &&
      el.attributes["data-type"] === "pcb_trace_soldermask",
  )
  const inner1PourMaskOverlay = elements.find(
    (el) =>
      el.attributes.class === "pcb-soldermask-covered-pour" &&
      el.attributes["data-pcb-layer"] === "inner1",
  )
  const inner2PourMaskCutout = elements.find(
    (el) =>
      el.attributes["data-type"] === "pcb_soldermask_opening" &&
      el.attributes["data-pcb-layer"] === "inner2",
  )
  const topPourMaskOverlay = elements.find(
    (el) =>
      el.attributes.class === "pcb-soldermask-covered-pour" &&
      el.attributes["data-pcb-layer"] === "top",
  )

  expect(svg).not.toContain('stroke="undefined"')
  expect(svg).not.toContain('fill="undefined"')

  expect(inner1ConstantTrace?.attributes.stroke).toBe(
    DEFAULT_PCB_COLOR_MAP.copper.inner1,
  )
  expect(inner1ConstantTrace?.attributes.class).toBe("pcb-trace")
  expect(inner1ConstantTrace?.attributes["data-type"]).toBe("pcb_trace")

  expect(inner1TaperTrace?.attributes.fill).toBe(
    DEFAULT_PCB_COLOR_MAP.copper.inner1,
  )
  expect(inner1TaperTrace?.attributes.class).toBe("pcb-trace")
  expect(inner1TaperTrace?.attributes["data-type"]).toBe("pcb_trace")

  expect(inner2InterpolatedTrace?.attributes.fill).toBe(
    DEFAULT_PCB_COLOR_MAP.copper.inner2,
  )
  expect(inner2InterpolatedTrace?.attributes.class).toBe("pcb-trace")
  expect(inner2InterpolatedTrace?.attributes["data-type"]).toBe("pcb_trace")

  expect(topTrace?.attributes.stroke).toBe(
    DEFAULT_PCB_COLOR_MAP.soldermaskWithCopperUnderneath.top,
  )
  expect(inner1PourMaskOverlay).toBeUndefined()
  expect(inner2PourMaskCutout).toBeUndefined()
  expect(topPourMaskOverlay).toBeDefined()

  expect(svg).toMatchSvgSnapshot(import.meta.path)
})

test("filtering to an inner copper layer with showSolderMask omits outer board soldermask", () => {
  const svg = convertCircuitJsonToPcbSvg(circuitJson, {
    layer: "inner1",
    showSolderMask: true,
    width: 800,
    height: 600,
  })
  const elements = collectElements(parseSync(svg))

  const boardSoldermask = elements.find(
    (el) => el.attributes.class === "pcb-board-soldermask",
  )
  const inner1ConstantTrace = elements.find(
    (el) =>
      el.name === "path" &&
      el.attributes["data-pcb-layer"] === "inner1" &&
      el.attributes.fill === "none",
  )
  const inner1Pour = elements.find(
    (el) =>
      el.attributes["data-type"] === "pcb_copper_pour" &&
      el.attributes["data-pcb-layer"] === "inner1",
  )

  expect(svg).not.toContain('stroke="undefined"')
  expect(svg).not.toContain('fill="undefined"')
  expect(boardSoldermask).toBeUndefined()
  expect(inner1ConstantTrace?.attributes.stroke).toBe(
    DEFAULT_PCB_COLOR_MAP.copper.inner1,
  )
  expect(inner1Pour?.attributes.fill).toBe(DEFAULT_PCB_COLOR_MAP.copper.inner1)
  expect(svg).toMatchSvgSnapshot(
    import.meta.path,
    "inner-layer-soldermask-inner1",
  )
})
