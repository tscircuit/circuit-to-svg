import type {
  DatasheetBlockTable,
  DatasheetBlockTableRow,
  DatasheetBlockTableColumnGroup,
} from "circuit-json"

type DatasheetTable = Pick<
  DatasheetBlockTable,
  | "caption"
  | "test_conditions"
  | "columns"
  | "widths"
  | "min_row_height"
  | "merge_columns"
  | "notes"
> & {
  rows: DatasheetBlockTableRow["cells"][]
  groups?: Pick<DatasheetBlockTableColumnGroup, "title" | "span">[]
  row_groups?: { start: number; title: string }[]
}
import type { Flow, Pages } from "./pages"
import { plain, textLine, wrapRuns } from "./text"

export function drawTable(
  pages: Pages,
  flow: Flow,
  t: DatasheetTable,
  number?: string,
) {
  if (t.columns.length === 0) return
  const rawWeights = t.widths ?? t.columns.map(() => 1)
  const rawTotal = rawWeights.reduce((a, b) => a + b, 0)
  const weights =
    rawWeights.length > 0 &&
    Number.isFinite(rawTotal) &&
    rawTotal > 0 &&
    rawWeights.every((w) => Number.isFinite(w) && w >= 0)
      ? rawWeights
      : t.columns.map(() => 1)
  const total = weights.reduce((a, b) => a + b, 0)
  const widths = weights.map((w) => (w * flow.width) / total)
  const size = 8.5
  function measure(values: (string | number)[], spans: number[], bold = false) {
    let col = 0
    const cells = values.map((v, i) => {
      const span = spans[i] ?? 1
      const width = widths.slice(col, col + span).reduce((a, b) => a + b, 0)
      col += span
      return {
        width,
        lines: wrapRuns(
          plain(String(v), bold ? "strong" : "plain"),
          Math.max(1, width - 8),
          size,
        ),
      }
    })
    return {
      cells,
      height: Math.max(
        t.min_row_height ?? 0,
        ...cells.map((c) => c.lines.length * 11 + 6),
      ),
    }
  }
  type Row = ReturnType<typeof measure>
  function draw(row: Row, shade?: string, merged: boolean[] = []) {
    const y = flow.y
    let x = flow.x
    for (const [i, cell] of row.cells.entries()) {
      if (shade)
        pages.put(
          flow,
          `<rect x="${x}" y="${y}" width="${cell.width}" height="${row.height}" fill="${shade}"/>`,
        )
      pages.put(
        flow,
        `<path d="M${x} ${y + row.height}V${y}${merged[i] ? "" : "h" + cell.width}" stroke="#9ba3a9" stroke-width=".5" fill="none"/>`,
      )
      if (!merged[i])
        cell.lines.forEach((line, n) =>
          pages.put(
            flow,
            textLine(line, x + 4, y + size + 3 + n * 11, size, pages.hrefFor),
          ),
        )
      x += cell.width
    }
    pages.put(
      flow,
      `<path d="M${x} ${y}v${row.height}" stroke="#9ba3a9" stroke-width=".5"/>`,
    )
    flow.y += row.height
  }
  const headers: Row[] = []
  if (t.groups)
    headers.push(
      measure(
        t.groups.map((g) => g.title),
        t.groups.map((g) => g.span),
        true,
      ),
    )
  headers.push(measure(t.columns, [], true))
  const headHeight = headers.reduce((sum, row) => sum + row.height, 0)
  const groups = new Map(t.row_groups?.map((g) => [g.start, g.title]))
  for (const [index, values] of t.rows.entries()) {
    const row = measure(values, [])
    const groupName = groups.get(index)
    const group = groupName && measure([groupName], [widths.length], true)
    const height = row.height + (group ? group.height : 0)
    const before = flow.page
    if (index === 0) {
      const caption =
        t.caption &&
        plain(
          [number && `Table ${number}.`, t.caption].filter(Boolean).join(" "),
          "strong",
        )
      const conditions = t.test_conditions && plain(t.test_conditions)
      pages.reserve(
        flow,
        (caption ? pages.linesHeight(flow, caption) : 0) +
          (conditions ? pages.linesHeight(flow, conditions, 8) : 0) +
          headHeight +
          height,
      )
      if (caption) pages.lines(flow, caption)
      if (conditions) pages.lines(flow, conditions, 8)
    } else {
      pages.reserve(flow, height)
      if (flow.page !== before) pages.reserve(flow, headHeight + height)
    }
    const repeat = index === 0 || flow.page !== before
    if (repeat) {
      for (const h of headers) draw(h, "#e9edf0")
    }
    if (group) draw(group, "#f4f5f6")
    draw(
      row,
      undefined,
      t.columns.map(
        (col, i) =>
          !repeat &&
          !group &&
          !!t.merge_columns?.includes(col) &&
          values[i] === t.rows[index - 1]?.[i],
      ),
    )
  }
  pages.put(
    flow,
    `<path d="M${flow.x} ${flow.y}h${flow.width}" stroke="#797f85" stroke-width=".7"/>`,
  )
  flow.y += 5
  for (const note of t.notes ?? []) pages.lines(flow, plain(note), 8, 2)
  flow.y += 5
}
