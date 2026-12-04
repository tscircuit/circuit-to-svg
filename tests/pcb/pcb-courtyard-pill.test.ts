import { test, expect } from "bun:test"
import { convertCircuitJsonToPcbSvg } from "lib"

const circuit: any = [
  {
    type: "pcb_board",
    pcb_board_id: "board0",
    center: { x: 0, y: 0 },
    width: 10,
    height: 10,
  },
  {
    type: "pcb_courtyard_pill",
    pcb_courtyard_pill_id: "courtyard_pill_top",
    pcb_component_id: "component0",
    center: { x: -2, y: 0 },
    width: 5,
    height: 2,
    radius: 1,
    layer: "top",
  },
  {
    type: "pcb_courtyard_pill",
    pcb_courtyard_pill_id: "courtyard_pill_bottom",
    pcb_component_id: "component1",
    center: { x: 2, y: 1.5 },
    width: 2,
    height: 4,
    radius: 1,
    layer: "bottom",
  },
]

test("pcb courtyard pill", () => {
  const svg = convertCircuitJsonToPcbSvg(circuit, { showCourtyards: true })
  expect(svg).toMatchSvgSnapshot(import.meta.path)
})
