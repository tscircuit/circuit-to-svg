import { expect, test } from "bun:test"
import { Circuit } from "@tscircuit/core"
import { convertCircuitJsonToPcbSvg } from "lib"

test("copper capitals have the requested height and multiline left alignment", async () => {
  const circuit = new Circuit()
  circuit.add(
    <board width={14} height={6}>
      <coppertext
        text={"HHHH\nH"}
        fontSize={1}
        pcbX={-6}
        anchorAlignment="center_left"
      />
      <coppertext
        text={"Rev.\n2"}
        fontSize={1}
        pcbX={6}
        anchorAlignment="center_right"
        knockout
      />
    </board>,
  )
  await circuit.renderUntilSettled()
  const svg = convertCircuitJsonToPcbSvg(circuit.getCircuitJson())
  const path = svg.match(/<path [^>]*class="pcb-copper-text [^>]+>/)?.[0]
  const moves = [
    ...(path ?? "").matchAll(/M([\d.e+-]+) ([\d.e+-]+)L[\d.e+-]+ ([\d.e+-]+)/g),
  ]
  expect(moves.length).toBeGreaterThan(0)
  const stroke = Number(path?.match(/stroke-width="([^"]+)"/)?.[1])
  const height = Math.abs(Number(moves[0]![2]) - Number(moves[0]![3]))
  expect(height + stroke).toBeCloseTo(1)
  expect(Number(moves.at(-3)![1])).toBeCloseTo(Number(moves[0]![1]))
  expect(svg).toMatchSvgSnapshot(import.meta.path)
})
