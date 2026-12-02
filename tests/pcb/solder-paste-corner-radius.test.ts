import { expect, test } from "bun:test"
import type { AnyCircuitElement } from "circuit-json"
import {
  convertCircuitJsonToPcbSvg,
  convertCircuitJsonToSolderPasteMask,
} from "lib"

const PAD_CORNER_RADIUS = 0.4
const PASTE_CORNER_RADIUS = 0.28

// Paste under rounded pads carries corner_radius, so it should be drawn with
// rounded corners like the pads around it.
const circuitJson: AnyCircuitElement[] = [
  {
    type: "pcb_board",
    pcb_board_id: "board0",
    center: { x: 0, y: 0 },
    width: 10,
    height: 6,
    num_layers: 2,
    material: "fr4",
    thickness: 1.6,
  },
  {
    type: "pcb_smtpad",
    pcb_smtpad_id: "pad_rect",
    pcb_component_id: "component0",
    layer: "top",
    shape: "rect",
    x: -2.5,
    y: 0,
    width: 2,
    height: 1.5,
    corner_radius: PAD_CORNER_RADIUS,
  },
  {
    type: "pcb_solder_paste",
    pcb_solder_paste_id: "paste_rect",
    pcb_smtpad_id: "pad_rect",
    pcb_component_id: "component0",
    layer: "top",
    shape: "rect",
    x: -2.5,
    y: 0,
    width: 1.4,
    height: 1.05,
    corner_radius: PASTE_CORNER_RADIUS,
  },
  {
    type: "pcb_smtpad",
    pcb_smtpad_id: "pad_rotated_rect",
    pcb_component_id: "component0",
    layer: "top",
    shape: "rotated_rect",
    x: 2.5,
    y: 0,
    width: 2,
    height: 1.5,
    corner_radius: PAD_CORNER_RADIUS,
    ccw_rotation: 30,
  },
  {
    type: "pcb_solder_paste",
    pcb_solder_paste_id: "paste_rotated_rect",
    pcb_smtpad_id: "pad_rotated_rect",
    pcb_component_id: "component0",
    layer: "top",
    shape: "rotated_rect",
    x: 2.5,
    y: 0,
    width: 1.4,
    height: 1.05,
    corner_radius: PASTE_CORNER_RADIUS,
    ccw_rotation: 30,
  },
  {
    type: "pcb_note_text",
    pcb_note_text_id: "title",
    font: "tscircuit2024",
    font_size: 0.25,
    text: "EXPECTED: gray paste is rounded like its red pad",
    anchor_position: { x: 0, y: 2.4 },
    anchor_alignment: "center",
    layer: "top",
  },
  {
    type: "pcb_note_text",
    pcb_note_text_id: "rect_label",
    font: "tscircuit2024",
    font_size: 0.2,
    text: "rect: pad r=0.4 paste r=0.28",
    anchor_position: { x: -2.5, y: -1.4 },
    anchor_alignment: "center",
    layer: "top",
  },
  {
    type: "pcb_note_text",
    pcb_note_text_id: "rotated_rect_label",
    font: "tscircuit2024",
    font_size: 0.2,
    text: "rotated_rect 30deg: pad r=0.4 paste r=0.28",
    anchor_position: { x: 2.5, y: -1.4 },
    anchor_alignment: "center",
    layer: "top",
  },
]

test("rect and rotated_rect solder paste draw their corner radius", () => {
  const pcbSvg = convertCircuitJsonToPcbSvg(circuitJson, {
    layer: "top",
    showSolderPaste: true,
  })
  const stencilSvg = convertCircuitJsonToSolderPasteMask(circuitJson, {
    layer: "top",
  })

  expect(pcbSvg).toMatchSvgSnapshot(
    import.meta.path,
    "solder-paste-corner-radius-pcb",
  )
  expect(stencilSvg).toMatchSvgSnapshot(
    import.meta.path,
    "solder-paste-corner-radius-stencil",
  )
})
