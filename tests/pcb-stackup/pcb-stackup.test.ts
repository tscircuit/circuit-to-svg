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
  type PcbStackupSvgOptions,
} from "../../lib"
import * as circuitToSvg from "../../lib"
import { createStackupDrawingObjects } from "../../lib/pcb/stackup/create-stackup-drawing-objects"
import { inferStackupFromCircuitJson } from "../../lib/pcb/stackup/infer-stackup-from-circuit-json"
// Small illustrative Circuit JSON; no CAD files or converters are needed.
const pcbBoard: PcbBoard = {
  type: "pcb_board",
  pcb_board_id: "board",
  center: { x: 0, y: 0 },
  width: 40,
  height: 30,
  num_layers: 6,
  thickness: 1.6,
  material: "fr4",
}
const pcbStackup: PcbStackup = {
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
const pcbVia: PcbVia = {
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
const circuitJson: AnyCircuitElement[] = [
  pcbBoard,
  pcbStackup,
  pcbVia,
  { ...pcbVia, pcb_via_id: "via_1", x: 1 },
  {
    ...pcbVia,
    pcb_via_id: "via_2",
    x: 2,
    layers: ["top", "inner1"],
    bottommost_drill_layer: "inner1",
  },
  {
    ...pcbVia,
    pcb_via_id: "via_3",
    x: 3,
    layers: ["inner1", "inner4"],
    topmost_drill_layer: "inner1",
    bottommost_drill_layer: "inner4",
  },
  {
    ...pcbVia,
    pcb_via_id: "via_4",
    x: 4,
    layers: ["inner4", "bottom"],
    topmost_drill_layer: "inner4",
  },
]
const twoLayerCircuitJson: AnyCircuitElement[] = [
  { ...pcbBoard, num_layers: 2 },
  {
    ...pcbStackup,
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
  pcbVia,
]
const selectedPcbViaId = pcbVia.pcb_via_id
function getStackupSvgAttributes(options: PcbStackupSvgOptions = {}) {
  return parseSync(convertCircuitJsonToPcbStackupSvg(circuitJson, options))
    .attributes
}
function getSvgElementNames(svgObject: ReturnType<typeof parseSync>): string[] {
  return [svgObject.name, ...svgObject.children.flatMap(getSvgElementNames)]
}
test("simple Circuit JSON fixtures preserve every schema property", () => {
  for (const fixture of [circuitJson, twoLayerCircuitJson])
    for (const element of fixture)
      expect(any_circuit_element.parse(element)).toMatchObject(element)
})

test("six-layer physical stack with selected dielectric", async () => {
  const original = structuredClone(circuitJson)
  const svg = convertCircuitJsonToPcbStackupSvg(circuitJson, {
    title: "Six-layer PCB · Layer stackup",
    selectedLayerIndex: 4,
    includeVersion: true,
  })
  await expect(svg).toMatchSvgSnapshot(import.meta.path, "physical-six-layer")
  expect(circuitJson).toEqual(original)
  const stackupDrawingObjects = createStackupDrawingObjects(circuitJson)
  expect(stackupDrawingObjects.pcb_stackup_id).toBe(pcbStackup.pcb_stackup_id)
  expect(
    stackupDrawingObjects.viaSpans.map(({ viaType, pcb_via_ids }) => [
      viaType,
      pcb_via_ids.length,
    ]),
  ).toEqual([
    ["through", 2],
    ["blind", 1],
    ["buried", 1],
    ["blind", 1],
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
    (_, index) =>
      stackupDrawingObjects.stackupLayers[index]?.layer_type === "copper",
  )
  const top = copperBands[0]!.attributes
  const bottom = copperBands.at(-1)!.attributes
  expect(Number(throughVia.y)).toBe(Number(top.y))
  expect(Number(throughVia.y) + Number(throughVia.height)).toBeCloseTo(
    Number(bottom.y) + Number(bottom.height),
    4,
  )
  const viaBarrels = parseSync(svg)
    .children.filter((node) => node.attributes.class === "stackup-via-span")
    .map(
      (node) =>
        node.children.find((child) => child.name === "rect")!.attributes,
    )
  for (const group of groups.filter(
    (node) => node.attributes["data-layer-type"] === "copper",
  )) {
    const band = group.children.find(
      (node) => node.attributes.class === "stackup-layer-band",
    )!.attributes
    const copperPads = group.children
      .find((node) => node.attributes.class === "stackup-copper-profile")!
      .children.filter((node) => node.attributes.class === "stackup-copper-pad")
    const crossingViaBarrels = viaBarrels.filter(
      (barrel) =>
        Number(barrel.y) <= Number(band.y) &&
        Number(barrel.y) + Number(barrel.height) >=
          Number(band.y) + Number(band.height),
    )
    expect(copperPads).toHaveLength(crossingViaBarrels.length)
    for (const [index, pad] of copperPads.entries()) {
      const padXs = [...pad.attributes.d!.matchAll(/[ML](-?[\d.]+)/g)].map(
        (match) => Number(match[1]),
      )
      const barrel = crossingViaBarrels[index]!
      expect((Math.min(...padXs) + Math.max(...padXs)) / 2).toBeCloseTo(
        Number(barrel.x) + Number(barrel.width) / 2,
        4,
      )
      expect(Math.min(...padXs)).toBeLessThan(Number(barrel.x))
      expect(Math.max(...padXs)).toBeGreaterThan(
        Number(barrel.x) + Number(barrel.width),
      )
    }
  }
  const dielectricBands = bands.filter(
    (_, index) =>
      stackupDrawingObjects.stackupLayers[index]?.layer_type === "dielectric",
  )
  expect(
    Number(dielectricBands[1]!.attributes.height) /
      Number(dielectricBands[0]!.attributes.height),
  ).toBeCloseTo(0.455 / 0.16, 4)
})

test("two-layer construction and total thickness", async () => {
  const svg = convertCircuitJsonToPcbStackupSvg(twoLayerCircuitJson, {
    title: "Two-layer PCB · Layer stackup",
  })
  await expect(svg).toMatchSvgSnapshot(import.meta.path, "physical-two-layer")
  const root = parseSync(svg)
  expect(
    root.children.find(
      (node) => node.attributes.class === "stackup-total-thickness",
    )!.children[0]?.value,
  ).toBe("1.6000")
  const topBand = root.children
    .find((node) => node.attributes["data-layer"] === "top")!
    .children.find(
      (node) => node.attributes.class === "stackup-layer-band",
    )!.attributes
  const viaBarrel = root.children
    .find((node) => node.attributes.class === "stackup-via-span")!
    .children.find((node) => node.name === "rect")!.attributes
  expect(Number(viaBarrel.x) + Number(viaBarrel.width) / 2).toBeLessThan(
    Number(topBand.x) + Number(topBand.width) / 3,
  )
  const topCopperProfile = root.children
    .find((node) => node.attributes["data-layer"] === "top")!
    .children.find(
      (node) => node.attributes.class === "stackup-copper-profile",
    )!
  const copperTraces = topCopperProfile.children.filter(
    (node) => node.attributes.class === "stackup-copper-trace",
  )
  expect(copperTraces.length).toBeGreaterThan(2)
  for (const trace of copperTraces) {
    const traceXs = [...trace.attributes.d!.matchAll(/[ML](-?[\d.]+)/g)].map(
      (match) => Number(match[1]),
    )
    expect(Math.min(...traceXs)).toBeGreaterThan(
      Number(viaBarrel.x) + Number(viaBarrel.width),
    )
  }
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

test("thin dielectric stays readable and long material names remain in tooltips", async () => {
  const materialName = "Very long FR-4 laminate designation for a thin core"
  const thinCoreStackup: PcbStackup = {
    ...pcbStackup,
    layers: pcbStackup.layers.map((layer, index) =>
      layer.layer_type === "dielectric" && index === 4
        ? { ...layer, thickness: 0.005, material_name: materialName }
        : layer,
    ),
  }
  const svg = convertCircuitJsonToPcbStackupSvg(
    circuitJson.map((element) =>
      element.type === "pcb_stackup" ? thinCoreStackup : element,
    ),
    { selectedLayerIndex: 4 },
  )
  await expect(svg).toMatchSvgSnapshot(
    import.meta.path,
    "thin-core-long-material",
  )
  const root = parseSync(svg)
  const thinCore = root.children.find(
    (node) => node.attributes["data-stackup-layer-index"] === "4",
  )!
  const band = thinCore.children.find(
    (node) => node.attributes.class === "stackup-layer-band",
  )!.attributes
  expect(Number(band.height)).toBeGreaterThan(
    Number(root.attributes["font-size"]) * 2,
  )
  expect(
    thinCore.children.find((node) => node.name === "title")!.children[0]!.value,
  ).toContain(materialName)
  expect(thinCore.children.filter((node) => node.name === "text")).toHaveLength(
    4,
  )
})

test("copper profiles remain visible without any vias", async () => {
  const svg = convertCircuitJsonToPcbStackupSvg(
    twoLayerCircuitJson.filter((element) => element.type !== "pcb_via"),
    { selectedLayerIndex: 1 },
  )
  await expect(svg).toMatchSvgSnapshot(import.meta.path, "copper-without-vias")
  const copperProfiles = parseSync(svg)
    .children.filter((node) => node.attributes["data-layer-type"] === "copper")
    .map(
      (node) =>
        node.children.find(
          (child) => child.attributes.class === "stackup-copper-profile",
        )!,
    )
  for (const profile of copperProfiles) {
    expect(
      profile.children.filter(
        (node) => node.attributes.class === "stackup-copper-trace",
      ).length,
    ).toBeGreaterThan(2)
    expect(
      profile.children.filter(
        (node) => node.attributes.class === "stackup-copper-pad",
      ),
    ).toHaveLength(0)
  }
})

test("imperial units with selected through vias", async () => {
  const svg = convertCircuitJsonToPcbStackupSvg(circuitJson, {
    units: "mil",
    selectedPcbViaId,
    title: "Six-layer PCB · Through vias",
  })
  await expect(svg).toMatchSvgSnapshot(import.meta.path, "imperial-through-via")
  expect(svg).toContain("Thk (mil)")
  expect(svg).toContain("63.78")
  expect(svg).toContain("17.91")
})

test("six-layer board with physical construction withheld", async () => {
  const circuitJsonWithoutStackup = circuitJson.filter(
    (element) => element.type !== "pcb_stackup",
  )
  const stackupDrawingObjects = inferStackupFromCircuitJson(
    circuitJsonWithoutStackup,
  )
  expect(stackupDrawingObjects.pcb_stackup_id).toBeUndefined()
  expect(
    stackupDrawingObjects.copperLayers.map((layer) => layer.layer),
  ).toEqual(["top", "inner1", "inner2", "inner3", "inner4", "bottom"])
  for (const [viaType, expectedViaCount] of [
    ["through", 2],
    ["blind", 2],
    ["buried", 1],
  ] as const)
    expect(
      stackupDrawingObjects.viaSpans
        .filter((viaSpan) => viaSpan.viaType === viaType)
        .reduce(
          (viaCount, viaSpan) => viaCount + viaSpan.pcb_via_ids.length,
          0,
        ),
    ).toBe(expectedViaCount)
  expect(() =>
    convertCircuitJsonToPcbStackupSvg(circuitJsonWithoutStackup),
  ).toThrow("No pcb_stackup found")
  const svg = convertCircuitJsonToPcbStackupSvg(circuitJsonWithoutStackup, {
    title: "Six-layer PCB · Inferred layer order",
    shouldInferStackup: true,
  })
  await expect(svg).toMatchSvgSnapshot(import.meta.path, "inferred-six-layer")
  expect(svg).toContain(
    "Inferred construction; individual layer thicknesses are unknown.",
  )
  expect(svg).not.toContain("data-thickness-mm")
})

test("two-layer board with physical construction withheld", async () => {
  const svg = convertCircuitJsonToPcbStackupSvg(
    twoLayerCircuitJson.filter((element) => element.type !== "pcb_stackup"),
    {
      width: 900,
      shouldInferStackup: true,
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
  const secondBoardCircuitJson: AnyCircuitElement[] = [
    {
      ...pcbBoard,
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
  const stackupDrawingObjects = inferStackupFromCircuitJson(
    [...circuitJson, ...secondBoardCircuitJson],
    "second",
  )
  expect(stackupDrawingObjects.copperLayers).toHaveLength(2)
  expect(stackupDrawingObjects.pcb_stackup_id).toBeUndefined()
  expect(
    stackupDrawingObjects.viaSpans.map((viaSpan) => viaSpan.pcb_via_ids),
  ).toEqual([["second_via"]])
  expect(
    parseSync(
      convertCircuitJsonToPcbStackupSvg(
        [...circuitJson, ...secondBoardCircuitJson],
        {
          pcbBoardId: "second",
          shouldInferStackup: true,
        },
      ),
    ).attributes["data-pcb-board-id"],
  ).toBe("second")
})

test("drill bounds override connected layers; reversed legacy endpoints are normalized", () => {
  // Include through, blind, buried, and reversed legacy spans.
  expect(
    createStackupDrawingObjects(circuitJson).viaSpans.map(
      ({ viaType, pcb_via_ids }) => [viaType, pcb_via_ids.length],
    ),
  ).toEqual([
    ["through", 2],
    ["blind", 1],
    ["buried", 1],
    ["blind", 1],
  ])
  const stackupDrawingObjects = createStackupDrawingObjects([
    pcbBoard,
    pcbStackup,
    {
      ...pcbVia,
      layers: ["inner1", "inner2"],
      topmost_drill_layer: "top",
      bottommost_drill_layer: "bottom",
    },
    {
      ...pcbVia,
      pcb_via_id: "legacy",
      layers: ["top", "inner1", "inner2", "inner3", "inner4", "bottom"],
      topmost_drill_layer: undefined,
      bottommost_drill_layer: undefined,
      from_layer: "inner2",
      to_layer: "inner1",
    },
    {
      ...pcbVia,
      pcb_via_id: "through",
      topmost_drill_layer: undefined,
      bottommost_drill_layer: undefined,
      layers: ["inner1", "inner2"],
      through_hole: true,
    },
  ])
  expect(stackupDrawingObjects.viaSpans).toEqual([
    {
      fromCopperLayerIndex: 0,
      toCopperLayerIndex: 5,
      viaType: "through",
      pcb_via_ids: ["via_0", "through"],
    },
    {
      fromCopperLayerIndex: 1,
      toCopperLayerIndex: 2,
      viaType: "buried",
      pcb_via_ids: ["legacy"],
    },
  ])
})

test("output dimensions preserve aspect ratio and fit a viewer viewport", async () => {
  const normal = getStackupSvgAttributes()
  const wide = getStackupSvgAttributes({ width: 2400 })
  expect(Number(wide.height)).toBeCloseTo(Number(normal.height) * 2, 4)
  const tall = getStackupSvgAttributes({ height: 500 })
  expect(Number(tall.width) / 500).toBeCloseTo(
    Number(normal.width) / Number(normal.height),
  )
  expect(getStackupSvgAttributes({ width: 1000, height: 800 })).toMatchObject({
    width: "1000",
    height: "800",
  })
  const embeddedSvg = convertCircuitJsonToPcbStackupSvg(circuitJson, {
    width: 960,
    height: 480,
    backgroundColor: "#ffffff",
    selectedPcbViaId,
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
    expect(() => getStackupSvgAttributes({ width })).toThrow(
      "positive and finite",
    )
})

test("rejects missing boards, ambiguous or malformed physical stacks and invalid selections", () => {
  for (const internalHelper of [
    "getPcbStackupData",
    "prepareStackup",
    "createStackupDrawingObjects",
    "inferStackupFromCircuitJson",
  ])
    expect(circuitToSvg).not.toHaveProperty(internalHelper)
  expect(() => inferStackupFromCircuitJson(circuitJson)).toThrow(
    "already has pcb_stackup",
  )
  expect(() => convertCircuitJsonToPcbStackupSvg([])).toThrow("No PCB board")
  expect(() => createStackupDrawingObjects(circuitJson, "missing")).toThrow(
    "not found",
  )
  expect(() =>
    createStackupDrawingObjects([...circuitJson, circuitJson[1]!]),
  ).toThrow("Multiple stackups")
  expect(() =>
    inferStackupFromCircuitJson([{ ...pcbBoard, num_layers: 0 }]),
  ).toThrow("positive integer")
  expect(() =>
    createStackupDrawingObjects([pcbBoard, { ...pcbStackup, layers: [] }]),
  ).toThrow()
  expect(() =>
    createStackupDrawingObjects([
      pcbBoard,
      {
        ...pcbStackup,
        layers: [{ layer_type: "copper", layer: "top", thickness: -1 }],
      },
    ]),
  ).toThrow()
  expect(() =>
    createStackupDrawingObjects([
      pcbBoard,
      {
        ...pcbStackup,
        layers: [
          { layer_type: "copper", layer: "top", thickness: 0.035 },
          { layer_type: "copper", layer: "top", thickness: 0.035 },
        ],
      },
    ]),
  ).toThrow("distinct copper")
  const pcbVia = circuitJson[2]!
  if (pcbVia.type !== "pcb_via") throw new Error("fixture via missing")
  expect(() =>
    createStackupDrawingObjects([
      pcbBoard,
      pcbStackup,
      { ...pcbVia, topmost_drill_layer: "inner8" },
    ]),
  ).toThrow("Invalid layer span")
  expect(() =>
    convertCircuitJsonToPcbStackupSvg(circuitJson, { selectedLayerIndex: 99 }),
  ).toThrow("outside the stackup")
  expect(() =>
    convertCircuitJsonToPcbStackupSvg(circuitJson, {
      selectedPcbViaId: "missing",
    }),
  ).toThrow("not found")
})

test("user text remains inert SVG text", () => {
  const title = '<script>alert("stackup")</script> ]]> ]]>'
  const svg = convertCircuitJsonToPcbStackupSvg(circuitJson, { title })
  const root = parseSync(svg)
  expect(root.children[0]?.children.map((node) => node.value).join("")).toBe(
    title,
  )
  expect(getSvgElementNames(root)).not.toContain("script")
})
