import { expect, test } from "bun:test"
import type { AnyCircuitElement } from "circuit-json"
import { convertCircuitJsonToPcbSvg } from "lib"
import { parseSync } from "svgson"
import { applyToPoint, fromString } from "transformation-matrix"

const stiffenerFlexCircuit: AnyCircuitElement[] = [
  {
    type: "pcb_board",
    pcb_board_id: "board_left",
    center: { x: 20, y: 10 },
    width: 30,
    height: 20,
    material: "fr4",
    num_layers: 2,
    thickness: 0.2,
  },
  {
    type: "pcb_board",
    pcb_board_id: "board_right",
    center: { x: 60, y: 10 },
    width: 24,
    height: 20,
    material: "fr4",
    num_layers: 2,
    thickness: 0.2,
  },
  {
    type: "pcb_stiffener",
    pcb_stiffener_id: "stiffener_fr4_rect",
    pcb_board_id: "board_left",
    name: "S1",
    shape: "rect",
    center: { x: -8, y: 0 },
    width: 10,
    height: 14,
    layer: "bottom",
    material: "fr4",
    thickness: 0.4,
    adhesive_thickness: 0.05,
  },
  {
    type: "pcb_stiffener",
    pcb_stiffener_id: "stiffener_polyimide_rot",
    pcb_board_id: "board_left",
    name: "S2",
    shape: "rect",
    center: { x: 6, y: 2 },
    rotation: 30,
    width: 8,
    height: 6,
    layer: "top",
    material: "polyimide",
    thickness: 0.15,
  },
  {
    type: "pcb_stiffener",
    pcb_stiffener_id: "stiffener_steel_poly",
    pcb_board_id: "board_right",
    shape: "polygon",
    outline: [
      { x: -8, y: -6 },
      { x: 8, y: -6 },
      { x: 8, y: 2 },
      { x: 4, y: 6 },
      { x: -8, y: 6 },
    ],
    layer: "top",
    material: "stainless_steel",
    thickness: 0.3,
  },
  {
    type: "pcb_stiffener",
    pcb_stiffener_id: "stiffener_aluminum_rect",
    pcb_board_id: "board_right",
    name: "S4",
    shape: "rect",
    center: { x: 0, y: -4 },
    width: 12,
    height: 5,
    layer: "bottom",
    material: "aluminum",
    thickness: 0.5,
  },
]

test("stiffeners are optional and do not change default PCB output", () => {
  const baseline = convertCircuitJsonToPcbSvg(stiffenerFlexCircuit)
  expect(baseline).not.toContain('data-type="pcb_stiffener"')
  expect(
    convertCircuitJsonToPcbSvg(stiffenerFlexCircuit, {
      showStiffeners: false,
    }),
  ).toBe(baseline)
  expect(baseline).toBe(
    convertCircuitJsonToPcbSvg(
      stiffenerFlexCircuit.filter(
        (element) => element.type !== "pcb_stiffener",
      ),
    ),
  )
})

