import type { AnyCircuitElement } from "circuit-json"
import { CIRCUIT_TO_SVG_VERSION } from "lib/package-version"
import type { SvgObject } from "lib/svg-object"
import { stringifySvg } from "lib/utils/stringify-svg"
import { formatNumber as n } from "lib/utils/svg-object-utils"
import { prepareStackup } from "./stackup/prepare-stackup"

export interface PcbStackupSvgOptions {
  /** Defaults to the first pcb_board in document order. */
  pcbBoardId?: string
  /** Output pixels; preserve the diagram's aspect ratio when supplying one. */
  width?: number
  height?: number
  title?: string
  /** Thickness labels, including board thickness. Defaults to mm. */
  units?: "mm" | "mil"
  /** Highlight any physical layer by its zero-based index, including dielectrics. */
  selectedLayerIndex?: number
  /** Highlight the span containing this via. All vias with that span are grouped. */
  selectedViaId?: string
  includeVersion?: boolean
}

const el = (
  name: string,
  attributes: Record<string, string> = {},
  children: SvgObject[] = [],
): SvgObject => ({ name, type: "element", value: "", attributes, children })

function text(value: string, x: number, y: number, attributes = {}): SvgObject {
  return el("text", { x: n(x), y: n(y), ...attributes }, [
    // Split CDATA terminators because svgson escapes one per text node.
    ...value.split(/(?<=\]\]>)/).map((part) => ({
      name: "",
      type: "text",
      value: part,
      attributes: {},
      children: [],
    })),
  ])
}

const rect = (
  x: number,
  y: number,
  width: number,
  height: number,
  attributes = {},
) =>
  el("rect", {
    x: n(x),
    y: n(y),
    width: n(width),
    height: n(height),
    ...attributes,
  })

