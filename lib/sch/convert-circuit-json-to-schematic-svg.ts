import { convertSchematicLengthUnits } from "@tscircuit/circuit-json-util"
import { LEGACY_SCHEMATIC_LENGTH_UNIT } from "circuit-json"
import {
  createSvgObjectsFromSchematicGroup,
  createSvgObjectsFromSchematicGroupPort,
} from "./svg-object-fns/create-svg-objects-from-sch-group"
import { stringifySvg } from "lib/utils/stringify-svg"
import type {
  AnyCircuitElement,
  SchematicGraphic,
  SchematicSheet,
} from "circuit-json"
import { CIRCUIT_TO_SVG_VERSION } from "lib/package-version"
import type { SvgObject } from "lib/svg-object"
import { type ColorMap, colorMap as defaultColorMap } from "lib/utils/colors"
import { createErrorTextOverlay } from "lib/utils/create-error-text-overlay"
import { getSoftwareUsedString } from "lib/utils/get-software-used-string"
import {
  type Matrix,
  applyToPoint,
  compose,
  fromTriangles,
  fromTwoMovingPoints,
  scale,
  toSVG,
  translate,
} from "transformation-matrix"
import { drawSchematicGrid } from "./draw-schematic-grid"
import { drawSchematicLabeledPoints } from "./draw-schematic-labeled-points"
import { getDefaultSchematicSheet } from "./get-default-schematic-sheet"
import { getSchematicBoundsFromCircuitJson } from "./get-schematic-bounds-from-circuit-json"
import { createSvgObjectFromSchematicGraphic } from "./svg-object-fns/create-svg-object-from-schematic-graphic"
import { createSvgObjectsForSchNetLabel } from "./svg-object-fns/create-svg-objects-for-sch-net-label"
import { createSvgObjectsForSchComponentPortHovers } from "./svg-object-fns/create-svg-objects-for-sch-port-hover"
import { createSvgObjectForSchPortNoConnect } from "./svg-object-fns/create-svg-object-for-sch-port-no-connect"
import { createSvgObjectsForSchPortIndicator } from "./svg-object-fns/create-svg-objects-for-sch-port-indicator"
import { createSvgSchText } from "./svg-object-fns/create-svg-objects-for-sch-text"
import { createSvgObjectsFromSchematicArc } from "./svg-object-fns/create-svg-objects-from-sch-arc"
import { createSvgObjectsFromSchematicBox } from "./svg-object-fns/create-svg-objects-from-sch-box"
import { createSvgObjectsFromSchematicCircle } from "./svg-object-fns/create-svg-objects-from-sch-circle"
import { createSvgObjectsFromSchematicComponent } from "./svg-object-fns/create-svg-objects-from-sch-component"
import { createSvgObjectsFromSchDebugObject } from "./svg-object-fns/create-svg-objects-from-sch-debug-object"
import { createSvgObjectsFromSchematicLine } from "./svg-object-fns/create-svg-objects-from-sch-line"
import { createSvgObjectsFromSchematicPath } from "./svg-object-fns/create-svg-objects-from-sch-path"
import { createSvgObjectsFromSchematicRect } from "./svg-object-fns/create-svg-objects-from-sch-rect"
import { createSvgObjectsFromSchematicSheet } from "./svg-object-fns/create-svg-objects-from-sch-sheet"
import { createSvgObjectsFromSchematicTable } from "./svg-object-fns/create-svg-objects-from-sch-table"
import { createSchematicTrace } from "./svg-object-fns/create-svg-objects-from-sch-trace"
import { createSvgObjectsFromSchVoltageProbe } from "./svg-object-fns/create-svg-objects-from-sch-voltage-probe"
import {
  createSvgObjectsFromSchematicWarnings,
  isSchematicWarning,
} from "./svg-object-fns/create-svg-objects-from-sch-warning"
import { getSchematicSheetLayout } from "./schematic-sheet-utils"
import { createSvgObjectsFromSourcePortErrors } from "./svg-object-fns/create-svg-objects-from-source-port-error"

export type ColorOverrides = {
  schematic?: Partial<ColorMap["schematic"]>
}

