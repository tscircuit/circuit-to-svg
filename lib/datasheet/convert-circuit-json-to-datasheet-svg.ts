import { getElementId } from "@tscircuit/circuit-json-util"
import { childrenOfType, detailParents, isDetail } from "./records"
import type {
  AnyCircuitElement,
  DatasheetBlock,
  DatasheetDocument,
} from "circuit-json"
import { escape } from "./draw"
import { drawFigure } from "./figures"
import { Pages, margin, top, type Flow } from "./pages"
import { drawTable } from "./table"
import { anchor, plain } from "./text"

export interface DatasheetSvgOptions {
  datasheetDocumentId?: string
  /** Return the URL for a zero-based page to enable cross-page links between SVG files. */
  pageHref?: (index: number) => string
}
function indexBlocks(rows: DatasheetBlock[]) {
  const byId = new Map<string, DatasheetBlock>()
  const children = new Map<string | undefined, DatasheetBlock[]>()
  for (const b of rows) {
    const id = getElementId(b)
    if (byId.has(id)) throw new Error(`Duplicate datasheet block: ${id}`)
    byId.set(id, b)
    const siblings = children.get(b.parent_datasheet_block_id) ?? []
    siblings.push(b)
    children.set(b.parent_datasheet_block_id, siblings)
  }
  for (const [parent, items] of children) {
    if (parent !== undefined && !byId.has(parent))
      throw new Error(`Missing datasheet parent: ${parent}`)
    for (const row of items)
      if (
        isDetail(row) &&
        byId.get(row.parent_datasheet_block_id)?.type !==
          detailParents[row.type]
      )
        throw new Error(`Invalid parent for ${row.type}`)
    items.sort((a, b) => a.order - b.order)
    if (items.some((b, i) => i > 0 && items[i - 1]!.order === b.order))
      throw new Error("Datasheet siblings must have distinct orders")
  }
  return children
}
export function convertCircuitJsonToDatasheetSvgs(
  circuitJson: AnyCircuitElement[],
  options: DatasheetSvgOptions = {},
): string[] {
  const docs = circuitJson.filter(
    (r): r is DatasheetDocument =>
      r.type === "datasheet_document" &&
      (options.datasheetDocumentId === undefined ||
        r.datasheet_document_id === options.datasheetDocumentId),
  )
  if (docs.length !== 1)
    throw new Error(
      docs.length
        ? "Select one document with datasheetDocumentId"
        : "Datasheet document was not found",
    )
  const doc = docs[0]!
  const rows = circuitJson.filter(
    (r): r is DatasheetBlock =>
      "order" in r &&
      "datasheet_document_id" in r &&
      r.type.startsWith("datasheet_block_") &&
      r.datasheet_document_id === doc.datasheet_document_id,
  )
  const children = indexBlocks(rows)
  const targets = new Set<string>()
  const pages = new Pages(doc, (id) => {
    targets.add(id)
    return "#" + anchor(id)
  })
  const root = pages.add()
  const roots = children.get(undefined) ?? []
  if (roots[0]?.type !== "datasheet_block_page") pages.title(root)
  function render(c: DatasheetBlock, flow: Flow) {
    const id = getElementId(c)
    const kids = children.get(id) ?? []
    const inner = () => {
      for (const child of kids) render(child, flow)
    }
    if (c.type === "datasheet_block_page") {
      if (c.parent_datasheet_block_id)
        throw new Error("Datasheet pages must be top-level")
      if (c === roots[0]) pages.pages.pop()
      const page = pages.add(c.paper_size, c.running_title)
      Object.assign(flow, page)
      pages.mark(flow, id)
      if (flow.page === 0) pages.title(flow)
      inner()
      return
    }
    if (
      (c.type === "datasheet_block_section" ||
        c.type === "datasheet_block_contents") &&
      c.start === "page" &&
      flow.y > top
    )
      pages.next(flow)
    const beforePage = flow.page,
      beforeY = flow.y
    const previousCount = pages.pages[beforePage]!.drawings.length
    switch (c.type) {
      case "datasheet_block_region": {
        const p = pages.pages[flow.page]!
        const x = c.min_x ?? margin
        const y = c.min_y
        const width = c.width ?? p.width - x - margin
        const height = c.height ?? p.height - y
        if (
          width <= 0 ||
          height <= 0 ||
          x + width > p.width + 0.01 ||
          y + height > p.height + 0.01
        )
          throw new Error("Datasheet region exceeds its page")
        const pad = c.framed ? 6 : 0
        if (pad)
          pages.put(
            flow,
            `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="none" stroke="#67727a" stroke-width=".6"/>`,
          )
        const placed = {
          page: flow.page,
          x: x + pad,
          y: y + pad,
          width: width - 2 * pad,
          bottom: y + height - pad,
        }
        for (const child of kids) render(child, placed)
        flow.y = Math.max(flow.y, c.height ? y + height : placed.y)
        break
      }
      case "datasheet_block_columns": {
        if (kids.length !== 2)
          throw new Error("Datasheet columns require two children")
        const width = (flow.width - 18) / 2
        const ends = kids
          .map((child, i) => {
            const col = { ...flow, width, x: flow.x + i * (width + 18) }
            render(child, col)
            return col
          })
          .sort((a, b) => b.page - a.page || b.y - a.y)
        flow.page = ends[0]!.page
        flow.y = ends[0]!.y
        break
      }
      case "datasheet_block_group":
        inner()
        break
      case "datasheet_block_section":
        pages.reserve(flow, 34)
        pages.lines(
          flow,
          plain([c.number, c.title].filter(Boolean).join("  "), "strong"),
          c.layout === "outline" ? 16 : Math.max(11, 16 - (c.level - 1) * 1.5),
        )
        if (c.subtitle) pages.lines(flow, plain(c.subtitle), 10)
        inner()
        break
      case "datasheet_block_header":
        pages.lines(flow, plain(c.title, "strong"), 12)
        inner()
        break
      case "datasheet_block_paragraph":
        pages.lines(
          flow,
          childrenOfType(kids, "datasheet_block_text_run"),
          c.tone === "note" ? 9 : 10,
        )
        break
      case "datasheet_block_code":
        pages.lines(flow, plain(c.text, "code"), 9)
        break
      case "datasheet_block_list":
        let itemNumber = 0
        const items = childrenOfType(kids, "datasheet_block_list_item")
        if (!items.length || items[0]?.level !== 0)
          throw new Error("A datasheet list needs a top-level item")
        for (const item of items) {
          if (item.level === 0) itemNumber++
          const bullet =
            item.level === 1 ? "    ◦" : c.ordered ? `${itemNumber}.` : "•"
          pages.lines(flow, plain(bullet + "  " + item.text), 10, 3)
        }
        break
      case "datasheet_block_links":
        for (const { text, href } of childrenOfType(
          kids,
          "datasheet_block_link",
        ))
          pages.lines(flow, [{ format: "link", text, href }])
        break
      case "datasheet_block_contents":
        pages.lines(flow, plain("Table of contents", "strong"), 14)
        for (const e of childrenOfType(
          kids,
          "datasheet_block_contents_entry",
        )) {
          const indent = (e.level - 1) * 12
          const entry = {
            ...flow,
            x: flow.x + indent,
            width: flow.width - indent,
          }
          pages.lines(
            entry,
            [
              {
                format: "ref",
                target_datasheet_block_id: e.target_datasheet_block_id,
                text: [e.number, e.title].filter(Boolean).join("  "),
              },
            ],
            10,
            3,
          )
          flow.y = entry.y
          flow.page = entry.page
        }
        break
      case "datasheet_block_table": {
        const rows = childrenOfType(kids, "datasheet_block_table_row")
        const groups = childrenOfType(
          kids,
          "datasheet_block_table_column_group",
        )
        if (
          !rows.length ||
          rows.some((row) => row.cells.length !== c.columns.length)
        )
          throw new Error("Supply table rows with one cell per column")
        if (
          groups.length &&
          groups.reduce((sum, g) => sum + g.span, 0) !== c.columns.length
        )
          throw new Error("Table header spans must cover the columns")
        drawTable(
          pages,
          flow,
          {
            ...c,
            rows: rows.map((row) => row.cells),
            groups: groups.length ? groups : undefined,
            row_groups: rows.flatMap((row, start) =>
              row.group_title ? [{ start, title: row.group_title }] : [],
            ),
          },
          c.number,
        )
        break
      }
      case "datasheet_block_equation":
      case "datasheet_block_image":
      case "datasheet_block_plot":
      case "datasheet_block_schematic":
      case "datasheet_block_pinout":
        drawFigure(pages, flow, c, kids, id)
        break
      default:
        throw new Error(`Unexpected child block: ${c.type}`)
    }
    const drewHere = pages.pages[beforePage]!.drawings.length > previousCount
    // A block can move to the next page and then span several more pages.
    // flow.page is where it ended, but a reference should open its first page.
    const actualPage = drewHere
      ? beforePage
      : Math.min(beforePage + 1, flow.page)
    const actualY =
      c.type === "datasheet_block_region" ? c.min_y : drewHere ? beforeY : top
    pages.targets.set(id, actualPage)
    pages.pages[actualPage]!.drawings.splice(
      drewHere ? previousCount : 0,
      0,
      `<g id="${anchor(id)}" transform="translate(${flow.x} ${actualY})"/>`,
    )
  }
  for (const b of roots) render(b, root)
  if (pages.targets.size !== rows.filter((row) => !isDetail(row)).length)
    throw new Error(
      "Datasheet contains a parent cycle or children on a leaf block",
    )
  for (const id of targets)
    if (!pages.targets.has(id))
      throw new Error(`Missing datasheet reference: ${id}`)
  const pagesByAnchor = new Map(
    Array.from(pages.targets, ([id, page]) => [anchor(id), page]),
  )
  return pages.finish().map((svg, index) =>
    options.pageHref
      ? svg.replace(/href="#(ds-[\da-f-]+)"/g, (match, id: string) => {
          const page = pagesByAnchor.get(id)
          if (page === undefined || page === index) return match
          return `href="${escape(options.pageHref!(page))}#${id}"`
        })
      : svg,
  )
}
export function convertCircuitJsonToDatasheetSvg(
  circuitJson: AnyCircuitElement[],
  options: DatasheetSvgOptions & { pageIndex?: number } = {},
): string {
  const pages = convertCircuitJsonToDatasheetSvgs(circuitJson, options)
  const page = pages[options.pageIndex ?? 0]
  if (!page) throw new RangeError("Datasheet page index is out of range")
  return page
}
