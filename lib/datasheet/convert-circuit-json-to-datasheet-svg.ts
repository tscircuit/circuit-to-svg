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
    if (byId.has(b.datasheet_block_id))
      throw new Error(`Duplicate datasheet block: ${b.datasheet_block_id}`)
    byId.set(b.datasheet_block_id, b)
    const siblings = children.get(b.parent_datasheet_block_id) ?? []
    siblings.push(b)
    children.set(b.parent_datasheet_block_id, siblings)
  }
  for (const [parent, items] of children) {
    if (parent !== undefined && !byId.has(parent))
      throw new Error(`Missing datasheet parent: ${parent}`)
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
      r.type === "datasheet_block" &&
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
  if (roots[0]?.content.kind !== "page") pages.title(root)
  function render(b: DatasheetBlock, flow: Flow) {
    const c = b.content
    const kids = children.get(b.datasheet_block_id) ?? []
    const inner = () => {
      for (const child of kids) render(child, flow)
    }
    if (c.kind === "page") {
      if (b.parent_datasheet_block_id)
        throw new Error("Datasheet pages must be top-level")
      if (b === roots[0]) pages.pages.pop()
      const page = pages.add(c.paper_size, c.running_title)
      Object.assign(flow, page)
      pages.mark(flow, b.datasheet_block_id)
      if (flow.page === 0) pages.title(flow)
      inner()
      return
    }
    if (
      (c.kind === "section" || c.kind === "contents") &&
      c.start === "page" &&
      flow.y > top
    )
      pages.next(flow)
    const beforePage = flow.page,
      beforeY = flow.y
    const previousCount = pages.pages[beforePage]!.drawings.length
    switch (c.kind) {
      case "region": {
        const p = pages.pages[flow.page]!
        const x = c.bounds.min_x ?? margin
        const y = c.bounds.min_y
        const width = c.bounds.width ?? p.width - x - margin
        const height = c.bounds.height ?? p.height - y
        if (
          width <= 0 ||
          height <= 0 ||
          x + width > p.width + 0.01 ||
          y + height > p.height + 0.01
        )
          throw new Error("Datasheet region exceeds its page")
        const pad = c.bounds.framed ? 6 : 0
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
        flow.y = Math.max(flow.y, c.bounds.height ? y + height : placed.y)
        break
      }
      case "columns": {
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
      case "group":
        inner()
        break
      case "section":
        pages.reserve(flow, 34)
        pages.lines(
          flow,
          plain([b.number, c.title].filter(Boolean).join("  "), "strong"),
          c.layout === "outline" ? 16 : Math.max(11, 16 - (c.level - 1) * 1.5),
        )
        if (c.subtitle) pages.lines(flow, plain(c.subtitle), 10)
        inner()
        break
      case "header":
        pages.lines(flow, plain(c.title, "strong"), 12)
        inner()
        break
      case "paragraph":
        pages.lines(flow, c.runs, c.tone === "note" ? 9 : 10)
        break
      case "code":
        pages.lines(flow, plain(c.text, "code"), 9)
        break
      case "list":
        c.items.forEach((item, i) => {
          const bullet = c.ordered ? `${i + 1}.` : "•"
          pages.lines(
            flow,
            plain(
              bullet + "  " + (typeof item === "string" ? item : item.text),
            ),
            10,
            3,
          )
          if (typeof item !== "string")
            for (const sub of item.items)
              pages.lines(flow, plain("    ◦  " + sub), 10, 3)
        })
        break
      case "links":
        for (const [text, href] of c.items)
          pages.lines(flow, [{ kind: "link", text, href }])
        break
      case "contents":
        pages.lines(flow, plain("Table of contents", "strong"), 14)
        for (const e of c.entries) {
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
                kind: "ref",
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
      case "table":
        drawTable(pages, flow, c, b.number)
        break
      default:
        drawFigure(pages, flow, b, c)
    }
    const drewHere = pages.pages[beforePage]!.drawings.length > previousCount
    const actualPage = drewHere ? beforePage : flow.page
    const actualY =
      c.kind === "region" ? c.bounds.min_y : drewHere ? beforeY : top
    pages.targets.set(b.datasheet_block_id, actualPage)
    pages.pages[actualPage]!.drawings.splice(
      drewHere ? previousCount : 0,
      0,
      `<g id="${anchor(b.datasheet_block_id)}" transform="translate(${flow.x} ${actualY})"/>`,
    )
  }
  for (const b of roots) render(b, root)
  if (pages.targets.size !== rows.length)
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