interface Options {
  colorOverrides?: ColorOverrides
  width?: number
  height?: number
  /** Bounds in legacy schematic units, before fitting to the output image. */
  viewport?: { minX: number; minY: number; maxX: number; maxY: number }
  schematicSheetIndex?: number
  schematicSheetId?: string
  grid?: boolean | { cellSize?: number; labelCells?: boolean }
  labeledPoints?: Array<{ x: number; y: number; label: string }>
  includeVersion?: boolean
  showErrorsInTextOverlay?: boolean
  /** Draw pin-referenced source errors with local messages and pin highlights. */
  shouldDrawErrors?: boolean
  /** Draw schematic warnings as callouts around their referenced elements. */
  shouldDrawWarnings?: boolean
  drawPorts?: boolean
  css?: string
  className?: string
}

export function convertCircuitJsonToSchematicSvg(
  circuitJson: AnyCircuitElement[],
  options?: Options,
): string {
  circuitJson = convertSchematicLengthUnits(
    circuitJson,
    LEGACY_SCHEMATIC_LENGTH_UNIT,
  )
  const schematicSheets = circuitJson.filter(
    (elm): elm is SchematicSheet => elm.type === "schematic_sheet",
  )
  const defaultSheet = getDefaultSchematicSheet(schematicSheets)
  let selectedSheet = defaultSheet

  if (options?.schematicSheetId !== undefined) {
    selectedSheet =
      schematicSheets.find(
        (sheet) => sheet.schematic_sheet_id === options.schematicSheetId,
      ) ?? defaultSheet
  } else if (options?.schematicSheetIndex !== undefined) {
    selectedSheet =
      schematicSheets.find(
        (sheet) => sheet.sheet_index === options.schematicSheetIndex,
      ) ?? defaultSheet
  }

  const sheetCircuitJson = selectedSheet
    ? circuitJson.filter(
        (elm) =>
          !elm.type.startsWith("schematic_") ||
          isSchematicWarning(elm) ||
          ("schematic_sheet_id" in elm &&
            elm.schematic_sheet_id === selectedSheet.schematic_sheet_id),
      )
    : circuitJson

  // Get bounds with padding
  const realBounds =
    options?.viewport ??
    getSchematicBoundsFromCircuitJson(
      selectedSheet ? [selectedSheet] : sheetCircuitJson,
    )
  const realWidth = realBounds.maxX - realBounds.minX
  const realHeight = realBounds.maxY - realBounds.minY

  const svgWidth = options?.width ?? 1200
  const svgHeight = options?.height ?? 600
  const colorOverrides = options?.colorOverrides

  const colorMap: ColorMap = {
    ...defaultColorMap,
    schematic: {
      ...defaultColorMap.schematic,
      ...(colorOverrides?.schematic ?? {}),
    },
  }

  // Compute the padding such that we maintain the same aspect ratio
  const circuitAspectRatio = realWidth / realHeight
  const containerAspectRatio = svgWidth / svgHeight

  let screenPaddingPx: { x: number; y: number }
  if (circuitAspectRatio > containerAspectRatio) {
    // Circuit is wider than container - fit to width
    const newHeight = svgWidth / circuitAspectRatio
    screenPaddingPx = {
      x: 0,
      y: (svgHeight - newHeight) / 2,
    }
  } else {
    // Circuit is taller than container - fit to height
    const newWidth = svgHeight * circuitAspectRatio
    screenPaddingPx = {
      x: (svgWidth - newWidth) / 2,
      y: 0,
    }
  }

  // Calculate projection using REAL points and SCREEN points
  // We're saying to map the real bounds to the screen bounds by giving 3 points
  // for each coordinate space
  const transform = fromTriangles(
    [
      { x: realBounds.minX, y: realBounds.maxY },
      { x: realBounds.maxX, y: realBounds.maxY },
      { x: realBounds.maxX, y: realBounds.minY },
    ],
    [
      { x: screenPaddingPx.x, y: screenPaddingPx.y },
      { x: svgWidth - screenPaddingPx.x, y: screenPaddingPx.y },
      { x: svgWidth - screenPaddingPx.x, y: svgHeight - screenPaddingPx.y },
    ],
  )
  const svgChildren: SvgObject[] = []

  // Add background rectangle
  svgChildren.push({
    name: "rect",
    type: "element",
    attributes: {
      class: "boundary",
      x: "0",
      y: "0",
      width: svgWidth.toString(),
      height: svgHeight.toString(),
    },
    children: [],
    value: "",
  })

  // Add grid if enabled
  if (options?.grid) {
    const gridConfig = typeof options.grid === "object" ? options.grid : {}
    svgChildren.push(
      drawSchematicGrid({ bounds: realBounds, transform, ...gridConfig }),
    )
  }

  const schDebugObjectSvgs: SvgObject[] = []
  const schComponentSvgs: SvgObject[] = []
  const schTraceSvgs: SvgObject[] = []
  const schNetLabel: SvgObject[] = []
  const schText: SvgObject[] = []
  const voltageProbeSvgs: SvgObject[] = []
  const schBoxSvgs: SvgObject[] = []
  const schGroupSvgs: SvgObject[] = []
  const schTableSvgs: SvgObject[] = []
  const schPortHoverSvgs: SvgObject[] = []
  const schPortIndicatorSvgs: SvgObject[] = []
  const schPrimitiveSvgs: SvgObject[] = []
  const schBackgroundRectSvgs: SvgObject[] = []
  const schSheetSvgs: SvgObject[] = []
  const schGraphicSvgs: SvgObject[] = []
  const graphicViewport = getSchematicGraphicViewport({
    transform,
    svgWidth,
    svgHeight,
    schematicSheet: selectedSheet,
  })
  const simulationPalette = Array.isArray(colorMap.simulation_palette)
    ? colorMap.simulation_palette
    : Array.isArray(colorMap.palette)
      ? colorMap.palette
      : []
  let schematicVoltageProbeIndex = 0
  const unplacedSources = new Set<string>()
  for (const element of circuitJson) {
    if (
      element.type === "pcb_component" &&
      element.do_not_place &&
      element.source_component_id
    ) {
      unplacedSources.add(element.source_component_id)
    }
  }
  for (const elm of sheetCircuitJson) {
    if (elm.type === "schematic_sheet") {
      schSheetSvgs.push(
        ...createSvgObjectsFromSchematicSheet({
          schematicSheet: elm,
          transform,
          colorMap,
        }),
      )
    } else if (elm.type === "schematic_graphic") {
      schGraphicSvgs.push(
        createSvgObjectFromSchematicGraphic({
          schematicGraphic: elm,
          viewport: fitSchematicGraphicViewport({
            availableViewport: graphicViewport,
            schematicGraphic: elm,
            transform,
          }),
        }),
      )
    } else if (elm.type === "schematic_debug_object") {
      schDebugObjectSvgs.push(
        ...createSvgObjectsFromSchDebugObject({
          debugObject: elm,
          transform,
        }),
      )
    } else if (elm.type === "schematic_group") {
      schGroupSvgs.push(
        ...createSvgObjectsFromSchematicGroup({
          group: elm,
          transform,
          colorMap,
        }),
      )
    } else if (elm.type === "schematic_component") {
      const { component, backgroundRects } =
        createSvgObjectsFromSchematicComponent({
          component: elm,
          doNotPlace:
            elm.do_not_place ??
            (elm.source_component_id !== undefined &&
              unplacedSources.has(elm.source_component_id)),
          transform,
          circuitJson: sheetCircuitJson,
          colorMap,
        })
      schComponentSvgs.push(component)
      schBackgroundRectSvgs.push(...backgroundRects)
      schPortHoverSvgs.push(
        ...createSvgObjectsForSchComponentPortHovers({
          component: elm,
          transform,
          circuitJson: sheetCircuitJson,
        }),
      )
    } else if (elm.type === "schematic_box") {
      schBoxSvgs.push(
        ...createSvgObjectsFromSchematicBox({
          schematicBox: elm,
          transform,
          colorMap,
        }),
      )
    } else if (elm.type === "schematic_trace") {
      schTraceSvgs.push(
        ...createSchematicTrace({
          trace: elm,
          transform,
          colorMap,
        }),
      )
    } else if (elm.type === "schematic_net_label") {
      schNetLabel.push(
        ...createSvgObjectsForSchNetLabel({
          schNetLabel: elm,
          realToScreenTransform: transform,
          colorMap,
        }),
      )
    } else if (elm.type === "schematic_text" && !elm.schematic_component_id) {
      schText.push(
        createSvgSchText({
          elm,
          transform,
          colorMap,
        }),
      )
    } else if (elm.type === "schematic_voltage_probe") {
      const fallbackColor =
        simulationPalette.length > 0
          ? simulationPalette[
              schematicVoltageProbeIndex % simulationPalette.length
            ]
          : undefined
      schematicVoltageProbeIndex += 1
      voltageProbeSvgs.push(
        ...createSvgObjectsFromSchVoltageProbe({
          probe: elm,
          transform,
          colorMap,
          fallbackColor,
        }),
      )
    } else if (elm.type === "schematic_table") {
      schTableSvgs.push(
        ...createSvgObjectsFromSchematicTable({
          schematicTable: elm,
          transform,
          colorMap,
          circuitJson: sheetCircuitJson,
        }),
      )
    } else if (elm.type === "schematic_line") {
      if (elm.schematic_component_id) continue
      schPrimitiveSvgs.push(
        ...createSvgObjectsFromSchematicLine({
          schLine: elm,
          transform,
          colorMap,
        }),
      )
    } else if (elm.type === "schematic_circle") {
      if (elm.schematic_component_id) continue
      schPrimitiveSvgs.push(
        ...createSvgObjectsFromSchematicCircle({
          schCircle: elm,
          transform,
          colorMap,
        }),
      )
    } else if (elm.type === "schematic_rect") {
      if (elm.schematic_component_id) continue
      const layer =
        elm.layer === "background" ? schBackgroundRectSvgs : schPrimitiveSvgs
      layer.push(
        ...createSvgObjectsFromSchematicRect({
          schRect: elm,
          transform,
          colorMap,
        }),
      )
    } else if (elm.type === "schematic_arc") {
      if (elm.schematic_component_id) continue
      schPrimitiveSvgs.push(
        ...createSvgObjectsFromSchematicArc({
          schArc: elm,
          transform,
          colorMap,
        }),
      )
    } else if (elm.type === "schematic_path") {
      if (elm.schematic_component_id) continue
      schPrimitiveSvgs.push(
        ...createSvgObjectsFromSchematicPath({
          schPath: elm,
          transform,
          colorMap,
        }),
      )
    } else if (elm.type === "schematic_port") {
      schPortIndicatorSvgs.push(
        ...createSvgObjectsFromSchematicGroupPort({
          port: elm,
          transform,
          colorMap,
        }),
      )
      const sourcePort = sheetCircuitJson.find(
        (source) =>
          source.type === "source_port" &&
          source.source_port_id === elm.source_port_id,
      )
      if (
        sourcePort?.type === "source_port" &&
        sourcePort.do_not_connect === true
      ) {
        schPortIndicatorSvgs.push(
          createSvgObjectForSchPortNoConnect({
            schPort: elm,
            transform,
            colorMap,
          }),
        )
      }
      if (options?.drawPorts) {
        schPortIndicatorSvgs.push(
          ...createSvgObjectsForSchPortIndicator({
            schPort: elm,
            transform,
            circuitJson: sheetCircuitJson,
            colorMap,
          }),
        )
      }
    }
  }

  // Split traces into base vs overlays, ensure overlays render on top of all base wires
  const schTraceBaseSvgs = schTraceSvgs.filter(
    (o) => (o.attributes as any)?.["data-layer"] !== "overlay",
  )
  const schTraceOverlaySvgs = schTraceSvgs.filter(
    (o) => (o.attributes as any)?.["data-layer"] === "overlay",
  )

  // Add elements in correct order
  svgChildren.push(
    ...schGraphicSvgs,
    ...schDebugObjectSvgs,
    ...schSheetSvgs,
    ...schGroupSvgs,
    ...schBackgroundRectSvgs,
    ...schTraceBaseSvgs,
    ...schTraceOverlaySvgs,
    ...schPrimitiveSvgs,
    ...schComponentSvgs,
    ...schPortHoverSvgs,
    ...schPortIndicatorSvgs,
    ...schNetLabel,
    ...schText,
    ...schBoxSvgs,
    ...voltageProbeSvgs,
    ...schTableSvgs,
  )

  // Add labeled points if provided
  if (options?.labeledPoints) {
    svgChildren.push(
      drawSchematicLabeledPoints({
        points: options.labeledPoints,
        transform,
      }),
    )
  }

  if (options?.shouldDrawWarnings) {
    svgChildren.push(
      ...createSvgObjectsFromSchematicWarnings({
        circuitJson: sheetCircuitJson,
        transform,
        svgWidth,
        svgHeight,
        colorMap,
      }),
    )
  }

  if (options?.shouldDrawErrors) {
    svgChildren.push(
      ...createSvgObjectsFromSourcePortErrors({
        circuitJson: sheetCircuitJson,
        transform,
        svgWidth,
        svgHeight,
      }),
    )
  }

  const softwareUsedString = getSoftwareUsedString(circuitJson)
  const version = CIRCUIT_TO_SVG_VERSION

  if (options?.showErrorsInTextOverlay) {
    const errorOverlay = createErrorTextOverlay(circuitJson)
    if (errorOverlay) {
      svgChildren.push(errorOverlay)
    }
  }

  const svgObject: SvgObject = {
    name: "svg",
    type: "element",
    attributes: {
      xmlns: "http://www.w3.org/2000/svg",
      class: ["tscircuit-schematic", options?.className]
        .filter(Boolean)
        .join(" "),
      width: svgWidth.toString(),
      height: svgHeight.toString(),
      style: `background-color: ${colorMap.schematic.background}`,
      "data-real-to-screen-transform": toSVG(transform),
      ...(softwareUsedString && {
        "data-software-used-string": softwareUsedString,
      }),
      ...(options?.includeVersion && {
        "data-circuit-to-svg-version": version,
      }),
    },
    children: [
      // Add styles
      {
        name: "style",
        type: "element",
        children: [
          {
            type: "text",

            // DO NOT USE THESE CLASSES!!!!
            // PUT STYLES IN THE SVG OBJECTS THEMSELVES
            value: `
              .boundary { fill: ${colorMap.schematic.background}; }
              .schematic-boundary { fill: none; stroke: #fff; }
              .component { fill: none; stroke: ${colorMap.schematic.component_outline}; }
              .chip { fill: ${colorMap.schematic.component_body}; stroke: ${colorMap.schematic.component_outline}; }
              .component-pin { fill: none; stroke: ${colorMap.schematic.component_outline}; }
              .text { font-family: sans-serif; fill: ${colorMap.schematic.wire}; }
              .pin-number { fill: ${colorMap.schematic.pin_number}; }
              .port-label { fill: ${colorMap.schematic.reference}; }
              .component-name { fill: ${colorMap.schematic.reference}; }
              ${options?.css ?? ""}
            `,
            name: "",
            attributes: {},
            children: [],
          },
        ],
        value: "",
        attributes: {},
      },
      ...svgChildren,
    ],
    value: "",
  }

  return stringifySvg(svgObject)
}

