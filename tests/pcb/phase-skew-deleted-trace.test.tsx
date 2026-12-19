import { expect, test } from "bun:test"
import { parseSync } from "svgson"
import {
  isPhaseSkewStroke,
  renderDifferentialPair,
  renderPhaseSkewSvg,
} from "./phase-skew/differential-pair.fixture"

test("a deleted trace does not leave a phase skew stroke behind", async () => {
  const scene = await renderDifferentialPair({})
  const pair = scene.find(
    (element) => element.type === "pcb_differential_pair_phase_skew",
  )
  if (!pair) throw new Error("Missing phase skew fixture")

  // Keep the measurements, as can happen between an edit and reanalysis.
  const edited = scene.filter(
    (element) =>
      element.type !== "pcb_trace" ||
      element.pcb_trace_id !== pair.negative_trace.pcb_trace_id,
  )
  const svg = renderPhaseSkewSvg(edited)
  const objects = parseSync(svg).children
  const copper = objects.filter(
    ({ attributes }) => attributes["data-type"] === "pcb_trace",
  )
  const overlay = objects.filter(isPhaseSkewStroke)
  expect(copper).toHaveLength(1)
  expect(overlay.map(({ attributes }) => attributes.d)).toEqual([
    copper[0]!.attributes.d,
  ])
  await expect(svg).toMatchSvgSnapshot(import.meta.path)
})
