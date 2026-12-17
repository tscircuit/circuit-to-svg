import { expect, test } from "bun:test"
import { convertCircuitJsonToPcbSvg } from "lib"
import { parseSync } from "svgson"
import {
  TWO_CHANNEL_SVG_SIZE,
  getChannelPcbTrace,
  renderTwoChannelBoard,
} from "./signal-integrity/two-channel-board.fixture"

test("highlighted pcb traces get a halo under their copper", async () => {
  const circuitJson = await renderTwoChannelBoard()
  const dq0 = getChannelPcbTrace(circuitJson, "DQ0")
  const svg = convertCircuitJsonToPcbSvg(circuitJson, {
    ...TWO_CHANNEL_SVG_SIZE,
    highlightedPcbTraceIds: [dq0.pcb_trace_id],
  })

  const objects = parseSync(svg).children
  const halos = objects.filter(
    ({ attributes }) => attributes["data-type"] === "pcb_trace_highlight",
  )
  expect(halos).toHaveLength(3)
  for (const { attributes } of halos) {
    expect(attributes["data-pcb-trace-id"]).toBe(dq0.pcb_trace_id)
  }
  const lastHalo = objects.findLastIndex(
    ({ attributes }) => attributes["data-type"] === "pcb_trace_highlight",
  )
  const firstTrace = objects.findIndex(
    ({ attributes }) => attributes["data-type"] === "pcb_trace",
  )
  expect(lastHalo).toBeLessThan(firstTrace)

  await expect(svg).toMatchSvgSnapshot(import.meta.path)
})

test("an unknown highlighted pcb_trace_id throws", async () => {
  const circuitJson = await renderTwoChannelBoard()
  expect(() =>
    convertCircuitJsonToPcbSvg(circuitJson, {
      highlightedPcbTraceIds: ["pcb_trace_missing"],
    }),
  ).toThrow(
    "highlightedPcbTraceIds: no pcb_trace with pcb_trace_id 'pcb_trace_missing'",
  )
})
