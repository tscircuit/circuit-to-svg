import { expect, test } from "bun:test"
import type { AnyCircuitElement } from "circuit-json"
import { type INode, parseSync } from "svgson"
import { convertCircuitJsonToPcbSvg } from "../../lib/pcb/convert-circuit-json-to-pcb-svg"

const multilayerScene: AnyCircuitElement[] = [
  {
    type: "pcb_board",
    pcb_board_id: "board_4l",
    center: { x: 0, y: 0 },
    width: 24,
    height: 18,
    num_layers: 4,
    thickness: 1.6,
    material: "fr4",
    min_via_hole_diameter: 1.2,
    min_via_pad_diameter: 2.4,
  },
  // Left column (x = -7): unselected through-hole via & plated hole whose
  // `layers` only list outer pad layers ["top", "bottom"], crossed by a
  // selected inner1 trace that must still have both barrels masked out.
  {
    type: "pcb_via",
    pcb_via_id: "unselected_through_via",
    x: -7,
    y: 4,
    outer_diameter: 2.8,
    hole_diameter: 1.5,
    layers: ["top", "bottom"],
  },
  {
    type: "pcb_plated_hole",
    pcb_plated_hole_id: "unselected_through_hole",
    shape: "circle",
    x: -7,
    y: -4,
    outer_diameter: 2.8,
    hole_diameter: 1.5,
    layers: ["top", "bottom"],
  },
  {
    type: "pcb_trace",
    pcb_trace_id: "inner1_crossing_through_barrels",
    route: [
      { route_type: "wire", x: -7, y: -7, width: 1.8, layer: "inner1" },
      { route_type: "wire", x: -7, y: 7, width: 1.8, layer: "inner1" },
    ],
  },
  // Center column (x = 0): selected buried via (inner1 <-> inner2) underneath
  // a selected top trace. On `layer: "top"`, the top trace must occlude the
  // buried via's drill instead of being punctured by it.
  {
    type: "pcb_via",
    pcb_via_id: "selected_buried_via",
    x: 0,
    y: 0,
    outer_diameter: 3.2,
    hole_diameter: 1.6,
    layers: ["inner1", "inner2"],
  },
  {
    type: "pcb_trace",
    pcb_trace_id: "selected_buried_stubs",
    route: [
      { route_type: "wire", x: -3.5, y: 0, width: 1.2, layer: "inner1" },
      { route_type: "wire", x: 0, y: 0, width: 1.2, layer: "inner1" },
    ],
  },
  {
    type: "pcb_trace",
    pcb_trace_id: "selected_buried_inner2_stub",
    route: [
      { route_type: "wire", x: 0, y: 0, width: 1.2, layer: "inner2" },
      { route_type: "wire", x: 3.5, y: 0, width: 1.2, layer: "inner2" },
    ],
  },
  {
    type: "pcb_trace",
    pcb_trace_id: "selected_top_over_buried",
    route: [
      { route_type: "wire", x: 0, y: -7, width: 2, layer: "top" },
      { route_type: "wire", x: 0, y: 7, width: 2, layer: "top" },
    ],
  },
  // Right column (x = 7): selected trace with a blind route-level via
  // (top -> inner1, no standalone pcb_via) above a selected bottom trace.
  {
    type: "pcb_trace",
    pcb_trace_id: "selected_blind_route_via_trace",
    route: [
      { route_type: "wire", x: 7, y: 6.5, width: 1.2, layer: "top" },
      { route_type: "wire", x: 7, y: 1, width: 1.2, layer: "top" },
      { route_type: "via", x: 7, y: 1, from_layer: "top", to_layer: "inner1" },
      { route_type: "wire", x: 7, y: -5.5, width: 1.2, layer: "inner1" },
    ],
  },
  {
    type: "pcb_trace",
    pcb_trace_id: "selected_bottom_under_blind_route_via",
    route: [
      { route_type: "wire", x: 4.5, y: 1, width: 1.8, layer: "bottom" },
      { route_type: "wire", x: 9.5, y: 1, width: 1.8, layer: "bottom" },
    ],
  },
]

