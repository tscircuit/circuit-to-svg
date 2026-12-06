import type { DatasheetBlock, DatasheetContent } from "circuit-json"
import { convertCircuitJsonToSchematicSvg } from "../sch/convert-circuit-json-to-schematic-svg"
import { escape, plot, pinDiagram } from "./draw"
import { equationSvg } from "./equation"
import type { Flow, Pages } from "./pages"
import { anchor, assetHref, plain } from "./text"
import { drawTable } from "./table"

type Figure = Extract<
  DatasheetContent,
  { kind: "plot" | "schematic" | "image" | "pinout" | "equation" }
>
const printColors = {
  background: "white",
  component_body: "white",
  component_outline: "#222",
  pin: "#222",
  pin_name: "#222",
  pin_number: "#333",
  wire: "#222",
  junction: "#222",
  reference: "#222",
  value: "#222",
  label_local: "#222",
  label_global: "#222",
  net_name: "#222",
}
function fitVector(svg: string) {
  // Isolate a figure's local IDs, CSS and glyphs from the other vectors.
  return "data:image/svg+xml," + encodeURIComponent(svg)
}
export function drawFigure(
  pages: Pages,
  flow: Flow,
  block: DatasheetBlock,
  c: Figure,
) {
  const page = pages.pages[flow.page]!
  let width = flow.width
  let ratio = 1.8
  let href: string
  let alt: string
  if (c.kind === "equation") {
    const svg = equationSvg(c.latex)
    const box = /viewBox="([^"]+)"/.exec(svg)?.[1]?.split(/\s+/).map(Number)
    ratio = box ? box[2]! / box[3]! : 4
    width = Math.min(flow.width - 35, ratio * 24)
    href = fitVector(svg)
    alt = c.alt
  } else if (c.kind === "plot") {
    href = fitVector(plot(c, anchor(block.datasheet_block_id)))
    ratio = c.legend?.startsWith("top")
      ? 235 / 179
      : 408 / (230 + c.series.length * 15)
    width = Math.min(width, 350)
    alt = c.caption
  } else if (c.kind === "pinout") {
    const svg = pinDiagram(c)
    const dims = /viewBox="([^"]+)"/.exec(svg)![1]!.split(" ").map(Number)
    ratio = dims[2]! / dims[3]!
    width = Math.min(
      width,
      ratio * Math.max(90, Math.ceil(c.pins.length / 2) * 14 + 42),
    )
    alt = c.caption
    href = fitVector(svg)
  } else {
    width = Math.min(
      width,
      c.size === "compact" ? 175 : c.size === "regular" ? 330 : width,
    )
    alt = c.alt
    if (c.kind === "image") href = c.src
    else {
      const v = c.viewport
      ratio =
        c.aspect_ratio ??
        (v ? (v.max_x - v.min_x) / (v.max_y - v.min_y) : 5 / 3)
      href = fitVector(
        convertCircuitJsonToSchematicSvg(c.circuit_json, {
          width: 800,
          height: 800 / ratio,
          includeVersion: false,
          viewport: v && {
            minX: v.min_x,
            minY: v.min_y,
            maxX: v.max_x,
            maxY: v.max_y,
          },
          colorOverrides: { schematic: printColors },
          css: `text:not([font-weight]) { font-weight: ${c.label_weight ?? "normal"}; }`,
        }),
      )
    }
  }
  const maxHeight =
    (flow.bottom !== undefined ? flow.bottom - flow.y : page.height - 138) - 22
  const height = Math.min(width / ratio, Math.max(1, maxHeight))
  width = Math.min(width, height * ratio)
  pages.reserve(flow, height + 20)
  pages.put(
    flow,
    `<image x="${flow.x + (flow.width - width) / 2}" y="${flow.y}" width="${width}" height="${height}" xlink:href="${assetHref(href)}"><title>${escape(alt)}</title></image>`,
  )
  if (c.kind === "equation" && block.number)
    pages.put(
      flow,
      `<text x="${flow.x + flow.width}" y="${flow.y + height / 2 + 3}" text-anchor="end" font-size="10">(${escape(block.number)})</text>`,
    )
  flow.y += height + 5
  if ("caption" in c && c.caption)
    pages.lines(
      flow,
      plain(
        [block.number && `Figure ${block.number}.`, c.caption]
          .filter(Boolean)
          .join(" "),
        "strong",
      ),
      9,
      8,
    )
  if (c.kind === "pinout" && c.show_table)
    drawTable(pages, flow, {
      kind: "table",
      columns: ["Pin", "Name", "Type", "Function"],
      rows: [...c.pins].sort(([a], [b]) => a - b),
      widths: [1, 2, 2, 5],
    })
}