/** Render an Altium-style physical cross-section and aligned layer table. */
export function convertCircuitJsonToPcbStackupSvg(
  circuitJson: AnyCircuitElement[],
  options: PcbStackupSvgOptions = {},
): string {
  const { board, layers, copper, inferred, stackupId, spans } = prepareStackup(
    circuitJson,
    options.pcbBoardId,
  )
  if (
    options.selectedLayerIndex !== undefined &&
    (!Number.isInteger(options.selectedLayerIndex) ||
      options.selectedLayerIndex < 0 ||
      options.selectedLayerIndex >= layers.length)
  )
    throw new Error("selectedLayerIndex is outside the stackup")
  if (
    options.selectedViaId !== undefined &&
    !spans.some((span) => span.ids.includes(options.selectedViaId!))
  )
    throw new Error(
      `PCB via '${options.selectedViaId}' not found on this board`,
    )

  const units = options.units ?? "mm"
  const dimension = (mm: number | undefined) =>
    mm === undefined || !Number.isFinite(mm)
      ? "—"
      : (units === "mil" ? mm / 0.0254 : mm).toFixed(units === "mil" ? 2 : 4)
  const sectionWidth = Math.max(380, spans.length * 76 + 48)
  const tableX = sectionWidth + 112
  const nativeWidth = tableX + 660
  const rowHeights = layers.map((layer) =>
    layer.layer_type === "dielectric"
      ? Math.max(52, (layer.thickness ?? 0.24) * 250)
      : 32,
  )
  let rowY = 218
  const rows = layers.map((layer, index) => {
    const row = { layer, y: rowY, height: rowHeights[index]! }
    rowY += row.height
    return row
  })
  const bandHeights = rows.map(({ layer, height }) =>
    layer.layer_type === "copper"
      ? 10
      : layer.layer_type === "soldermask"
        ? 6
        : height,
  )
  const sectionHeight = bandHeights.reduce((sum, height) => sum + height, 0)
  let bandY = 218 + (rowY - 218 - sectionHeight) / 2
  const bands = rows.map((row, index) => {
    const band = { ...row, sectionY: bandY, sectionHeight: bandHeights[index]! }
    bandY += band.sectionHeight
    return band
  })
  const totalThickness = layers.every((layer) => layer.thickness !== undefined)
    ? layers.reduce((sum, layer) => sum + layer.thickness!, 0)
    : undefined
  const nativeHeight = rowY + 108
  const width =
    options.width ??
    (options.height === undefined
      ? 1200
      : (options.height * nativeWidth) / nativeHeight)
  const height = options.height ?? (width * nativeHeight) / nativeWidth
  if (![width, height].every((value) => Number.isFinite(value) && value > 0))
    throw new Error("Stackup SVG width and height must be positive and finite")

  const title = options.title ?? "PCB layer stackup"
  const children: SvgObject[] = [
    el("title", {}, text(title, 0, 0).children),
    el(
      "desc",
      {},
      text(
        `${copper.length} copper layers, top to bottom. ${inferred ? "Inferred construction; individual layer thicknesses are unknown." : "Physical construction from pcb_stackup."} Via columns represent layer spans, not board positions. Thin layers are enlarged for readability.`,
        0,
        0,
      ).children,
    ),
    rect(0, 0, nativeWidth, nativeHeight, { fill: "#f8fafc" }),
    text(title, 32, 42, { "font-size": "24", "font-weight": "600" }),
    text(
      inferred
        ? "Top to bottom · Inferred layer order · Fabrication thicknesses unavailable"
        : "Top to bottom · Physical stackup · Thin layers enlarged for readability",
      32,
      69,
      { fill: "#64748b", "font-size": "13" },
    ),
  ]
  const stats = [
    ["COPPER LAYERS", String(copper.length)],
    [
      "DIELECTRICS",
      String(
        layers.filter((layer) => layer.layer_type === "dielectric").length,
      ),
    ],
    ["BOARD THICKNESS", `${dimension(board.thickness)} ${units}`],
    ...(["Through", "Blind", "Buried"] as const).map((kind) => [
      `${kind.toUpperCase()} VIAS`,
      String(
        spans
          .filter((span) => span.kind === kind)
          .reduce((sum, span) => sum + span.ids.length, 0),
      ),
    ]),
  ]
  const statWidth = (nativeWidth - 64) / stats.length
  children.push(
    rect(32, 92, nativeWidth - 64, 76, { fill: "#e9eef5", rx: "8" }),
  )
  stats.forEach(([label, value], index) => {
    const x = 48 + index * statWidth
    children.push(
      text(label!, x, 115, { "font-size": "10", fill: "#64748b" }),
      text(value!, x, 146, { "font-size": "21", "font-weight": "600" }),
    )
  })
  children.push(
    text("LAYER CROSS-SECTION", 48, 198, {
      "font-size": "11",
      fill: "#64748b",
    }),
    ...[
      ["#", 0],
      ["LAYER", 42],
      ["TYPE", 170],
      ["MATERIAL", 304],
      [`THICKNESS (${units})`, 612],
    ].map(([label, offset]) =>
      text(String(label), tableX + Number(offset), 198, {
        "font-size": "11",
        fill: "#64748b",
        ...(offset === 612 ? { "text-anchor": "end" } : {}),
      }),
    ),
  )

  let copperNumber = 0
  let dielectricNumber = 0
  bands.forEach((band, index) => {
    const { layer, y, height: rowHeight, sectionY, sectionHeight } = band
    const isCopper = layer.layer_type === "copper"
    const isMask = layer.layer_type === "soldermask"
    const name = isCopper
      ? layer.layer!
      : isMask
        ? `${index === 0 ? "Top" : index === layers.length - 1 ? "Bottom" : "Inner"} mask`
        : `Dielectric ${++dielectricNumber}`
    const type = isCopper
      ? "Copper"
      : isMask
        ? "Solder mask"
        : layer.dielectric_type === "core"
          ? "Core"
          : layer.dielectric_type === "prepreg"
            ? "Prepreg"
            : "Dielectric"
    const material = isCopper ? "Cu" : (layer.material_name ?? "—")
    const mid = y + rowHeight / 2
    const sectionMid = sectionY + sectionHeight / 2
    const fill = isCopper
      ? "#d9a24c"
      : isMask
        ? "#3b9270"
        : layer.dielectric_type === "core"
          ? "#9d916d"
          : "#d6cba9"
    const rowChildren = [
      rect(tableX - 16, y + 1, 644, rowHeight - 2, {
        class: "stackup-layer-row",
        fill: isCopper ? "#e9eef5" : "#f1f5f9",
      }),
      rect(48, sectionY, sectionWidth, sectionHeight, {
        class: "stackup-layer-band",
        fill,
        stroke: isCopper ? "#b67d2d" : "#899382",
        "stroke-width": "0.7",
      }),
      el("line", {
        class: "stackup-layer-leader",
        x1: n(48 + sectionWidth),
        x2: n(tableX - 16),
        y1: n(sectionMid),
        y2: n(mid),
        stroke: "#cbd5e1",
      }),
      text(isCopper ? String(++copperNumber) : "—", tableX, mid + 4),
      text(name, tableX + 42, mid + 4, {
        "font-weight": isCopper ? "600" : "400",
      }),
      text(type, tableX + 170, mid + 4),
      el(
        "svg",
        { x: n(tableX + 304), y: n(y), width: "190", height: n(rowHeight) },
        [
          el("title", {}, text(material, 0, 0).children),
          text(material, 0, rowHeight / 2 + 4),
        ],
      ),
      text(dimension(layer.thickness), tableX + 612, mid + 4, {
        "text-anchor": "end",
        "font-family": "monospace",
      }),
      el(
        "g",
        {
          class: "stackup-layer-highlight",
          fill: "#2563eb",
          "fill-opacity": "0.06",
          stroke: "#2563eb",
          "stroke-width": "1.5",
          opacity: options.selectedLayerIndex === index ? "1" : "0",
          "pointer-events": "none",
        },
        [
          rect(48, sectionY, sectionWidth, sectionHeight),
          rect(tableX - 16, y + 1, 644, rowHeight - 2),
        ],
      ),
    ]
    children.push(
      el(
        "g",
        {
          class: "stackup-layer",
          "data-stackup-layer-index": String(index),
          "data-layer-type": layer.layer_type,
          ...(layer.layer ? { "data-layer": layer.layer } : {}),
          ...(layer.thickness === undefined
            ? {}
            : { "data-thickness-mm": n(layer.thickness) }),
        },
        [
          el(
            "title",
            {},
            text(
              `${name} · ${type} · ${material} · ${dimension(layer.thickness)} ${units}${layer.relative_permittivity === undefined ? "" : ` · Dk ${layer.relative_permittivity}`}`,
              0,
              0,
            ).children,
          ),
          ...rowChildren,
        ],
      ),
    )
  })
  children.push(
    el("line", {
      x1: n(tableX - 16),
      x2: n(tableX + 628),
      y1: n(rowY + 8),
      y2: n(rowY + 8),
      stroke: "#cbd5e1",
    }),
    text("Stackup total", tableX + 304, rowY + 30, {
      "font-weight": "600",
    }),
    text(dimension(totalThickness), tableX + 612, rowY + 30, {
      class: "stackup-total-thickness",
      "text-anchor": "end",
      "font-family": "monospace",
      "font-weight": "600",
    }),
  )
  const copperRows = bands.filter((row) => row.layer.layer_type === "copper")
  spans.forEach((span, index) => {
    const first = copperRows[span.from]!
    const last = copperRows[span.to]!
    const y1 = first.sectionY
    const y2 = last.sectionY + last.sectionHeight
    const x = 48 + ((index + 1) * sectionWidth) / (spans.length + 1)
    const selected = span.ids.includes(options.selectedViaId ?? "")
    const viaChildren = [
      el(
        "title",
        {},
        text(
          `${span.kind} vias: ${span.ids.length} · ${first.layer.layer} to ${last.layer.layer}`,
          0,
          0,
        ).children,
      ),
      rect(x - 14, y1, 28, y2 - y1, {
        fill: "#e8bb73",
        stroke: "#a9702e",
        "stroke-width": "1",
      }),
      rect(x - 6, y1, 12, y2 - y1, { fill: "#f8fafc", stroke: "#a9702e" }),
      rect(x - 19, y1 - 4, 38, y2 - y1 + 8, {
        class: "stackup-via-highlight",
        fill: "none",
        stroke: "#2563eb",
        "stroke-width": "2",
        opacity: selected ? "1" : "0",
      }),
      text(`${span.kind} ×${span.ids.length}`, x, rowY + 28, {
        "text-anchor": "middle",
        "font-size": "11",
      }),
      text(`${span.from + 1}–${span.to + 1}`, x, rowY + 46, {
        "text-anchor": "middle",
        "font-size": "11",
        fill: "#64748b",
      }),
    ]
    children.push(
      el(
        "g",
        {
          class: "stackup-via-span",
          "data-from-layer": first.layer.layer!,
          "data-to-layer": last.layer.layer!,
          "data-via-kind": span.kind.toLowerCase(),
          "data-pcb-via-ids": JSON.stringify(span.ids),
        },
        viaChildren,
      ),
    )
  })
  if (!spans.length)
    children.push(
      text("No vias on this board", 48, rowY + 28, {
        fill: "#64748b",
        "font-size": "12",
      }),
    )
  children.push(
    text(
      "Via columns show layer spans, not physical board positions. Dimensions are not to scale.",
      32,
      nativeHeight - 24,
      { fill: "#64748b", "font-size": "12" },
    ),
    el("style", {}, [
      {
        name: "",
        type: "text",
        value:
          ".stackup-layer:hover .stackup-layer-highlight,.stackup-via-span:hover .stackup-via-highlight{opacity:1}",
        attributes: {},
        children: [],
      },
    ]),
  )
  return stringifySvg(
    el(
      "svg",
      {
        xmlns: "http://www.w3.org/2000/svg",
        width: n(width),
        height: n(height),
        viewBox: `0 0 ${n(nativeWidth)} ${n(nativeHeight)}`,
        role: "img",
        "aria-label": title,
        "font-family": "sans-serif",
        "font-size": "13",
        fill: "#1e293b",
        "data-pcb-board-id": board.pcb_board_id,
        "data-stackup-inferred": String(inferred),
        ...(stackupId ? { "data-pcb-stackup-id": stackupId } : {}),
        ...(options.includeVersion
          ? { "data-circuit-to-svg-version": CIRCUIT_TO_SVG_VERSION }
          : {}),
      },
      children,
    ),
  )
}