const selectedIds = [
  "inner1_crossing_through_barrels",
  "selected_buried_via",
  "selected_buried_stubs",
  "selected_buried_inner2_stub",
  "selected_top_over_buried",
  "selected_blind_route_via_trace",
  "selected_bottom_under_blind_route_via",
]

function collectNodes(node: INode, predicate: (n: INode) => boolean): INode[] {
  return [
    ...(predicate(node) ? [node] : []),
    ...node.children.flatMap((child) => collectNodes(child, predicate)),
  ]
}

test("X-Ray resolves physical multilayer drill spans, route vias, and sub-layer drill occlusion", async () => {
  const renderLayer = (layer: "top" | "inner1" | "bottom") =>
    convertCircuitJsonToPcbSvg(multilayerScene, {
      width: 320,
      height: 240,
      viewport: { minX: -12, minY: -9, maxX: 12, maxY: 9 },
      backgroundColor: "#101827",
      xRayElementIds: selectedIds,
      hiddenLayerOpacity: 0.22,
      layer,
    })

  const topSvg = renderLayer("top")
  const inner1Svg = renderLayer("inner1")
  const bottomSvg = renderLayer("bottom")

  await expect(topSvg).toMatchSvgSnapshot(
    import.meta.path,
    "x-ray-multilayer-top",
  )
  await expect(inner1Svg).toMatchSvgSnapshot(
    import.meta.path,
    "x-ray-multilayer-inner1",
  )
  await expect(bottomSvg).toMatchSvgSnapshot(
    import.meta.path,
    "x-ray-multilayer-bottom",
  )

  const topRoot = parseSync(topSvg)
  const maskById = new Map(
    collectNodes(topRoot, (n) => n.name === "mask").map((mask) => [
      mask.attributes.id!,
      mask,
    ]),
  )
  const maskCircleCenters = (layer: string) =>
    collectNodes(
      maskById.get(`xray-holes-${layer}`)!,
      (n) => n.name === "circle",
    ).map(
      (c) =>
        `${Math.round(Number(c.attributes.cx))}:${Math.round(Number(c.attributes.cy))}`,
    )

  // Through-hole via (-7, 4) -> (67, 67) and plated hole (-7, -4) -> (67, 173)
  // pierce inner1 and inner2 even though `layers` only lists ["top", "bottom"].
  expect(maskCircleCenters("inner1")).toContain("67:67")
  expect(maskCircleCenters("inner1")).toContain("67:173")
  expect(maskCircleCenters("inner2")).toContain("67:67")
  expect(maskCircleCenters("inner2")).toContain("67:173")

  // Buried via (0, 0) -> (160, 120) pierces inner1 & inner2, never top or bottom.
  expect(maskCircleCenters("inner1")).toContain("160:120")
  expect(maskCircleCenters("inner2")).toContain("160:120")
  expect(maskCircleCenters("top")).not.toContain("160:120")
  expect(maskCircleCenters("bottom")).not.toContain("160:120")

  // Blind route via (7, 1) -> (253, 107) pierces top & inner1, never inner2 or bottom.
  expect(maskCircleCenters("top")).toContain("253:107")
  expect(maskCircleCenters("inner1")).toContain("253:107")
  expect(maskCircleCenters("inner2")).not.toContain("253:107")
  expect(maskCircleCenters("bottom")).not.toContain("253:107")

  // Inner layers do not receive phantom outer copper rings for outer-only through-holes,
  // and bottom/inner2 do not receive copper rings from the top->inner1 blind route via.
  const backgroundGroup = collectNodes(
    topRoot,
    (n) => n.attributes["data-x-ray"] === "background",
  )[0]!
  const layerCopperOuterRings = (layer: string) => {
    const layerGroup = backgroundGroup.children.find(
      (n) => n.attributes["data-pcb-layer"] === layer,
    )!
    return collectNodes(
      layerGroup,
      (n) => n.attributes.class === "pcb-hole-outer",
    )
  }
  expect(layerCopperOuterRings("inner1")).toHaveLength(2) // buried via + blind route via
  expect(layerCopperOuterRings("inner2")).toHaveLength(1) // buried via only
  expect(layerCopperOuterRings("bottom")).toHaveLength(2) // two outer through-holes only

  // On `layer: "top"`, the buried via's drill is ordered behind `<g data-pcb-layer="top">`
  // inside `<g data-x-ray="selected">`, while the front-reaching blind route via drill
  // sits in top-level `<g data-x-ray="drills">`.
  const selectedGroup = collectNodes(
    topRoot,
    (n) => n.attributes["data-x-ray"] === "selected",
  )[0]!
  const buriedDrillIdx = selectedGroup.children.findIndex(
    (n) =>
      n.attributes["data-x-ray"] === "drills" &&
      n.attributes["data-pcb-layer"] === "inner1",
  )
  const topSelectedIdx = selectedGroup.children.findIndex(
    (n) => n.attributes["data-pcb-layer"] === "top",
  )
  expect(buriedDrillIdx).toBeGreaterThanOrEqual(0)
  expect(buriedDrillIdx).toBeLessThan(topSelectedIdx)

  const frontDrillsGroup = topRoot.children.find(
    (n) => n.attributes["data-x-ray"] === "drills",
  )!
  const frontDrillCenters = collectNodes(
    frontDrillsGroup,
    (n) => n.name === "circle",
  ).map(
    (c) =>
      `${Math.round(Number(c.attributes.cx))}:${Math.round(Number(c.attributes.cy))}`,
  )
  expect(frontDrillCenters).toEqual(["253:107"])

  // When `layer: "inner1"` is brought to the front, both the buried via and the
  // blind route via pierce the frontmost layer, so both drills appear in front.
  const inner1Root = parseSync(inner1Svg)
  const inner1FrontDrills = collectNodes(
    inner1Root.children.find((n) => n.attributes["data-x-ray"] === "drills")!,
    (n) => n.name === "circle",
  ).map(
    (c) =>
      `${Math.round(Number(c.attributes.cx))}:${Math.round(Number(c.attributes.cy))}`,
  )
  expect(inner1FrontDrills).toEqual(["160:120", "253:107"])
})

