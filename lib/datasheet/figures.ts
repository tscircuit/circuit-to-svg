import type { DatasheetBlock } from "circuit-json"
import { convertCircuitJsonToSchematicSvg } from "../sch/convert-circuit-json-to-schematic-svg"
import { childrenOfType } from "./records"
import { escape, plot, pinDiagram, type PinRow } from "./draw"
import { equationSvg } from "./equation"
import type { Flow, Pages } from "./pages"
import { anchor, assetHref, plain } from "./text"
import { drawTable } from "./table"

type Figure = Extract<
  DatasheetBlock,
  {
    type:
      | "datasheet_block_plot"
      | "datasheet_block_schematic"
      | "datasheet_block_image"
      | "datasheet_block_pinout"
      | "datasheet_block_equation"
  }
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
  c: Figure,
  kids: DatasheetBlock[],
  id: string,
) {
  const page = pages.pages[flow.page]!
  let width = flow.width
  let ratio = 1.8
  let href: string
  let alt: string
  let pins: PinRow[] = []
  if (c.type === "datasheet_block_equation") {
    const svg = equationSvg(c.latex)
    const box = /viewBox="([^"]+)"/.exec(svg)?.[1]?.split(/\s+/).map(Number)
    ratio = box ? box[2]! / box[3]! : 4
    width = Math.min(flow.width - 35, ratio * 24)
    href = fitVector(svg)
    alt = c.alt
  } else if (c.type === "datasheet_block_plot") {
    const series = childrenOfType(kids, "datasheet_block_plot_series")
    if (!series.length) throw new Error("A datasheet plot needs a series")
    href = fitVector(plot({ ...c, series }, anchor(id)))
    ratio = c.legend?.startsWith("top")
      ? 235 / 179
      : 408 / (230 + series.length * 15)
    width = Math.min(width, 350)
    alt = c.caption
  } else if (c.type === "datasheet_block_pinout") {
    pins = childrenOfType(kids, "datasheet_block_pin").map((p) => [
      p.pin_number,
      p.pin_name,
      p.electrical_type,
      p.description,
    ])
    if (pins.length < 2) throw new Error("A pinout needs at least two pins")
    const svg = pinDiagram({ ...c, pins })
    const dims = /viewBox="([^"]+)"/.exec(svg)![1]!.split(" ").map(Number)
    ratio = dims[2]! / dims[3]!
    width = Math.min(
      width,
      ratio * Math.max(90, Math.ceil(pins.length / 2) * 14 + 42),
    )
    alt = c.caption
    href = fitVector(svg)
  } else {
    width = Math.min(
      width,
      c.size === "compact" ? 175 : c.size === "regular" ? 330 : width,
    )
    alt = c.alt
    if (c.type === "datasheet_block_image") href = c.src
    else {
      const elements = childrenOfType(
        kids,
        "datasheet_block_schematic_element",
      ).map((row) => row.element)
      if (!elements.length)
        throw new Error("A datasheet schematic needs native elements")
      const v =
        c.viewport_min_x !== undefined &&
        c.viewport_max_x !== undefined &&
        c.viewport_min_y !== undefined &&
        c.viewport_max_y !== undefined
          ? {
              minX: c.viewport_min_x,
              minY: c.viewport_min_y,
              maxX: c.viewport_max_x,
              maxY: c.viewport_max_y,
            }
          : undefined
      ratio =
        c.aspect_ratio ?? (v ? (v.maxX - v.minX) / (v.maxY - v.minY) : 5 / 3)
      href = fitVector(
        convertCircuitJsonToSchematicSvg(elements, {
          width: 800,
          height: 800 / ratio,
          includeVersion: false,
          viewport: v,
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
  if (c.type === "datasheet_block_equation" && c.number)
    pages.put(
      flow,
      `<text x="${flow.x + flow.width}" y="${flow.y + height / 2 + 3}" text-anchor="end" font-size="10">(${escape(c.number)})</text>`,
    )
  flow.y += height + 5
  if ("caption" in c && c.caption)
    pages.lines(
      flow,
      plain(
        [c.number && `Figure ${c.number}.`, c.caption]
          .filter(Boolean)
          .join(" "),
        "strong",
      ),
      9,
      8,
    )
  if (c.type === "datasheet_block_pinout" && c.show_table)
    drawTable(pages, flow, {
      columns: ["Pin", "Name", "Type", "Function"],
      rows: [...pins].sort(([a], [b]) => a - b),
      widths: [1, 2, 2, 5],
    })
}
