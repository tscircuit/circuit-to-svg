import type { AnyCircuitElement, SchematicComponent } from "circuit-json"
import type { SvgObject } from "lib/svg-object"
import type { ColorMap } from "lib/utils/colors"
import { getSchStrokeSize } from "lib/utils/get-sch-stroke-size"
import { applyToPoint, type Matrix } from "transformation-matrix"
import { getSchematicBoundsFromCircuitJson } from "../get-schematic-bounds-from-circuit-json"

export function createSvgObjectForSchDoNotPlace({
  component,
  transform,
  circuitJson,
  colorMap,
}: {
  component: SchematicComponent
  transform: Matrix
  circuitJson: AnyCircuitElement[]
  colorMap: ColorMap
}): SvgObject {
  // A KiCad symbol's origin may be far from its graphics. Exclude field text
  // so the cross covers the part itself, even when its reference is offset.
  const ownedGraphics =
    component.is_box_with_pins === false
      ? circuitJson.filter(
          (e) =>
            (e.type === "schematic_path" ||
              e.type === "schematic_line" ||
              e.type === "schematic_rect" ||
              e.type === "schematic_circle" ||
              e.type === "schematic_arc") &&
            e.schematic_component_id === component.schematic_component_id,
        )
      : []
  const { minX, maxX, minY, maxY } = getSchematicBoundsFromCircuitJson(
    ownedGraphics.length ? ownedGraphics : [component],
    0,
  )
  const a = applyToPoint(transform, { x: minX, y: minY })
  const b = applyToPoint(transform, { x: maxX, y: maxY })
  return {
    type: "element",
    name: "path",
    value: "",
    children: [],
    attributes: {
      class: "sch-do-not-place",
      "aria-label": "Do not populate",
      "pointer-events": "none",
      d: `M ${a.x} ${a.y} L ${b.x} ${b.y} M ${a.x} ${b.y} L ${b.x} ${a.y}`,
      fill: "none",
      stroke: colorMap.schematic.dnp_marker,
      "stroke-width": (1.5 * getSchStrokeSize(transform)).toString(),
      "stroke-linecap": "round",
    },
  }
}
