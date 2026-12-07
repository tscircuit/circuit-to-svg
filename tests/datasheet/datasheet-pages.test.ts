import { expect, test } from "bun:test"
import {
  any_circuit_element,
  type DatasheetDocument,
  type DatasheetBlockTable,
  type DatasheetBlockTableRow,
} from "circuit-json"
import timer from "./timer.circuit.json"
import {
  convertCircuitJsonToDatasheetSvg,
  convertCircuitJsonToDatasheetSvgs,
} from "lib"

const rows = any_circuit_element.array().parse(timer)
const doc = rows.find(
  (row): row is DatasheetDocument => row.type === "datasheet_document",
)!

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
const table: DatasheetBlockTable = {
  type: "datasheet_block_table",
  datasheet_document_id: doc.datasheet_document_id,
  datasheet_block_table_id: "table",
  order: 0,
  columns: ["Index", "Test point"],
}
function tableRow(i: number): DatasheetBlockTableRow {
  return {
    type: "datasheet_block_table_row",
    datasheet_block_table_row_id: "row_" + i,
    datasheet_document_id: doc.datasheet_document_id,
    parent_datasheet_block_id: "table",
    order: i,
    cells: [i, "Test point " + i],
  }
}
test("flow repeats column headings on long tables", () => {
  const pages = convertCircuitJsonToDatasheetSvgs([
    doc,
    table,
    ...Array.from({ length: 140 }, (_, i) => tableRow(i)),
  ])
  expect(pages.length).toBeGreaterThan(2)
  expect(pages.every((p) => p.includes("Index"))).toBe(true)
  expect(pages.at(-1)).toContain("139")
})
test("reports dangling, wrongly parented, unordered, and malformed table rows", () => {
  const row = tableRow(0)
  expect(() => convertCircuitJsonToDatasheetSvg([doc, row])).toThrow(
    "Missing datasheet parent",
  )
  expect(() =>
    convertCircuitJsonToDatasheetSvg([
      doc,
      table,
      row,
      { ...tableRow(1), order: 0 },
    ]),
  ).toThrow("distinct orders")
  expect(() =>
    convertCircuitJsonToDatasheetSvg([doc, table, { ...row, cells: [1] }]),
  ).toThrow("one cell per column")
  expect(() =>
    convertCircuitJsonToDatasheetSvg([
      doc,
      {
        type: "datasheet_block_group",
        datasheet_block_group_id: "table",
        datasheet_document_id: doc.datasheet_document_id,
        order: 0,
      },
      row,
    ]),
  ).toThrow("Invalid parent")
  expect(() =>
    convertCircuitJsonToDatasheetSvg([
      doc,
      { ...table, parent_datasheet_block_id: "table" },
      { ...row, order: 1 },
    ]),
  ).toThrow("cycle")
})
