import { expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { gunzipSync } from "node:zlib"
import type { AnyCircuitElement, PcbBoard, PcbStackup } from "circuit-json"
import { parseSync } from "svgson"
import example from "../../examples/assets/six-layer-stackup.json"
import { convertCircuitJsonToPcbStackupSvg } from "../../lib"
import { getPcbStackupData as prepareStackup } from "../../lib"

const circuit = example as AnyCircuitElement[]
const board = circuit[0] as PcbBoard

test("six-layer physical stack with selected dielectric", async () => {
  const original = structuredClone(circuit)
  const svg = convertCircuitJsonToPcbStackupSvg(circuit, {
    title: "Six-layer controller · Layer stackup",
    selectedLayerIndex: 4,
    includeVersion: true,
  })
  await expect(svg).toMatchSvgSnapshot(import.meta.path, "physical-six-layer")
  expect(circuit).toEqual(original)
  const prepared = prepareStackup(circuit)
  expect(prepared.spans.map(({ kind, ids }) => [kind, ids.length])).toEqual([
    ["Through", 2],
    ["Blind", 1],
    ["Buried", 1],
    ["Blind", 1],
  ])
  expect(parseSync(svg).attributes["data-stackup-inferred"]).toBe("false")
  const bands = parseSync(svg)
    .children.filter((node) => node.attributes.class === "stackup-layer")
    .map(
      (node) =>
        node.children.find(
          (child) => child.attributes.class === "stackup-layer-band",
        )!,
    )
  for (let index = 1; index < bands.length; index++) {
    const previous = bands[index - 1]!.attributes
    expect(Number(bands[index]!.attributes.y)).toBeCloseTo(
      Number(previous.y) + Number(previous.height),
      4,
    )
  }
  const throughVia = parseSync(svg)
    .children.find((node) => node.attributes["data-via-kind"] === "through")!
    .children.find((node) => node.name === "rect")!.attributes
  const copperBands = bands.filter(
    (_, index) => prepared.layers[index]?.layer_type === "copper",
  )
  const top = copperBands[0]!.attributes
  const bottom = copperBands.at(-1)!.attributes
  expect(Number(throughVia.y)).toBe(Number(top.y))
  expect(Number(throughVia.y) + Number(throughVia.height)).toBeCloseTo(
    Number(bottom.y) + Number(bottom.height),
    4,
  )
})

test("Altium two-layer reference with continuous construction and total thickness", async () => {
  const reference: AnyCircuitElement[] = [
    { ...board, num_layers: 2, thickness: 0.4104 },
    {
      type: "pcb_stackup",
      pcb_stackup_id: "two_layer_reference",
      pcb_board_id: board.pcb_board_id,
      layers: [
        { layer_type: "soldermask", thickness: 0.0102 },
        { layer_type: "copper", layer: "top", thickness: 0.035 },
        { layer_type: "dielectric", thickness: 0.32, material_name: "FR-4" },
        { layer_type: "copper", layer: "bottom", thickness: 0.035 },
        { layer_type: "soldermask", thickness: 0.0102 },
      ],
    },
  ]
  const svg = convertCircuitJsonToPcbStackupSvg(reference, {
    title: "Two-layer board · Layer stackup",
  })
  await expect(svg).toMatchSvgSnapshot(import.meta.path, "altium-two-layer")
  const root = parseSync(svg)
  expect(
    root.children.find(
      (node) => node.attributes.class === "stackup-total-thickness",
    )!.children[0]?.value,
  ).toBe("0.4104")
  for (const group of root.children.filter(
    (node) => node.attributes.class === "stackup-layer",
  )) {
    const band = group.children.find(
      (node) => node.attributes.class === "stackup-layer-band",
    )!.attributes
    const leader = group.children.find(
      (node) => node.attributes.class === "stackup-layer-leader",
    )!.attributes
    const row = group.children.find(
      (node) => node.attributes.class === "stackup-layer-row",
    )!.attributes
    expect(Number(leader.y1)).toBeCloseTo(
      Number(band.y) + Number(band.height) / 2,
      4,
    )
    expect(Number(leader.y2)).toBeCloseTo(
      Number(row.y) + Number(row.height) / 2,
      4,
    )
  }
})

test("imperial units and selected buried via", async () => {
  const svg = convertCircuitJsonToPcbStackupSvg(circuit, {
    units: "mil",
    selectedViaId: "via_3",
    title: "Six-layer controller · Buried via",
  })
  await expect(svg).toMatchSvgSnapshot(import.meta.path, "imperial-buried-via")
  expect(svg).toContain("THICKNESS (mil)")
  expect(svg).toContain("63.78")
  expect(svg).toContain("17.91")
})

test("real six-layer AM3352 board with inferred construction and actual via spans", async () => {
  const actual: AnyCircuitElement[] = JSON.parse(
    gunzipSync(
      readFileSync(
        new URL("../assets/am3352-six-layer.circuit.json.gz", import.meta.url),
      ),
    ).toString(),
  )
  const prepared = prepareStackup(actual)
  const count = (kind: string) =>
    prepared.spans
      .filter((span) => span.kind === kind)
      .reduce((sum, span) => sum + span.ids.length, 0)
  expect(prepared.inferred).toBe(true)
  expect(prepared.copper.map((layer) => layer.layer)).toEqual([
    "top",
    "inner1",
    "inner2",
    "inner3",
    "inner4",
    "bottom",
  ])
  expect(count("Through")).toBe(541)
  expect(count("Blind")).toBe(288)
  expect(count("Buried")).toBe(106)
  const svg = convertCircuitJsonToPcbStackupSvg(actual, {
    title: "AM3352 · Six-layer board stackup",
  })
  await expect(svg).toMatchSvgSnapshot(import.meta.path, "am3352-six-layer")
  expect(svg).toContain(
    "Inferred construction; individual layer thicknesses are unknown.",
  )
  expect(svg).not.toContain("data-thickness-mm")
})

test("two-layer board without fabrication data or vias", async () => {
  const svg = convertCircuitJsonToPcbStackupSvg([{ ...board, num_layers: 2 }], {
    width: 900,
  })
  await expect(svg).toMatchSvgSnapshot(import.meta.path, "two-layer-inferred")
  expect(
    parseSync(svg).children.find(
      (node) => node.attributes.class === "stackup-total-thickness",
    )!.children[0]?.value,
  ).toBe("—")
})

test("selects only the requested board's stackup and vias in a panel", () => {
  const second: AnyCircuitElement[] = [
    {
      ...board,
      pcb_board_id: "second",
      subcircuit_id: "second_subcircuit",
      num_layers: 2,
    },
    {
      type: "pcb_via",
      pcb_via_id: "second_via",
      subcircuit_id: "second_subcircuit",
      x: 0,
      y: 0,
      outer_diameter: 0.6,
      hole_diameter: 0.3,
      layers: ["top", "bottom"],
    },
  ]
  const prepared = prepareStackup([...circuit, ...second], "second")
  expect(prepared.copper).toHaveLength(2)
  expect(prepared.inferred).toBe(true)
  expect(prepared.spans.map((span) => span.ids)).toEqual([["second_via"]])
  expect(
    parseSync(
      convertCircuitJsonToPcbStackupSvg([...circuit, ...second], {
        pcbBoardId: "second",
      }),
    ).attributes["data-pcb-board-id"],
  ).toBe("second")
})

test("drill bounds override connected layers; reversed legacy endpoints are normalized", () => {
  const via = circuit[2]!
  if (via.type !== "pcb_via") throw new Error("fixture via missing")
  const prepared = prepareStackup([
    board,
    {
      ...via,
      layers: ["inner1", "inner2"],
      topmost_drill_layer: "top",
      bottommost_drill_layer: "bottom",
    },
    {
      ...via,
      pcb_via_id: "legacy",
      layers: ["top", "inner1", "inner2", "inner3", "inner4", "bottom"],
      topmost_drill_layer: undefined,
      bottommost_drill_layer: undefined,
      from_layer: "inner2",
      to_layer: "inner1",
    },
    {
      ...via,
      pcb_via_id: "through",
      topmost_drill_layer: undefined,
      bottommost_drill_layer: undefined,
      layers: ["inner1", "inner2"],
      through_hole: true,
    },
  ])
  expect(
    prepared.spans.map(({ from, to, kind, ids }) => ({ from, to, kind, ids })),
  ).toEqual([
    { from: 0, to: 5, kind: "Through", ids: ["via_0", "through"] },
    { from: 1, to: 2, kind: "Buried", ids: ["legacy"] },
  ])
})

test("output dimensions preserve aspect ratio and fit a viewer viewport", async () => {
  const render = (options = {}) =>
    parseSync(convertCircuitJsonToPcbStackupSvg(circuit, options)).attributes
  const normal = render()
  const wide = render({ width: 2400 })
  expect(Number(wide.height)).toBeCloseTo(Number(normal.height) * 2, 4)
  const tall = render({ height: 500 })
  expect(Number(tall.width) / 500).toBeCloseTo(
    Number(normal.width) / Number(normal.height),
  )
  expect(render({ width: 1000, height: 800 })).toMatchObject({
    width: "1000",
    height: "800",
  })
  const embeddedSvg = convertCircuitJsonToPcbStackupSvg(circuit, {
    width: 960,
    height: 480,
    backgroundColor: "#ffffff",
    selectedViaId: "via_3",
  })
  await expect(embeddedSvg).toMatchSvgSnapshot(
    import.meta.path,
    "viewer-viewport",
  )
  const root = parseSync(embeddedSvg)
  expect(root.attributes).toMatchObject({
    class: "pcb-stackup-svg",
    width: "960",
    height: "480",
  })
  expect(root.attributes.viewBox).toBe(normal.viewBox)
  expect(
    root.children.find((node) => node.name === "rect")!.attributes.fill,
  ).toBe("#ffffff")
  expect(
    root.children.some((node) => node.children[0]?.value === "COPPER LAYERS"),
  ).toBe(false)
  for (const width of [0, -1, Number.NaN, Number.POSITIVE_INFINITY])
    expect(() => render({ width })).toThrow("positive and finite")
})

test("rejects missing boards, ambiguous or malformed physical stacks and invalid selections", () => {
  expect(() => convertCircuitJsonToPcbStackupSvg([])).toThrow("No PCB board")
  expect(() => prepareStackup(circuit, "missing")).toThrow("not found")
  expect(() => prepareStackup([...circuit, circuit[1]!])).toThrow(
    "Multiple stackups",
  )
  expect(() => prepareStackup([{ ...board, num_layers: 0 }])).toThrow(
    "positive integer",
  )
  const stackup = circuit[1] as PcbStackup
  expect(() => prepareStackup([board, { ...stackup, layers: [] }])).toThrow()
  expect(() =>
    prepareStackup([
      board,
      {
        ...stackup,
        layers: [{ layer_type: "copper", layer: "top", thickness: -1 }],
      },
    ]),
  ).toThrow()
  expect(() =>
    prepareStackup([
      board,
      {
        ...stackup,
        layers: [
          { layer_type: "copper", layer: "top", thickness: 0.035 },
          { layer_type: "copper", layer: "top", thickness: 0.035 },
        ],
      },
    ]),
  ).toThrow("distinct copper")
  const via = circuit[2]!
  if (via.type !== "pcb_via") throw new Error("fixture via missing")
  expect(() =>
    prepareStackup([board, { ...via, topmost_drill_layer: "inner8" }]),
  ).toThrow("Invalid layer span")
  expect(() =>
    convertCircuitJsonToPcbStackupSvg(circuit, { selectedLayerIndex: 99 }),
  ).toThrow("outside the stackup")
  expect(() =>
    convertCircuitJsonToPcbStackupSvg(circuit, { selectedViaId: "missing" }),
  ).toThrow("not found")
})

test("user text remains inert SVG text", () => {
  const title = '<script>alert("stackup")</script> ]]> ]]>'
  const svg = convertCircuitJsonToPcbStackupSvg(circuit, { title })
  const root = parseSync(svg)
  expect(root.children[0]?.children.map((node) => node.value).join("")).toBe(
    title,
  )
  const elementNames = (node: ReturnType<typeof parseSync>): string[] => [
    node.name,
    ...node.children.flatMap(elementNames),
  ]
  expect(elementNames(root)).not.toContain("script")
})
