import { su } from "@tscircuit/circuit-json-util"
import type {
  AnyCircuitElement,
  SchematicComponent,
  SchematicPort,
  SourceSimpleChip,
} from "circuit-json"
import type { SvgObject } from "lib/svg-object"
import type { ColorMap } from "lib/utils/colors"
import { getSvg, symbols } from "schematic-symbols"
import { parseSync } from "svgson"
import { applyToPoint, type Matrix } from "transformation-matrix"
import { createSvgObjectsFromSchematicComponentWithSymbol } from "./create-svg-objects-from-sch-component-with-symbol"
import { createSvgObjectsFromSchPortOnBox } from "./create-svg-objects-from-sch-port-on-box"
import { getSchStrokeSize } from "lib/utils/get-sch-stroke-size"
import { getSchScreenFontSize } from "lib/utils/get-sch-font-size"
import { createSvgSchText } from "./create-svg-objects-for-sch-text"

export const createSvgObjectsFromSchematicComponentWithBox = ({
  component: schComponent,
  transform,
  circuitJson,
  colorMap,
}: {
  component: SchematicComponent
  transform: Matrix
  circuitJson: AnyCircuitElement[]
  colorMap: ColorMap
}): SvgObject[] => {
  const svgObjects: SvgObject[] = []

  const safeWidth =
    typeof schComponent.size?.width === "number" &&
    Number.isFinite(schComponent.size.width) &&
    schComponent.size.width >= 0
      ? schComponent.size.width
      : 0
  const safeHeight =
    typeof schComponent.size?.height === "number" &&
    Number.isFinite(schComponent.size.height) &&
    schComponent.size.height >= 0
      ? schComponent.size.height
      : 0
  const safeSchComponent: SchematicComponent =
    safeWidth === schComponent.size?.width &&
    safeHeight === schComponent.size?.height
      ? schComponent
      : {
          ...schComponent,
          size: { width: safeWidth, height: safeHeight },
        }

  const componentScreenTopLeft = applyToPoint(transform, {
    x: schComponent.center.x - safeWidth / 2,
    y: schComponent.center.y + safeHeight / 2,
  })
  const componentScreenBottomRight = applyToPoint(transform, {
    x: schComponent.center.x + safeWidth / 2,
    y: schComponent.center.y - safeHeight / 2,
  })
  const componentScreenWidth =
    componentScreenBottomRight.x - componentScreenTopLeft.x
  const componentScreenHeight =
    componentScreenBottomRight.y - componentScreenTopLeft.y

  // Add basic rectangle for component body
  svgObjects.push({
    name: "rect",
    type: "element",
    value: "",
    attributes: {
      class: "component chip sch-component-body",
      x: componentScreenTopLeft.x.toString(),
      y: componentScreenTopLeft.y.toString(),
      width: componentScreenWidth.toString(),
      height: componentScreenHeight.toString(),
      "stroke-width": `${getSchStrokeSize(transform)}px`,
      fill: colorMap.schematic.component_body,
      stroke: colorMap.schematic.component_outline,
    },
    children: [],
  })

  svgObjects.push({
    name: "rect",
    type: "element",
    value: "",
    attributes: {
      class: "component-overlay sch-component-overlay",
      x: componentScreenTopLeft.x.toString(),
      y: componentScreenTopLeft.y.toString(),
      width: componentScreenWidth.toString(),
      height: componentScreenHeight.toString(),
      fill: "transparent",
    },
    children: [],
  })

  const schTexts = su(circuitJson as any).schematic_text.list()

  for (const schText of schTexts) {
    if (
      schText.schematic_component_id === schComponent.schematic_component_id
    ) {
      svgObjects.push(
        createSvgSchText({
          elm: schText,
          transform,
          colorMap,
        }),
      )
    }
  }
  // // Process ports
  const schematicPorts = su(circuitJson as any).schematic_port.list({
    schematic_component_id: schComponent.schematic_component_id,
  }) as SchematicPort[]

  for (const schPort of schematicPorts) {
    svgObjects.push(
      ...createSvgObjectsFromSchPortOnBox({
        schPort,
        schComponent: safeSchComponent,
        transform,
        circuitJson,
      }),
    )
  }

  return svgObjects
}
