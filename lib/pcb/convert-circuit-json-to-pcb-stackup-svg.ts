import type { AnyCircuitElement } from "circuit-json"
import { CIRCUIT_TO_SVG_VERSION } from "lib/package-version"
import type { SvgObject } from "lib/svg-object"
import { stringifySvg } from "lib/utils/stringify-svg"
import { formatNumber } from "lib/utils/svg-object-utils"
import { createStackupDrawingObjects } from "./stackup/create-stackup-drawing-objects"
import { inferStackupFromCircuitJson } from "./stackup/infer-stackup-from-circuit-json"
import {
  createSvgElement,
  createSvgText,
  createSvgRect,
  createCopperProfile,
  formatStackupThickness,
} from "./stackup/create-stackup-svg-objects"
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
  selectedPcbViaId?: string
  /** Explicitly infer drawing layers from num_layers when pcb_stackup is absent. */
  shouldInferStackup?: boolean
  includeVersion?: boolean
}
/** Render an Altium-style physical cross-section and aligned layer table. */
export function convertCircuitJsonToPcbStackupSvg(
  circuitJson: AnyCircuitElement[],
  options: PcbStackupSvgOptions = {},
): string {
  const shouldInferStackup = options.shouldInferStackup ?? false
  const { pcbBoard, stackupLayers, copperLayers, pcb_stackup_id, viaSpans } =
    shouldInferStackup
      ? inferStackupFromCircuitJson(circuitJson, options.pcbBoardId)
      : createStackupDrawingObjects(circuitJson, options.pcbBoardId)
  if (
    options.selectedLayerIndex !== undefined &&
    (!Number.isInteger(options.selectedLayerIndex) ||
      options.selectedLayerIndex < 0 ||
      options.selectedLayerIndex >= stackupLayers.length)
  )
    throw new Error("selectedLayerIndex is outside the stackup")
  if (
    options.selectedPcbViaId !== undefined &&
    !viaSpans.some((viaSpan) =>
      viaSpan.pcb_via_ids.includes(options.selectedPcbViaId!),
    )
  )
    throw new Error(
      `PCB via '${options.selectedPcbViaId}' not found on this board`,
    )
  const units = options.units ?? "mm"
  const backgroundColor = options.backgroundColor ?? "#e8e8ea"
  const crossSectionWidth = Math.max(520, viaSpans.length * 96 + 48)
  const layerTableX = crossSectionWidth + 128
  const diagramWidth = layerTableX + 660
  const layerTableColumnXs = {
    copperLayerNumber: layerTableX,
    layerName: layerTableX + 42,
    layerType: layerTableX + 204,
    material: layerTableX + 340,
    thickness: layerTableX + 612,
  }
  const viaSpanColumns = viaSpans.map((viaSpan, index) => ({
    viaSpan,
    x:
      viaSpans.length === 1
        ? 48 + crossSectionWidth / 2
        : 48 + 64 + (index * (crossSectionWidth - 128)) / (viaSpans.length - 1),
  }))
  const totalDielectricThicknessWeight = stackupLayers.reduce(
    (sum, layer) =>
      sum + (layer.layer_type === "dielectric" ? (layer.thickness ?? 1) : 0),
    0,
  )
  const firstRowY = 44
  let rowY = firstRowY
  const stackupLayerRows = stackupLayers.map((layer) => {
    // The cross-section and table share one vertical layout. Dielectrics
    // provide room to see the construction; thin layers remain readable.
    const height =
      layer.layer_type === "dielectric"
        ? 72 + (480 * (layer.thickness ?? 1)) / totalDielectricThicknessWeight
        : 24
    const stackupLayerRow = { layer, y: rowY, height }
    rowY += stackupLayerRow.height
    return stackupLayerRow
  })
  const totalThickness = stackupLayers.every(
    (layer) => layer.thickness !== undefined,
  )
    ? stackupLayers.reduce((sum, layer) => sum + layer.thickness!, 0)
    : undefined
  const diagramHeight = rowY + (viaSpans.length ? 72 : 52)
  const width =
    options.width ??
    (options.height === undefined
      ? 1200
      : (options.height * diagramWidth) / diagramHeight)
  const height = options.height ?? (width * diagramHeight) / diagramWidth
  if (
    ![width, height].every(
      (dimensionPx) => Number.isFinite(dimensionPx) && dimensionPx > 0,
    )
  )
    throw new Error("Stackup SVG width and height must be positive and finite")
  const title = options.title ?? "PCB layer stackup"
  const children: SvgObject[] = [
    createSvgElement({
      tagName: "title",
      attributes: {},
      children: createSvgText({
        textContent: title,
        x: 0,
        y: 0,
      }).children,
    }),
    createSvgElement({
      tagName: "desc",
      attributes: {},
      children: createSvgText({
        textContent: `${copperLayers.length} copper layers, top to bottom. ${shouldInferStackup ? "Inferred construction; individual layer thicknesses are unknown." : "Physical construction from pcb_stackup."} Copper profiles are schematic. Via columns represent layer spans, not board positions. Thin layers are enlarged for readability.`,
        x: 0,
        y: 0,
      }).children,
    }),
    createSvgRect({
      x: 0,
      y: 0,
      width: diagramWidth,
      height: diagramHeight,
      attributes: { fill: backgroundColor },
    }),
  ]
  children.push(
    ...[
      ["#", layerTableColumnXs.copperLayerNumber],
      ["Layer", layerTableColumnXs.layerName],
      ["Type", layerTableColumnXs.layerType],
      ["Material", layerTableColumnXs.material],
      [`Thk (${units})`, layerTableColumnXs.thickness],
    ].map(([label, x]) =>
      createSvgText({
        textContent: String(label),
        x: Number(x),
        y: 24,
        attributes: {
          "font-size": "14",
          fill: "#77787b",
          ...(x === layerTableColumnXs.thickness
            ? { "text-anchor": "end" }
            : {}),
        },
      }),
    ),
  )
  let copperLayerNumber = 0
  let dielectricLayerNumber = 0
  stackupLayerRows.forEach((stackupLayerRow, index) => {
    const { layer, y, height: rowHeight } = stackupLayerRow
    const isCopperLayer = layer.layer_type === "copper"
    const isSoldermaskLayer = layer.layer_type === "soldermask"
    const layerName = isCopperLayer
      ? layer.layer === "top"
        ? "Top"
        : layer.layer === "bottom"
          ? "Bottom"
          : layer.layer!.replace("inner", "Inner ")
      : isSoldermaskLayer
        ? `${index === 0 ? "Top" : index === stackupLayers.length - 1 ? "Bottom" : "Inner"} mask`
        : `Dielectric ${++dielectricLayerNumber}`
    const layerTypeLabel = isCopperLayer
      ? "Copper"
      : isSoldermaskLayer
        ? "Solder mask"
        : layer.dielectric_type === "core"
          ? "Core"
          : layer.dielectric_type === "prepreg"
            ? "Prepreg"
            : "Dielectric"
    const materialName = isCopperLayer ? "Cu" : (layer.material_name ?? "—")
    const rowCenterY = y + rowHeight / 2
    const fill = isCopperLayer
      ? "none"
      : isSoldermaskLayer
        ? "#2f714b"
        : layer.dielectric_type === "core"
          ? "#625f4e"
          : "#a89f80"
    const rowChildren = [
      createSvgRect({
        x: layerTableX - 16,
        y: y + 1,
        width: 644,
        height: rowHeight - 2,
        attributes: {
          class: "stackup-layer-row",
          fill: isCopperLayer ? "#d8d8db" : "none",
          "pointer-events": "all",
        },
      }),
      createSvgRect({
        x: 48,
        y: y,
        width: crossSectionWidth,
        height: rowHeight,
        attributes: {
          class: "stackup-layer-band",
          fill,
          stroke: isCopperLayer
            ? "none"
            : isSoldermaskLayer
              ? "#54794e"
              : "#565443",
          "stroke-width": "0.6",
          "pointer-events": "all",
        },
      }),
      ...(isCopperLayer
        ? [
            createCopperProfile({
              x: 48,
              y: y,
              width: crossSectionWidth,
              height: rowHeight,
              isBottomFacing: index > stackupLayers.length / 2,
              padCenterXs: viaSpanColumns.length
                ? viaSpanColumns
                    .filter(
                      ({ viaSpan }) =>
                        viaSpan.fromCopperLayerIndex <= copperLayerNumber &&
                        viaSpan.toCopperLayerIndex >= copperLayerNumber,
                    )
                    .map(({ x }) => x)
                : undefined,
            }),
          ]
        : []),
      createSvgElement({
        tagName: "line",
        attributes: {
          class: "stackup-layer-leader",
          x1: formatNumber(48 + crossSectionWidth),
          x2: formatNumber(layerTableX - 16),
          y1: formatNumber(rowCenterY),
          y2: formatNumber(rowCenterY),
          stroke: "#a3a3a5",
          "stroke-width": "0.7",
        },
      }),
      createSvgText({
        textContent: isCopperLayer ? String(++copperLayerNumber) : "—",
        x: layerTableColumnXs.copperLayerNumber,
        y: rowCenterY + 4,
      }),
      createSvgText({
        textContent: layerName,
        x: layerTableColumnXs.layerName,
        y: rowCenterY + 4,
        attributes: {
          "font-weight": "400",
        },
      }),
      createSvgText({
        textContent: layerTypeLabel,
        x: layerTableColumnXs.layerType,
        y: rowCenterY + 4,
      }),
      createSvgElement({
        tagName: "svg",
        attributes: {
          x: formatNumber(layerTableColumnXs.material),
          y: formatNumber(y),
          width: "150",
          height: formatNumber(rowHeight),
        },
        children: [
          createSvgElement({
            tagName: "title",
            attributes: {},
            children: createSvgText({
              textContent: materialName,
              x: 0,
              y: 0,
            }).children,
          }),
          createSvgText({
            textContent: materialName,
            x: 0,
            y: rowHeight / 2 + 4,
          }),
        ],
      }),
      createSvgText({
        textContent: formatStackupThickness({
          thicknessMm: layer.thickness,
          units,
        }),
        x: layerTableColumnXs.thickness,
        y: rowCenterY + 4,
        attributes: {
          "text-anchor": "end",
          "font-variant-numeric": "tabular-nums",
        },
      }),
      createSvgElement({
        tagName: "g",
        attributes: {
          class: "stackup-layer-highlight",
          fill: "none",
          opacity: options.selectedLayerIndex === index ? "1" : "0",
          "pointer-events": "none",
        },
        children: [
          createSvgRect({
            x: 48,
            y: y,
            width: crossSectionWidth,
            height: rowHeight,
            attributes: {
              stroke: "#597f9a",
              "stroke-width": "1.2",
            },
          }),
          createSvgRect({
            x: layerTableX - 16,
            y: y + 1,
            width: 644,
            height: rowHeight - 2,
            attributes: {
              fill: "#597f9a",
              "fill-opacity": "0.08",
            },
          }),
          createSvgRect({
            x: layerTableX - 16,
            y: y + 1,
            width: 2,
            height: rowHeight - 2,
            attributes: { fill: "#597f9a" },
          }),
        ],
      }),
    ]
    children.push(
      createSvgElement({
        tagName: "g",
        attributes: {
          class: "stackup-layer",
          "data-stackup-layer-index": String(index),
          "data-layer-type": layer.layer_type,
          ...(layer.layer ? { "data-layer": layer.layer } : {}),
          ...(layer.thickness === undefined
            ? {}
            : { "data-thickness-mm": formatNumber(layer.thickness) }),
        },
        children: [
          createSvgElement({
            tagName: "title",
            attributes: {},
            children: createSvgText({
              textContent: `${layerName} · ${layerTypeLabel} · ${materialName} · ${formatStackupThickness(
                {
                  thicknessMm: layer.thickness,
                  units,
                },
              )} ${units}${layer.relative_permittivity === undefined ? "" : ` · Dk ${layer.relative_permittivity}`}`,
              x: 0,
              y: 0,
            }).children,
          }),
          ...rowChildren,
        ],
      }),
    )
  })
  children.push(
    createSvgElement({
      tagName: "line",
      attributes: {
        x1: formatNumber(layerTableX - 16),
        x2: formatNumber(layerTableX + 628),
        y1: formatNumber(rowY + 8),
        y2: formatNumber(rowY + 8),
        stroke: "#c3c3c6",
      },
    }),
    createSvgText({
      textContent: "Total",
      x: layerTableColumnXs.material,
      y: rowY + 30,
      attributes: {
        fill: "#77787b",
      },
    }),
    createSvgText({
      textContent: formatStackupThickness({
        thicknessMm: totalThickness,
        units,
      }),
      x: layerTableColumnXs.thickness,
      y: rowY + 30,
      attributes: {
        class: "stackup-total-thickness",
        "text-anchor": "end",
        "font-variant-numeric": "tabular-nums",
        fill: "#77787b",
      },
    }),
  )
  const copperLayerRows = stackupLayerRows.filter(
    (stackupLayerRow) => stackupLayerRow.layer.layer_type === "copper",
  )
  viaSpanColumns.forEach(({ viaSpan, x }) => {
    const viaTypeLabel = {
      through: "Through",
      blind: "Blind",
      buried: "Buried",
    }[viaSpan.viaType]
    const firstCopperRow = copperLayerRows[viaSpan.fromCopperLayerIndex]!
    const lastCopperRow = copperLayerRows[viaSpan.toCopperLayerIndex]!
    const y1 = firstCopperRow.y
    const y2 = lastCopperRow.y + lastCopperRow.height
    const isViaSpanSelected = viaSpan.pcb_via_ids.includes(
      options.selectedPcbViaId ?? "",
    )
    const viaChildren = [
      createSvgElement({
        tagName: "title",
        attributes: {},
        children: createSvgText({
          textContent: `${viaTypeLabel} vias: ${viaSpan.pcb_via_ids.length} · ${firstCopperRow.layer.layer} to ${lastCopperRow.layer.layer}`,
          x: 0,
          y: 0,
        }).children,
      }),
      createSvgRect({
        x: x - 14,
        y: y1,
        width: 28,
        height: y2 - y1,
        attributes: {
          fill: "#c6a668",
          stroke: "#8e7a4d",
          "stroke-width": "0.8",
        },
      }),
      createSvgRect({
        x: x - 6,
        y: y1,
        width: 12,
        height: y2 - y1,
        attributes: {
          fill: backgroundColor,
          stroke: "#9e8753",
        },
      }),
      createSvgRect({
        x: x - 11,
        y: y1,
        width: 3,
        height: y2 - y1,
        attributes: { fill: "#e6d19f" },
      }),
      createSvgRect({
        x: x + 8,
        y: y1,
        width: 3,
        height: y2 - y1,
        attributes: { fill: "#dfc68f" },
      }),
      createSvgRect({
        x: x - 19,
        y: y1 - 4,
        width: 38,
        height: y2 - y1 + 8,
        attributes: {
          class: "stackup-via-highlight",
          fill: "none",
          stroke: "#597f9a",
          "stroke-width": "1.2",
          opacity: isViaSpanSelected ? "1" : "0",
        },
      }),
      createSvgText({
        textContent: `${viaTypeLabel} ×${viaSpan.pcb_via_ids.length}`,
        x: x,
        y: rowY + 28,
        attributes: {
          "text-anchor": "middle",
          "font-size": "12",
        },
      }),
      createSvgText({
        textContent: `${viaSpan.fromCopperLayerIndex + 1}–${viaSpan.toCopperLayerIndex + 1}`,
        x: x,
        y: rowY + 46,
        attributes: {
          "text-anchor": "middle",
          "font-size": "11",
          fill: "#77787b",
        },
      }),
    ]
    children.push(
      createSvgElement({
        tagName: "g",
        attributes: {
          class: "stackup-via-span",
          "data-from-layer": firstCopperRow.layer.layer!,
          "data-to-layer": lastCopperRow.layer.layer!,
          "data-via-kind": viaSpan.viaType,
          "data-pcb-via-ids": JSON.stringify(viaSpan.pcb_via_ids),
        },
        children: viaChildren,
      }),
    )
  })
  children.push(
    createSvgElement({
      tagName: "style",
      attributes: {},
      children: [
        {
          name: "",
          type: "text",
          value:
            ".pcb-stackup-svg .stackup-layer:hover .stackup-layer-highlight,.pcb-stackup-svg .stackup-via-span:hover .stackup-via-highlight{opacity:1}",
          attributes: {},
          children: [],
        },
      ],
    }),
  )
  return stringifySvg(
    createSvgElement({
      tagName: "svg",
      attributes: {
        xmlns: "http://www.w3.org/2000/svg",
        class: "pcb-stackup-svg",
        width: formatNumber(width),
        height: formatNumber(height),
        viewBox: `0 0 ${formatNumber(diagramWidth)} ${formatNumber(diagramHeight)}`,
        role: "img",
        "aria-label": title,
        "font-family": "Arial, Helvetica, sans-serif",
        "font-size": "15",
        fill: "#35363a",
        "data-pcb-board-id": pcbBoard.pcb_board_id,
        "data-stackup-inferred": String(shouldInferStackup),
        ...(pcb_stackup_id ? { "data-pcb-stackup-id": pcb_stackup_id } : {}),
        ...(options.includeVersion
          ? { "data-circuit-to-svg-version": CIRCUIT_TO_SVG_VERSION }
          : {}),
      },
      children: children,
    }),
  )
}
