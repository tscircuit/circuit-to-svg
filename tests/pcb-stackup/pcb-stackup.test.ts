import { expect, test } from "bun:test"
import {
  type AnyCircuitElement,
  type PcbBoard,
  type PcbStackup,
  type PcbVia,
  any_circuit_element,
} from "circuit-json"
import { parseSync } from "svgson"
import {
  convertCircuitJsonToPcbStackupSvg,
  getPcbStackupData as prepareStackup,
} from "../../lib"

// Small illustrative Circuit JSON; no CAD files or converters are needed.
const board: PcbBoard = {
  type: "pcb_board",
  pcb_board_id: "board",
  center: { x: 0, y: 0 },
  width: 40,
  height: 30,
  num_layers: 6,
  thickness: 1.6,
  material: "fr4",
}
const stackup: PcbStackup = {
  type: "pcb_stackup",
  pcb_stackup_id: "stackup",
  pcb_board_id: "board",
  layers: [
    { layer_type: "soldermask", thickness: 0.01 },
    { layer_type: "copper", layer: "top", thickness: 0.035 },
    {
      layer_type: "dielectric",
      dielectric_type: "prepreg",
      material_name: "FR-4",
      thickness: 0.16,
    },
    { layer_type: "copper", layer: "inner1", thickness: 0.035 },
    {
      layer_type: "dielectric",
      dielectric_type: "core",
      material_name: "FR-4",
      thickness: 0.455,
    },
    { layer_type: "copper", layer: "inner2", thickness: 0.035 },
    {
      layer_type: "dielectric",
      dielectric_type: "prepreg",
      material_name: "FR-4",
      thickness: 0.16,
    },
    { layer_type: "copper", layer: "inner3", thickness: 0.035 },
    {
      layer_type: "dielectric",
      dielectric_type: "core",
      material_name: "FR-4",
      thickness: 0.455,
    },
    { layer_type: "copper", layer: "inner4", thickness: 0.035 },
    {
      layer_type: "dielectric",
      dielectric_type: "prepreg",
      material_name: "FR-4",
      thickness: 0.16,
    },
    { layer_type: "copper", layer: "bottom", thickness: 0.035 },
    { layer_type: "soldermask", thickness: 0.01 },
  ],
}
const via: PcbVia = {
  type: "pcb_via",
  pcb_via_id: "via_0",
  x: 0,
  y: 0,
  outer_diameter: 0.6,
  hole_diameter: 0.3,
  layers: ["top", "bottom"],
  topmost_drill_layer: "top",
  bottommost_drill_layer: "bottom",
}
const circuit: AnyCircuitElement[] = [
  board,
  stackup,
  via,
  { ...via, pcb_via_id: "via_1", x: 1 },
  {
    ...via,
    pcb_via_id: "via_2",
    x: 2,
    layers: ["top", "inner1"],
    bottommost_drill_layer: "inner1",
  },
  {
    ...via,
    pcb_via_id: "via_3",
    x: 3,
    layers: ["inner1", "inner4"],
    topmost_drill_layer: "inner1",
    bottommost_drill_layer: "inner4",
  },
  {
    ...via,
    pcb_via_id: "via_4",
    x: 4,
    layers: ["inner4", "bottom"],
    topmost_drill_layer: "inner4",
  },
]
const twoLayerCircuit: AnyCircuitElement[] = [
  { ...board, num_layers: 2 },
  {
    ...stackup,
    layers: [
      { layer_type: "soldermask", thickness: 0.01 },
      { layer_type: "copper", layer: "top", thickness: 0.035 },
      {
        layer_type: "dielectric",
        dielectric_type: "core",
        material_name: "FR-4",
        thickness: 1.51,
      },
      { layer_type: "copper", layer: "bottom", thickness: 0.035 },
      { layer_type: "soldermask", thickness: 0.01 },
    ],
  },
  via,
]
const physicalViaId = via.pcb_via_id

