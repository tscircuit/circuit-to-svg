import { expect, test } from "bun:test"
import type { AnyCircuitElement } from "circuit-json"
import { convertCircuitJsonToPcbSvg } from "lib/index"
import { getElementPosition } from "lib/pcb/create-svg-objects-from-pcb-rats-nest/get-element-position"

test("resolves polygon smtpad and pcb_port positions for rats-nest lines", () => {
  const endpoints: AnyCircuitElement[] = [0, 5].flatMap((centerX, idx) => {
    const num = idx + 1
    return [
      {
        type: "source_port",
        source_port_id: `sp_${num}`,
        name: `p${num}`,
      },
      {
        type: "pcb_port",
        pcb_port_id: `pp_${num}`,
        source_port_id: `sp_${num}`,
        x: centerX,
        y: 0,
        layers: ["top"],
      },
      {
        type: "pcb_smtpad",
        pcb_smtpad_id: `pad_${num}`,
        pcb_port_id: `pp_${num}`,
        layer: "top",
        shape: "polygon",
        points: [
          { x: centerX - 0.5, y: -0.5 },
          { x: centerX + 0.5, y: -0.5 },
          { x: centerX + 0.5, y: 0.5 },
          { x: centerX - 0.5, y: 0.5 },
        ],
      },
    ]
  })

  const circuitJson: AnyCircuitElement[] = [
    ...endpoints,
    {
      type: "source_trace",
      source_trace_id: "st_1",
      connected_source_port_ids: ["sp_1", "sp_2"],
      connected_source_net_ids: [],
    },
  ]

  expect(getElementPosition("pad_2", circuitJson)).toEqual({ x: 5, y: 0 })
  expect(getElementPosition("pp_1", circuitJson)).toEqual({ x: 0, y: 0 })

  const svg = convertCircuitJsonToPcbSvg(circuitJson, {
    shouldDrawRatsNest: true,
  })
  expect(svg).toContain('data-type="pcb_rats_nest"')
})
