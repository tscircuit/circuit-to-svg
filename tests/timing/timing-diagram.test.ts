import { expect, test } from "bun:test"
import { any_circuit_element, timing_diagram } from "circuit-json"
import { convertCircuitJsonToTimingDiagramSvg } from "lib"
import { parseSync, type INode } from "svgson"
import powerUp from "../fixtures/timing-diagram-example.json"

const power = powerUp.map((record) => any_circuit_element.parse(record))
const bus = timing_diagram.parse({
  type: "timing_diagram",
  timing_diagram_id: "timing_diagram_bus",
  title: "Bus turnaround",
  duration_ms: "200ns",
  signals: [
    {
      kind: "digital",
      name: "CLK",
      points: [
        { time_ms: 0, value: 0 },
        { time_ms: "25ns", value: 1 },
        { time_ms: "50ns", value: 0 },
        { time_ms: "75ns", value: 1 },
        { time_ms: "100ns", value: 0 },
        { time_ms: "125ns", value: 1 },
        { time_ms: "150ns", value: 0 },
        { time_ms: "175ns", value: 1 },
        { time_ms: "200ns", value: 0 },
      ],
    },
    {
      kind: "bus",
      name: "DATA",
      points: [
        { time_ms: 0, value: "Idle" },
        { time_ms: "50ns", value: "0xA5" },
        { time_ms: "100ns", value: "Read" },
        { time_ms: "150ns", value: "0x39" },
      ],
    },
    {
      kind: "digital",
      name: "DQ",
      points: [
        { time_ms: 0, value: "z" },
        { time_ms: "45ns", value: "x" },
        { time_ms: "75ns", value: 1 },
        { time_ms: "125ns", value: 0 },
        { time_ms: "150ns", value: "z" },
      ],
    },
  ],
})

function nodes(node: INode): INode[] {
  return [node, ...node.children.flatMap(nodes)]
}

test("power-up diagram aligns digital transitions, analog samples and interval endpoints", async () => {
  const svg = convertCircuitJsonToTimingDiagramSvg(power)
  await expect(svg).toMatchSvgSnapshot(import.meta.path, "power-up")
  const all = nodes(parseSync(svg))
  // A 5 ms axis is 540 units wide. At 1.5 and 3.5 ms the ramp meets the interval guides.
  const analog = all.find((node) => node.attributes.class === "timing-analog")!
  expect(analog.attributes.d).toBe("M0 28 L162 28 L378 0 H540")
  const guides = all.filter(
    (node) => node.attributes["stroke-dasharray"] === "4 4",
  )
  expect(guides.map((node) => node.attributes.x1)).toContain("162")
  expect(guides.map((node) => node.attributes.x1)).toContain("378")
  const intervalRows = all.filter(
    (node) => node.attributes.class === "timing-interval",
  )
  expect(
    new Set(intervalRows.map((node) => node.attributes.transform)).size,
  ).toBeGreaterThan(1)
})

test("independent bus and four-state data share a nanosecond axis", async () => {
  const svg = convertCircuitJsonToTimingDiagramSvg([...power, bus], {
    timingDiagramId: bus.timing_diagram_id,
  })
  await expect(svg).toMatchSvgSnapshot(import.meta.path, "bus-turnaround")
  expect(svg).toContain("Time (ns)")
  expect(svg).toContain("0xA5")
  expect(svg).toContain("timing-high-impedance")
  expect(svg).toContain("timing-unknown")
  expect(convertCircuitJsonToTimingDiagramSvg([...power, bus])).toBe(
    convertCircuitJsonToTimingDiagramSvg(power),
  )
})

test("an uncalibrated sequence uses a relative axis and compact lanes", async () => {
  const svg = convertCircuitJsonToTimingDiagramSvg([bus], {
    timeAxis: "relative",
    rowGap: 12,
  })
  await expect(svg).toMatchSvgSnapshot(import.meta.path, "relative-time")
  const all = nodes(parseSync(svg))
  const labels = all
    .filter((node) => node.name === "text")
    .map((node) => node.children[0]?.value)
  expect(labels).toContain("Relative time (%)")
  expect(labels).toContain("100")
  expect(labels).not.toContain("Time (ns)")
  const lanes = all.filter((node) => node.attributes["data-signal"])
  expect(lanes[1]!.attributes.transform).toBe("translate(0 98)")
})

test("taller analog lanes retain the shared time scale and voltage range", async () => {
  const svg = convertCircuitJsonToTimingDiagramSvg(power, { signalHeight: 72 })
  await expect(svg).toMatchSvgSnapshot(import.meta.path, "analog-detail")
  const analog = nodes(parseSync(svg)).find(
    (node) => node.attributes.class === "timing-analog",
  )!
  expect(analog.attributes.d).toBe("M0 72 L162 72 L378 0 H540")
})

test("flat analog signals, long source labels, and brief bus values remain legible", () => {
  const item = timing_diagram.parse({
    type: "timing_diagram",
    duration_ms: 1,
    signals: [
      {
        kind: "analog",
        name: "Reference & bias",
        unit: "V",
        points: [{ time_ms: 0, value: -2 }],
      },
      {
        kind: "bus",
        name: "Bus",
        points: [
          { time_ms: 0, value: "Brief & value ]]>" },
          { time_ms: 0.00001, value: "Idle" },
        ],
      },
    ],
  })
  const svg = convertCircuitJsonToTimingDiagramSvg([item], { width: 330 })
  const root = parseSync(svg)
  expect(root.attributes.width).toBe("330")
  expect(svg).toContain("-2 V")
  expect(svg).toContain("M0 14 H540")
  const brief = nodes(root).find(
    (item) => item.attributes.class === "timing-bus-value",
  )!
  expect(brief.children.map((it) => it.name)).toEqual(["title", "path"])
  expect(svg).toContain("Reference &amp; bias")
})

test("reports unavailable diagrams and invalid sizes", () => {
  expect(() => convertCircuitJsonToTimingDiagramSvg([])).toThrow(
    "No timing diagram",
  )
  expect(() =>
    convertCircuitJsonToTimingDiagramSvg(power, { timingDiagramId: "other" }),
  ).toThrow("other")
  for (const width of [0, -1, Infinity, NaN]) {
    expect(() =>
      convertCircuitJsonToTimingDiagramSvg(power, { width }),
    ).toThrow("width")
  }
  for (const signalHeight of [0, -1, Infinity, NaN]) {
    expect(() =>
      convertCircuitJsonToTimingDiagramSvg(power, { signalHeight }),
    ).toThrow("signal height")
  }
  for (const rowGap of [-1, Infinity, NaN]) {
    expect(() =>
      convertCircuitJsonToTimingDiagramSvg(power, { rowGap }),
    ).toThrow("row gap")
  }
})