test("renders rect, rotated rect, and polygon stiffeners in board-local coordinates", async () => {
  const before = structuredClone(stiffenerFlexCircuit)
  const svg = convertCircuitJsonToPcbSvg(stiffenerFlexCircuit, {
    showStiffeners: true,
    width: 800,
    height: 400,
    viewport: { minX: 0, minY: -10, maxX: 80, maxY: 30 },
  })
  expect(stiffenerFlexCircuit).toEqual(before)

  const parsed = parseSync(svg)
  const stiffeners = parsed.children.filter(
    (child) => child.attributes["data-type"] === "pcb_stiffener",
  )
  expect(stiffeners).toHaveLength(4)

  // Viewport maps 80x40 mm to 800x400 px -> 10 px/mm, origin (0, 30) -> (0, 0)
  const fr4Rect = stiffeners.find(
    (s) => s.attributes["data-pcb-stiffener-id"] === "stiffener_fr4_rect",
  )!
  expect(fr4Rect.name).toBe("rect")
  // board_left center (20, 10) + stiffener center (-8, 0) = world (12, 10) -> SVG (120, 200)
  // width 100, height 140 -> x=70, y=130
  expect(Number(fr4Rect.attributes.x)).toBeCloseTo(70)
  expect(Number(fr4Rect.attributes.y)).toBeCloseTo(130)
  expect(Number(fr4Rect.attributes.width)).toBeCloseTo(100)
  expect(Number(fr4Rect.attributes.height)).toBeCloseTo(140)
  expect(fr4Rect.attributes.fill).toBe("#879568")
  expect(fr4Rect.attributes["data-pcb-layer"]).toBe("bottom")
  expect(fr4Rect.attributes["data-stiffener-material"]).toBe("fr4")
  expect(fr4Rect.children[0]?.children[0]?.value).toBe(
    "S1: fr4, 0.4 mm (+0.05 mm adhesive) (bottom)",
  )

  const rotatedRect = stiffeners.find(
    (s) => s.attributes["data-pcb-stiffener-id"] === "stiffener_polyimide_rot",
  )!
  expect(rotatedRect.name).toBe("rect")
  expect(rotatedRect.attributes.fill).toBe("#bd7f27")
  expect(rotatedRect.attributes["data-pcb-layer"]).toBe("top")
  const rotMatrix = fromString(rotatedRect.attributes.transform!)
  // board_left center (20, 10) + (6, 2) = world (26, 12) -> SVG (260, 180)
  const [rotCenterX, rotCenterY] = applyToPoint(rotMatrix, [0, 0])
  expect(rotCenterX).toBeCloseTo(260)
  expect(rotCenterY).toBeCloseTo(180)
  // Local +X axis rotated +30 deg CCW in PCB top view = -30 deg in SVG (+Y down)
  const [axisX, axisY] = applyToPoint(rotMatrix, [10, 0])
  expect(axisX - rotCenterX).toBeCloseTo(10 * Math.cos((-30 * Math.PI) / 180))
  expect(axisY - rotCenterY).toBeCloseTo(10 * Math.sin((-30 * Math.PI) / 180))

  const poly = stiffeners.find(
    (s) => s.attributes["data-pcb-stiffener-id"] === "stiffener_steel_poly",
  )!
  expect(poly.name).toBe("polygon")
  expect(poly.attributes.fill).toBe("#b8bdc4")
  expect(poly.attributes["data-pcb-board-id"]).toBe("board_right")
  expect(poly.attributes["data-stiffener-material"]).toBe("stainless_steel")
  // First vertex: board_right (60, 10) + (-8, -6) = (52, 4) -> SVG (520, 260)
  const firstVertex = poly.attributes
    .points!.split(" ")[0]!
    .split(",")
    .map(Number)
  expect(firstVertex[0]).toBeCloseTo(520)
  expect(firstVertex[1]).toBeCloseTo(260)
  expect(poly.children[0]?.children[0]?.value).toBe(
    "stiffener_steel_poly: stainless_steel, 0.3 mm (top)",
  )

  await expect(svg).toMatchSvgSnapshot(import.meta.path, "pcb-stiffeners-all")
})

test("respects layer filter for top and bottom stiffeners", () => {
  const topSvg = convertCircuitJsonToPcbSvg(stiffenerFlexCircuit, {
    showStiffeners: true,
    layer: "top",
  })
  const topIds = parseSync(topSvg)
    .children.filter((c) => c.attributes["data-type"] === "pcb_stiffener")
    .map((c) => c.attributes["data-pcb-stiffener-id"])
  expect(topIds).toEqual(["stiffener_polyimide_rot", "stiffener_steel_poly"])

  const bottomSvg = convertCircuitJsonToPcbSvg(stiffenerFlexCircuit, {
    showStiffeners: true,
    layer: "bottom",
  })
  const bottomIds = parseSync(bottomSvg)
    .children.filter((c) => c.attributes["data-type"] === "pcb_stiffener")
    .map((c) => c.attributes["data-pcb-stiffener-id"])
  expect(bottomIds).toEqual(["stiffener_fr4_rect", "stiffener_aluminum_rect"])
})

test("omits stiffeners with missing board reference or invalid geometry", () => {
  const circuit: AnyCircuitElement[] = [
    {
      type: "pcb_board",
      pcb_board_id: "board_0",
      center: { x: 0, y: 0 },
      width: 20,
      height: 20,
      material: "fr4",
      num_layers: 2,
      thickness: 0.2,
    },
    {
      type: "pcb_stiffener",
      pcb_stiffener_id: "missing_board_stiffener",
      pcb_board_id: "does_not_exist",
      shape: "rect",
      center: { x: 0, y: 0 },
      width: 5,
      height: 5,
      layer: "top",
      material: "fr4",
      thickness: 0.4,
    },
    {
      type: "pcb_stiffener",
      pcb_stiffener_id: "invalid_rect_stiffener",
      pcb_board_id: "board_0",
      shape: "rect",
      center: { x: Number.NaN, y: 0 },
      width: 5,
      height: 5,
      layer: "top",
      material: "fr4",
      thickness: 0.4,
    },
    {
      type: "pcb_stiffener",
      pcb_stiffener_id: "invalid_poly_stiffener",
      pcb_board_id: "board_0",
      shape: "polygon",
      outline: [
        { x: 0, y: 0 },
        { x: 1, y: 0 },
      ],
      layer: "top",
      material: "polyimide",
      thickness: 0.2,
    },
  ]

  const svg = convertCircuitJsonToPcbSvg(circuit, { showStiffeners: true })
  expect(svg).not.toContain('data-type="pcb_stiffener"')
  expect(svg).not.toContain("NaN")
})