/**
 * @deprecated use `convertCircuitJsonToSchematicSvg` instead
 */
export const circuitJsonToSchematicSvg = convertCircuitJsonToSchematicSvg

function getSchematicGraphicViewport({
  transform,
  svgWidth,
  svgHeight,
  schematicSheet,
}: {
  transform: Matrix
  svgWidth: number
  svgHeight: number
  schematicSheet?: SchematicSheet
}): { x: number; y: number; width: number; height: number } {
  if (!schematicSheet) {
    return { x: 0, y: 0, width: svgWidth, height: svgHeight }
  }

  const layout = getSchematicSheetLayout(schematicSheet)
  const topLeft = applyToPoint(transform, {
    x: layout.innerMinX,
    y: layout.innerMaxY,
  })
  const bottomRight = applyToPoint(transform, {
    x: layout.innerMaxX,
    y: layout.innerMinY,
  })

  return {
    x: Math.min(topLeft.x, bottomRight.x),
    y: Math.min(topLeft.y, bottomRight.y),
    width: Math.abs(bottomRight.x - topLeft.x),
    height: Math.abs(bottomRight.y - topLeft.y),
  }
}

function fitSchematicGraphicViewport({
  availableViewport,
  schematicGraphic,
  transform,
}: {
  availableViewport: { x: number; y: number; width: number; height: number }
  schematicGraphic: SchematicGraphic
  transform: Matrix
}): { x: number; y: number; width: number; height: number } {
  if (
    schematicGraphic.width === undefined &&
    schematicGraphic.height === undefined
  ) {
    return availableViewport
  }

  const width =
    schematicGraphic.width === undefined
      ? availableViewport.width
      : clampGraphicDimension(
          schematicGraphic.width * Math.hypot(transform.a, transform.b),
          availableViewport.width,
        )
  const height =
    schematicGraphic.height === undefined
      ? availableViewport.height
      : clampGraphicDimension(
          schematicGraphic.height * Math.hypot(transform.c, transform.d),
          availableViewport.height,
        )

  return {
    x: availableViewport.x + (availableViewport.width - width) / 2,
    y: availableViewport.y + (availableViewport.height - height) / 2,
    width,
    height,
  }
}

function clampGraphicDimension(
  requestedPixels: number,
  availablePixels: number,
): number {
  if (!Number.isFinite(requestedPixels)) return availablePixels
  return Math.max(0, Math.min(requestedPixels, availablePixels))
}
