import { Resvg } from "@resvg/resvg-js"
import { expect, test } from "bun:test"
import { convertCircuitJsonToPcbSvg } from "lib"
import { getTestFixture } from "tests/fixtures/get-test-fixture"

test("draw subpixel wires on both axes and a standalone zero-length wire", async () => {
  const { circuit } = getTestFixture()
  circuit.add(
    <board width={18} height={18}>
      <pcbtrace
        route={[
          { route_type: "wire", x: -6, y: 0, width: 0.1, layer: "top" },
          { route_type: "wire", x: 0, y: 0, width: 0.1, layer: "top" },
          { route_type: "wire", x: 0, y: 6, width: 0.1, layer: "top" },
        ]}
      />
      <pcbtrace
        route={[
          { route_type: "wire", x: 5, y: -5, width: 1, layer: "top" },
          { route_type: "wire", x: 5, y: -5, width: 1, layer: "top" },
        ]}
      />
    </board>,
  )
  await circuit.renderUntilSettled()
  const svg = convertCircuitJsonToPcbSvg(circuit.getCircuitJson(), {
    width: 120,
    height: 120,
    viewport: { minX: -10, minY: -10, maxX: 10, maxY: 10 },
    showSolderMask: false,
    includeVersion: false,
  })
  const { pixels, width } = new Resvg(svg).render()
  const red = (x: number, y: number) => pixels[4 * (y * width + x)]!
  const background = red(40, 40)
  expect(Math.max(red(40, 59), red(40, 60))).toBeGreaterThan(background)
  expect(Math.max(red(59, 40), red(60, 40))).toBeGreaterThan(background)
  expect(red(90, 90)).toBeGreaterThan(background)
  await expect(svg).toMatchSvgSnapshot(import.meta.path)
})