test("X-Ray drill spans honor explicit drill bounds, through_hole, and legacy endpoints", () => {
  const svg = convertCircuitJsonToPcbSvg(
    [
      {
        type: "pcb_board",
        pcb_board_id: "board_6l",
        center: { x: 0, y: 0 },
        width: 20,
        height: 12,
        num_layers: 6,
        thickness: 1.6,
        material: "fr4",
      },
      // Backdrilled / stub through-via: pads on inner1..inner2, barrel top..bottom
      {
        type: "pcb_via",
        pcb_via_id: "via_through_stub",
        x: -5,
        y: 0,
        outer_diameter: 2,
        hole_diameter: 1,
        layers: ["inner1", "inner2"],
        through_hole: true,
      },
      // Legacy buried via: reversed from_layer/to_layer narrows barrel to inner2..inner3
      {
        type: "pcb_via",
        pcb_via_id: "via_legacy_buried",
        x: 5,
        y: 0,
        outer_diameter: 2,
        hole_diameter: 1,
        layers: ["top", "inner1", "inner2", "inner3", "inner4", "bottom"],
        from_layer: "inner3",
        to_layer: "inner2",
      },
    ],
    {
      width: 200,
      height: 120,
      viewport: { minX: -10, minY: -6, maxX: 10, maxY: 6 },
      xRayElementIds: ["via_through_stub", "via_legacy_buried"],
    },
  )

  const root = parseSync(svg)
  const maskById = new Map(
    collectNodes(root, (n) => n.name === "mask").map((mask) => [
      mask.attributes.id!,
      mask,
    ]),
  )
  const maskXs = (layer: string) =>
    collectNodes(
      maskById.get(`xray-holes-${layer}`)!,
      (n) => n.name === "circle",
    ).map((c) => Math.round(Number(c.attributes.cx)))

  // via_through_stub (cx=50) pierces all 6 layers; via_legacy_buried (cx=150) only inner2 & inner3
  expect(maskXs("top")).toEqual([50])
  expect(maskXs("inner1")).toEqual([50])
  expect(maskXs("inner2")).toEqual([50, 150])
  expect(maskXs("inner3")).toEqual([50, 150])
  expect(maskXs("inner4")).toEqual([50])
  expect(maskXs("bottom")).toEqual([50])
})