test("simple Circuit JSON fixtures preserve every schema property", () => {
  for (const fixture of [circuit, twoLayerCircuit])
    for (const element of fixture)
      expect(any_circuit_element.parse(element)).toMatchObject(element)
})

test("six-layer physical stack with selected dielectric", async () => {
  const original = structuredClone(circuit)
  const svg = convertCircuitJsonToPcbStackupSvg(circuit, {
    title: "Six-layer PCB · Layer stackup",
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
  const groups = parseSync(svg).children.filter(
    (node) => node.attributes.class === "stackup-layer",
  )
  const bands = groups.map(
    (node) =>
      node.children.find(
        (child) => child.attributes.class === "stackup-layer-band",
      )!,
  )
  for (const [index, group] of groups.entries()) {
    const band = bands[index]!.attributes
    const row = group.children.find(
      (node) => node.attributes.class === "stackup-layer-row",
    )!.attributes
    const leader = group.children.find(
      (node) => node.attributes.class === "stackup-layer-leader",
    )!.attributes
    expect(Number(band.y) + Number(band.height) / 2).toBeCloseTo(
      Number(row.y) + Number(row.height) / 2,
      4,
    )
    expect(leader.y1).toBe(leader.y2)
  }
  expect(
    Number(bands.at(-1)!.attributes.y) +
      Number(bands.at(-1)!.attributes.height) -
      Number(bands[0]!.attributes.y),
  ).toBeGreaterThan(Number(bands[0]!.attributes.width))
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

test("two-layer construction and total thickness", async () => {
  const svg = convertCircuitJsonToPcbStackupSvg(twoLayerCircuit, {
    title: "Two-layer PCB · Layer stackup",
  })
  await expect(svg).toMatchSvgSnapshot(import.meta.path, "physical-two-layer")
  const root = parseSync(svg)
  expect(
    root.children.find(
      (node) => node.attributes.class === "stackup-total-thickness",
    )!.children[0]?.value,
  ).toBe("1.6000")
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
    expect(leader.y1).toBe(leader.y2)
  }
})

test("imperial units with selected through vias", async () => {
  const svg = convertCircuitJsonToPcbStackupSvg(circuit, {
    units: "mil",
    selectedViaId: physicalViaId,
    title: "Six-layer PCB · Through vias",
  })
  await expect(svg).toMatchSvgSnapshot(import.meta.path, "imperial-through-via")
  expect(svg).toContain("Thk (mil)")
  expect(svg).toContain("63.78")
  expect(svg).toContain("17.91")
})

test("six-layer board with physical construction withheld", async () => {
  const actual = circuit.filter((element) => element.type !== "pcb_stackup")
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
  expect(count("Through")).toBe(2)
  expect(count("Blind")).toBe(2)
  expect(count("Buried")).toBe(1)
  const svg = convertCircuitJsonToPcbStackupSvg(actual, {
    title: "Six-layer PCB · Inferred layer order",
  })
  await expect(svg).toMatchSvgSnapshot(import.meta.path, "inferred-six-layer")
  expect(svg).toContain(
    "Inferred construction; individual layer thicknesses are unknown.",
  )
  expect(svg).not.toContain("data-thickness-mm")
})

test("two-layer board with physical construction withheld", async () => {
  const svg = convertCircuitJsonToPcbStackupSvg(
    twoLayerCircuit.filter((element) => element.type !== "pcb_stackup"),
    {
      width: 900,
    },
  )
  await expect(svg).toMatchSvgSnapshot(import.meta.path, "inferred-two-layer")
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
  // Include through, blind, buried, and reversed legacy spans.
  expect(
    prepareStackup(circuit).spans.map(({ kind, ids }) => [kind, ids.length]),
  ).toEqual([
    ["Through", 2],
    ["Blind", 1],
    ["Buried", 1],
    ["Blind", 1],
  ])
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
    selectedViaId: physicalViaId,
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
