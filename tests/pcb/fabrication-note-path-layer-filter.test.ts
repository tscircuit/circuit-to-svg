import { expect, test } from "bun:test"
import type { CircuitJson } from "circuit-json"
import { convertCircuitJsonToPcbSvg } from "lib"

const board: CircuitJson = [
  {
    type: "pcb_board",
    pcb_board_id: "board",
    center: { x: 0, y: 0 },
    width: 20,
    height: 20,
    thickness: 1.6,
    num_layers: 2,
    material: "fr4",
  },
]

test("pcb_fabrication_note_path respects layer filter", () => {
  const circuit: CircuitJson = [
    ...board,
    {
      type: "pcb_fabrication_note_path",
      pcb_fabrication_note_path_id: "fab_path_top",
      layer: "top",
      route: [
        { x: -5, y: 2 },
        { x: 5, y: 2 },
      ],
      stroke_width: 0.4,
    },
    {
      type: "pcb_fabrication_note_path",
      pcb_fabrication_note_path_id: "fab_path_bottom",
      layer: "bottom",
      route: [
        { x: -5, y: -2 },
        { x: 5, y: -2 },
      ],
      stroke_width: 0.4,
    },
  ]

  const topSvg = convertCircuitJsonToPcbSvg(circuit, {
    layer: "top",
    includeVersion: false,
  })
  expect(topSvg).toContain('data-pcb-fabrication-note-path-id="fab_path_top"')
  expect(topSvg).not.toContain(
    'data-pcb-fabrication-note-path-id="fab_path_bottom"',
  )

  const bottomSvg = convertCircuitJsonToPcbSvg(circuit, {
    layer: "bottom",
    includeVersion: false,
  })
  expect(bottomSvg).toContain(
    'data-pcb-fabrication-note-path-id="fab_path_bottom"',
  )
  expect(bottomSvg).not.toContain(
    'data-pcb-fabrication-note-path-id="fab_path_top"',
  )
})

test("hidden pcb notes do not expand SVG bounds when showPcbNotes is false", () => {
  const outsideNotes: CircuitJson = [
    {
      type: "pcb_note_text",
      pcb_note_text_id: "outside_note_text",
      layer: "top",
      text: "OUTSIDE",
      font: "tscircuit2024",
      font_size: 2,
      anchor_position: { x: 100, y: 100 },
      anchor_alignment: "center",
    },
    {
      type: "pcb_note_rect",
      pcb_note_rect_id: "outside_note_rect",
      layer: "top",
      center: { x: -100, y: -100 },
      width: 10,
      height: 10,
      stroke_width: 0.2,
    },
    {
      type: "pcb_note_line",
      pcb_note_line_id: "outside_note_line",
      layer: "top",
      x1: 80,
      y1: -80,
      x2: 90,
      y2: -80,
      stroke_width: 0.2,
    },
    {
      type: "pcb_note_path",
      pcb_note_path_id: "outside_note_path",
      layer: "top",
      route: [
        { x: -80, y: 80 },
        { x: -70, y: 90 },
      ],
      stroke_width: 0.2,
    },
    {
      type: "pcb_note_dimension",
      pcb_note_dimension_id: "outside_note_dim",
      layer: "top",
      from: { x: 50, y: 50 },
      to: { x: 60, y: 50 },
      font: "tscircuit2024",
      font_size: 1,
      arrow_size: 0.5,
    },
  ]

  const options = { includeVersion: false, matchBoardAspectRatio: true }
  const baseline = convertCircuitJsonToPcbSvg(board, options)
  const circuit: CircuitJson = [...board, ...outsideNotes]

  expect(convertCircuitJsonToPcbSvg(circuit, options)).not.toBe(baseline)
  expect(
    convertCircuitJsonToPcbSvg(circuit, {
      ...options,
      showPcbNotes: false,
    }),
  ).toBe(baseline)
})
