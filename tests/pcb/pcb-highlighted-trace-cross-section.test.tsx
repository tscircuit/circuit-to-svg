import { expect, test } from "bun:test"
import { convertCircuitJsonToPcbSvg } from "lib"
import { parseSync } from "svgson"
import {
  TWO_CHANNEL_SVG_SIZE,
  createCrossSectionOfFirstChannelSpan,
  getChannelPcbTrace,
  renderTwoChannelBoard,
} from "./signal-integrity/two-channel-board.fixture"

test("the highlighted cross-section span and cut mark draw over the channel", async () => {
  const board = await renderTwoChannelBoard()
  const crossSection = createCrossSectionOfFirstChannelSpan(board)
  const circuitJson = [...board, crossSection]
  const svg = convertCircuitJsonToPcbSvg(circuitJson, {
    ...TWO_CHANNEL_SVG_SIZE,
    highlightedPcbTraceIds: [getChannelPcbTrace(board, "DQ0").pcb_trace_id],
    highlightedSimulationPcbTraceCrossSectionId:
      crossSection.simulation_pcb_trace_cross_section_id,
  })

  const objects = parseSync(svg).children
  const marks = objects.filter(
    ({ attributes }) =>
      attributes["data-type"] === "simulation_pcb_trace_cross_section",
  )
  expect(marks).toHaveLength(2)
  const lastTrace = objects.findLastIndex(
    ({ attributes }) => attributes["data-type"] === "pcb_trace",
  )
  expect(objects.indexOf(marks[0]!)).toBeGreaterThan(lastTrace)

  await expect(svg).toMatchSvgSnapshot(import.meta.path)
})

test("the cross-section is hidden when its layer is not shown", async () => {
  const board = await renderTwoChannelBoard()
  const crossSection = createCrossSectionOfFirstChannelSpan(board)
  const svg = convertCircuitJsonToPcbSvg([...board, crossSection], {
    layer: "bottom",
    highlightedSimulationPcbTraceCrossSectionId:
      crossSection.simulation_pcb_trace_cross_section_id,
  })
  expect(svg).not.toContain('data-type="simulation_pcb_trace_cross_section"')
})

test("an unknown highlighted cross-section id throws", async () => {
  const board = await renderTwoChannelBoard()
  expect(() =>
    convertCircuitJsonToPcbSvg(board, {
      highlightedSimulationPcbTraceCrossSectionId: "cross_section_missing",
    }),
  ).toThrow(
    "highlightedSimulationPcbTraceCrossSectionId: no simulation_pcb_trace_cross_section with simulation_pcb_trace_cross_section_id 'cross_section_missing'",
  )
})
