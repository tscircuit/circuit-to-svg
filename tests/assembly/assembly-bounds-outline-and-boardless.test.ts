import { expect, test } from "bun:test"
import type { AnyCircuitElement } from "circuit-json"
import { convertCircuitJsonToAssemblySvg } from "lib/assembly/convert-circuit-json-to-assembly-svg"

test("assembly svg does not emit NaN geometry when input has no pcb_board", () => {
  const emptySvg = convertCircuitJsonToAssemblySvg([])
  expect(emptySvg).not.toContain("NaN")
  expect(emptySvg).not.toContain("Infinity")
  expect(emptySvg).not.toContain('class="assembly-boundary"')
  expect(emptySvg).toContain("<svg")

  const componentOnly: AnyCircuitElement[] = [
    {
      type: "pcb_hole",
      pcb_hole_id: "hole_1",
      hole_shape: "circle",
      hole_diameter: 1,
      x: 0,
      y: 0,
    },
  ]
  const boardlessSvg = convertCircuitJsonToAssemblySvg(componentOnly)
  expect(boardlessSvg).not.toContain("NaN")
  expect(boardlessSvg).not.toContain("Infinity")
  expect(boardlessSvg).toContain("<circle")
})

test("assembly svg fits polygonal pcb_board.outline bounds within the viewport", () => {
  const circuitJson: AnyCircuitElement[] = [
    {
      type: "pcb_board",
      pcb_board_id: "board_outline",
      center: { x: 0, y: 0 },
      width: 2,
      height: 2,
      thickness: 1.6,
      num_layers: 2,
      material: "fr4",
      outline: [
        { x: -10, y: -10 },
        { x: 10, y: -10 },
        { x: 10, y: 10 },
        { x: -10, y: 10 },
      ],
    },
  ]

  const svg = convertCircuitJsonToAssemblySvg(circuitJson, {
    width: 800,
    height: 600,
  })
  expect(svg).not.toContain("NaN")

  // Verify the polygonal board path stays strictly inside the 800x600 SVG viewport
  const pathMatch = svg.match(/<path class="pcb-board" d="([^"]+)"/)
  expect(pathMatch).not.toBeNull()
  const nums = pathMatch![1]!.match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? []
  expect(nums.length).toBeGreaterThanOrEqual(8)
  for (let i = 0; i < nums.length; i += 2) {
    const x = nums[i]!
    const y = nums[i + 1]!
    expect(x).toBeGreaterThanOrEqual(0)
    expect(x).toBeLessThanOrEqual(800)
    expect(y).toBeGreaterThanOrEqual(0)
    expect(y).toBeLessThanOrEqual(600)
  }
})
