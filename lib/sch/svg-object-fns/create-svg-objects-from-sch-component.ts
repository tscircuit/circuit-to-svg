import type { AnyCircuitElement, SchematicComponent } from "circuit-json"
import type { SvgObject } from "lib/svg-object"
import type { ColorMap } from "lib/utils/colors"
import type { Matrix } from "transformation-matrix"
import { createSvgObjectForSchDoNotPlace } from "./create-svg-object-for-sch-do-not-place"
import { createSvgObjectsFromSchematicComponentWithBox } from "./create-svg-objects-from-sch-component-with-box"
import { createSvgObjectsFromSchematicComponentWithPrimitives } from "./create-svg-objects-from-sch-component-with-primitives"
import { createSvgObjectsFromSchematicComponentWithSymbol } from "./create-svg-objects-from-sch-component-with-symbol"

function dimmedGroup(children: SvgObject[]): SvgObject {
  return {
    type: "element",
    name: "g",
    value: "",
    attributes: { opacity: "0.45" },
    children,
  }
}

export function createSvgObjectsFromSchematicComponent(params: {
  component: SchematicComponent
  doNotPlace: boolean
  transform: Matrix
  circuitJson: AnyCircuitElement[]
  colorMap: ColorMap
}): { component: SvgObject; backgroundRects: SvgObject[] } {
  const { component } = params

  let boxOrSymbolElements: SvgObject[] = []
  if (component.is_box_with_pins !== false) {
    if (component.symbol_name) {
      boxOrSymbolElements =
        createSvgObjectsFromSchematicComponentWithSymbol(params)
    } else {
      boxOrSymbolElements =
        createSvgObjectsFromSchematicComponentWithBox(params)
    }
  }

  const { primitives, backgroundRects } =
    createSvgObjectsFromSchematicComponentWithPrimitives(params)
  const innerElements = [...boxOrSymbolElements, ...primitives]

  return {
    backgroundRects:
      params.doNotPlace && backgroundRects.length > 0
        ? [dimmedGroup(backgroundRects)]
        : backgroundRects,
    component: {
      type: "element",
      name: "g",
      attributes: {
        class: "sch-component",
        "data-circuit-json-type": "schematic_component",
        "data-schematic-component-id": component.schematic_component_id,
        ...(component.schematic_sheet_id
          ? { "data-schematic-sheet-id": component.schematic_sheet_id }
          : {}),
      },
      children: params.doNotPlace
        ? [dimmedGroup(innerElements), createSvgObjectForSchDoNotPlace(params)]
        : innerElements,
      value: "",
    },
  }
}
