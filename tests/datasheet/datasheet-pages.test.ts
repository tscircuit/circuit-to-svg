import { expect, test } from "bun:test"
import type {
  AnyCircuitElement,
  DatasheetBlock,
  DatasheetContent,
  DatasheetDocument,
} from "circuit-json"
import {
  convertCircuitJsonToDatasheetSvg,
  convertCircuitJsonToDatasheetSvgs,
} from "lib"

const doc: DatasheetDocument = {
  type: "datasheet_document",
  datasheet_document_id: "ds_timer",
  part: "NE555",
  title: "Precision timer",
  revision: "A",
  date: "2026-12-06",
  paper_size: "letter",
  section_numbering: "decimal",
}
function block(
  id: string,
  order: number,
  content: DatasheetContent,
  parent?: string,
  number?: string,
): DatasheetBlock {
  return {
    type: "datasheet_block",
    datasheet_document_id: "ds_timer",
    datasheet_block_id: id,
    order,
    parent_datasheet_block_id: parent,
    number,
    content,
  }
}
const rows: AnyCircuitElement[] = [
  doc,
  block(
    "description",
    0,
    { kind: "section", title: "Description", level: 1, start: "flow" },
    undefined,
    "1",
  ),
  block(
    "overview",
    0,
    {
      kind: "paragraph",
      tone: "body",
      runs: [
        { kind: "plain", text: "Use the " },
        { kind: "strong", text: "RESET" },
        { kind: "plain", text: " input to hold the output low. See " },
        { kind: "ref", text: "Figure 1", target_datasheet_block_id: "pins" },
        { kind: "plain", text: " for the pin assignment." },
      ],
    },
    "description",
  ),
  block(
    "characteristics",
    1,
    {
      kind: "table",
      caption: "Operating conditions",
      test_conditions: "Example values at room temperature",
      columns: ["Symbol", "Condition", "Min", "Max"],
      widths: [1.2, 3, 1, 1],
      groups: [
        { title: "Parameter", span: 2 },
        { title: "Limits", span: 2 },
      ],
      rows: [
        ["VCC", "NE555 supply voltage (V)", 4.5, 16],
        ["VCC", "Recommended operating temperature (°C)", 0, 70],
      ],
      merge_columns: ["Symbol"],
    },
    "description",
    "1",
  ),
  block(
    "supply",
    2,
    {
      kind: "equation",
      alt: "Pulse duration is about 1.1 RC",
      latex: "t_w \\approx 1.1 R C",
    },
    "description",
    "1",
  ),
  block(
    "pins",
    3,
    {
      kind: "pinout",
      caption: "NE555, 8-pin package",
      view: "top",
      outline: "dip",
      package_labels: ["PDIP"],
      show_table: true,
      pins: [
        [1, "GND", "Power", "Ground"],
        [2, "TRIG", "Input", "Trigger"],
        [3, "OUT", "Output", "Output"],
        [4, "RESET", "Input", "Active-low reset"],
        [5, "CONT", "Input", "Control voltage"],
        [6, "THRES", "Input", "Threshold"],
        [7, "DISCH", "Output", "Discharge"],
        [8, "VCC", "Power", "Positive supply"],
      ],
    },
    "description",
    "1",
  ),
  block("plots", 1, {
    kind: "page",
    paper_size: "a4_landscape",
    running_title: "Timing example",
  }),
  block("two-figures", 0, { kind: "columns" }, "plots"),
  block(
    "curve",
    0,
    {
      kind: "plot",
      caption: "Capacitor charging toward the supply",
      x_axis: { label: "Time (RC)", domain: [0, 4], ticks: [0, 1, 2, 3, 4] },
      y_axis: {
        label: "Voltage (V)",
        domain: [0, 5],
        ticks: [0, 1, 2, 3, 4, 5],
      },
      series: [
        {
          name: "5 V supply",
          points: [
            [0, 0],
            [0.5, 1.97],
            [1, 3.16],
            [1.5, 3.88],
            [2, 4.32],
            [3, 4.75],
            [4, 4.91],
          ],
        },
      ],
      legend: "top_left",
    },
    "two-figures",
    "2",
  ),
  block(
    "reset-network",
    1,
    {
      kind: "schematic",
      size: "regular",
      caption: "Reset input pull-up",
      alt: "One resistor between the supply and RESET",
      aspect_ratio: 1.8,
      viewport: { min_x: -2.5, max_x: 2.5, min_y: -1.4, max_y: 1.4 },
      circuit_json: [
        {
          type: "schematic_component",
          schematic_component_id: "r1",
          center: { x: 0, y: 0 },
          size: { width: 1, height: 0.5 },
          symbol_name: "boxresistor_right",
          is_box_with_pins: false,
          symbol_display_value: "10 kΩ",
        },
        {
          type: "schematic_line",
          schematic_line_id: "left",
          x1: -1.55,
          y1: 0,
          x2: -0.5,
          y2: 0,
          color: "#242424",
          is_dashed: false,
          stroke_width: 0.035,
        },
        {
          type: "schematic_line",
          schematic_line_id: "right",
          x1: 0.5,
          y1: 0,
          x2: 1.55,
          y2: 0,
          color: "#242424",
          is_dashed: false,
          stroke_width: 0.035,
        },
        {
          type: "schematic_text",
          schematic_text_id: "vcc",
          text: "VCC",
          position: { x: -1.55, y: 0.22 },
          anchor: "center",
          rotation: 0,
          font_size: 0.2,
          color: "#222",
        },
        {
          type: "schematic_text",
          schematic_text_id: "reset",
          text: "RESET",
          position: { x: 1.55, y: 0.22 },
          anchor: "center",
          rotation: 0,
          font_size: 0.2,
          color: "#222",
        },
      ],
    },
    "two-figures",
    "3",
  ),
]
test("prints ordered Letter and landscape A4 pages from Circuit JSON", () => {
  const pages = convertCircuitJsonToDatasheetSvgs([...rows].reverse())
  expect(pages).toHaveLength(2)
  expect(pages[0]!).toMatchSvgSnapshot(import.meta.path, "letter")
  expect(pages[1]!).toMatchSvgSnapshot(import.meta.path, "landscape")
  expect(convertCircuitJsonToDatasheetSvg(rows, { pageIndex: 1 })).toBe(
    pages[1]!,
  )
})
test("selects a document and resolves its own references", () => {
  const other = { ...doc, datasheet_document_id: "ds_other" }
  expect(() => convertCircuitJsonToDatasheetSvg([...rows, other])).toThrow(
    "Select one document",
  )
  expect(
    convertCircuitJsonToDatasheetSvgs([...rows, other], {
      datasheetDocumentId: "ds_other",
    }),
  ).toHaveLength(1)
  expect(() =>
    convertCircuitJsonToDatasheetSvg(rows, { pageIndex: 3 }),
  ).toThrow("out of range")
})
test("flow repeats column headings on long tables", () => {
  const long = block("table", 0, {
    kind: "table",
    columns: ["Index", "Test point"],
    rows: Array.from({ length: 140 }, (_, i) => [i, "Test point " + i]),
  })
  const pages = convertCircuitJsonToDatasheetSvgs([doc, long])
  expect(pages.length).toBeGreaterThan(2)
  expect(pages.every((p) => p.includes("Index"))).toBe(true)
  expect(pages.at(-1)).toContain("139")
})
