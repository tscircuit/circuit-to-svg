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
  /** Accessible SVG title. The embedding viewer renders its own heading. */
  title?: string
  /** Canvas background and drill openings. Defaults to #e8e8ea. */
  backgroundColor?: string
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

// A schematic etched-copper profile, not imported trace positions or widths.
function copperProfile(
  x: number,
  y: number,
  width: number,
  height: number,
  flip: boolean,
): SvgObject {
  const baseY = flip ? y + height : y
  const tipY = flip ? y : y + height
  const shoulderY = flip ? baseY - 2 : baseY + 2
  const teeth = Array.from({ length: 7 }, (_, index) => {
    const center = x + 34 + (index * (width - 68)) / 6
    return `M${n(center - 10)} ${n(shoulderY)} L${n(center + 10)} ${n(shoulderY)} L${n(center + 16)} ${n(tipY)} L${n(center - 16)} ${n(tipY)} Z`
  }).join(" ")
  return el("g", {}, [
    rect(x, flip ? baseY - 2 : baseY, width, 2, { fill: "#c6a668" }),
    el("path", {
      d: teeth,
      fill: "#c6a668",
      stroke: "#9e8753",
      "stroke-width": "0.6",
    }),
  ])
}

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
  const backgroundColor = options.backgroundColor ?? "#e8e8ea"
  const dimension = (mm: number | undefined) =>
    mm === undefined || !Number.isFinite(mm)
      ? "—"
      : (units === "mil" ? mm / 0.0254 : mm).toFixed(units === "mil" ? 2 : 4)
  const sectionWidth = Math.max(520, spans.length * 96 + 48)
  const tableX = sectionWidth + 128
  const nativeWidth = tableX + 660
  const dielectricWeight = layers.reduce(
    (sum, layer) =>
      sum + (layer.layer_type === "dielectric" ? (layer.thickness ?? 1) : 0),
    0,
  )
  const rowHeights = layers.map((layer) =>
    layer.layer_type === "dielectric"
      ? 32 + (140 * (layer.thickness ?? 1)) / dielectricWeight
      : 24,
  )
  const firstRowY = 44
  let rowY = firstRowY
  const rows = layers.map((layer, index) => {
    const row = { layer, y: rowY, height: rowHeights[index]! }
    rowY += row.height
    return row
  })
  const thinLayerHeight = layers.reduce(
    (sum, layer) =>
      sum +
      (layer.layer_type === "copper"
        ? 14
        : layer.layer_type === "soldermask"
          ? 6
          : 0),
    0,
  )
  const dielectricHeight = Math.max(
    0,
    Math.min(280, rowY - firstRowY) - thinLayerHeight,
  )
  const bandHeights = rows.map(({ layer }) =>
    layer.layer_type === "copper"
      ? 14
      : layer.layer_type === "soldermask"
        ? 6
        : (dielectricHeight * (layer.thickness ?? 1)) / dielectricWeight,
  )
  const sectionHeight = bandHeights.reduce((sum, height) => sum + height, 0)
  let bandY = firstRowY + (rowY - firstRowY - sectionHeight) / 2
  const bands = rows.map((row, index) => {
    const band = { ...row, sectionY: bandY, sectionHeight: bandHeights[index]! }
    bandY += band.sectionHeight
    return band
  })
  const totalThickness = layers.every((layer) => layer.thickness !== undefined)
    ? layers.reduce((sum, layer) => sum + layer.thickness!, 0)
    : undefined
  const nativeHeight = rowY + (spans.length ? 72 : 52)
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
        `${copper.length} copper layers, top to bottom. ${inferred ? "Inferred construction; individual layer thicknesses are unknown." : "Physical construction from pcb_stackup."} Copper profiles are schematic. Via columns represent layer spans, not board positions. Thin layers are enlarged for readability.`,
        0,
        0,
      ).children,
    ),
    rect(0, 0, nativeWidth, nativeHeight, { fill: backgroundColor }),
  ]
  children.push(
    ...[
      ["#", 0],
      ["Layer", 42],
      ["Type", 170],
      ["Material", 304],
      [`Thk (${units})`, 612],
    ].map(([label, offset]) =>
      text(String(label), tableX + Number(offset), 24, {
        "font-size": "14",
        fill: "#77787b",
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
      ? layer.layer === "top"
        ? "Top"
        : layer.layer === "bottom"
          ? "Bottom"
          : layer.layer!.replace("inner", "Inner ")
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
      ? "none"
      : isMask
        ? "#2f714b"
        : layer.dielectric_type === "core"
          ? "#625f4e"
          : "#a89f80"
    const rowChildren = [
      rect(tableX - 16, y + 1, 644, rowHeight - 2, {
        class: "stackup-layer-row",
        fill: isCopper ? "#d8d8db" : "none",
        "pointer-events": "all",
      }),
      rect(48, sectionY, sectionWidth, sectionHeight, {
        class: "stackup-layer-band",
        fill,
        stroke: isCopper ? "none" : isMask ? "#54794e" : "#565443",
        "stroke-width": "0.6",
        "pointer-events": "all",
      }),
      ...(isCopper
        ? [
            copperProfile(
              48,
              sectionY,
              sectionWidth,
              sectionHeight,
              index > layers.length / 2,
            ),
          ]
        : []),
      el("line", {
        class: "stackup-layer-leader",
        x1: n(48 + sectionWidth),
        x2: n(tableX - 16),
        y1: n(sectionMid),
        y2: n(mid),
        stroke: "#a3a3a5",
        "stroke-width": "0.7",
      }),
      text(isCopper ? String(++copperNumber) : "—", tableX, mid + 4),
      text(name, tableX + 42, mid + 4, {
        "font-weight": "400",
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
        "font-variant-numeric": "tabular-nums",
      }),
      el(
        "g",
        {
          class: "stackup-layer-highlight",
          fill: "none",
          opacity: options.selectedLayerIndex === index ? "1" : "0",
          "pointer-events": "none",
        },
        [
          rect(48, sectionY, sectionWidth, sectionHeight, {
            stroke: "#597f9a",
            "stroke-width": "1.2",
          }),
          rect(tableX - 16, y + 1, 644, rowHeight - 2, {
            fill: "#597f9a",
            "fill-opacity": "0.08",
          }),
          rect(tableX - 16, y + 1, 2, rowHeight - 2, { fill: "#597f9a" }),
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
      stroke: "#c3c3c6",
    }),
    text("Total", tableX + 304, rowY + 30, {
      fill: "#77787b",
    }),
    text(dimension(totalThickness), tableX + 612, rowY + 30, {
      class: "stackup-total-thickness",
      "text-anchor": "end",
      "font-variant-numeric": "tabular-nums",
      fill: "#77787b",
    }),
  )
  const copperRows = bands.filter((row) => row.layer.layer_type === "copper")
  spans.forEach((span, index) => {
    const first = copperRows[span.from]!
    const last = copperRows[span.to]!
    const y1 = first.sectionY
    const y2 = last.sectionY + last.sectionHeight
    const x =
      48 + 64 + (index * (sectionWidth - 128)) / Math.max(1, spans.length - 1)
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
        fill: "#c6a668",
        stroke: "#8e7a4d",
        "stroke-width": "0.8",
      }),
      rect(x - 6, y1, 12, y2 - y1, {
        fill: backgroundColor,
        stroke: "#9e8753",
      }),
      rect(x - 11, y1, 3, y2 - y1, { fill: "#e6d19f" }),
      rect(x + 8, y1, 3, y2 - y1, { fill: "#dfc68f" }),
      rect(x - 19, y1 - 4, 38, y2 - y1 + 8, {
        class: "stackup-via-highlight",
        fill: "none",
        stroke: "#597f9a",
        "stroke-width": "1.2",
        opacity: selected ? "1" : "0",
      }),
      text(`${span.kind} ×${span.ids.length}`, x, bandY + 28, {
        "text-anchor": "middle",
        "font-size": "12",
      }),
      text(`${span.from + 1}–${span.to + 1}`, x, bandY + 46, {
        "text-anchor": "middle",
        "font-size": "11",
        fill: "#77787b",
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
  children.push(
    el("style", {}, [
      {
        name: "",
        type: "text",
        value:
          ".pcb-stackup-svg .stackup-layer:hover .stackup-layer-highlight,.pcb-stackup-svg .stackup-via-span:hover .stackup-via-highlight{opacity:1}",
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
        class: "pcb-stackup-svg",
        width: n(width),
        height: n(height),
        viewBox: `0 0 ${n(nativeWidth)} ${n(nativeHeight)}`,
        role: "img",
        "aria-label": title,
        "font-family": "Arial, Helvetica, sans-serif",
        "font-size": "15",
        fill: "#35363a",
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
