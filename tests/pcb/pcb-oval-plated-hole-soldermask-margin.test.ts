import { expect, test } from "bun:test"
import type { AnyCircuitElement } from "circuit-json"
import { convertCircuitJsonToPcbSvg } from "lib"

const circuitJson: AnyCircuitElement[] = [
  {
    type: "pcb_board",
    pcb_board_id: "board_oval_plated_hole_soldermask",
    center: { x: 0, y: 0 },
    width: 24,
    height: 14,
    thickness: 1.6,
    num_layers: 2,
    material: "fr4",
  },
  // Unrotated oval plated hole with positive soldermask margin
  {
    type: "pcb_plated_hole",
    pcb_plated_hole_id: "oval_pos_margin",
    shape: "oval",
    x: -7,
    y: 3,
    outer_width: 4,
    outer_height: 2.4,
    hole_width: 2.6,
    hole_height: 1.2,
    ccw_rotation: 0,
    is_covered_with_solder_mask: true,
    soldermask_margin: 0.3,
    layers: ["top", "bottom"],
  },
  // Unrotated oval plated hole with negative soldermask margin
  {
    type: "pcb_plated_hole",
    pcb_plated_hole_id: "oval_neg_margin",
    shape: "oval",
    x: -7,
    y: -3,
    outer_width: 4,
    outer_height: 2.4,
    hole_width: 2.6,
    hole_height: 1.2,
    ccw_rotation: 0,
    is_covered_with_solder_mask: true,
    soldermask_margin: -0.25,
    layers: ["top", "bottom"],
  },
  // Rotated oval plated hole with positive soldermask margin
  {
    type: "pcb_plated_hole",
    pcb_plated_hole_id: "oval_rotated_pos_margin",
    shape: "oval",
    x: 0,
    y: 3,
    outer_width: 4.2,
    outer_height: 2.4,
    hole_width: 2.6,
    hole_height: 1.2,
    ccw_rotation: 35,
    is_covered_with_solder_mask: true,
    soldermask_margin: 0.35,
    layers: ["top", "bottom"],
  },
  // Rotated oval plated hole with negative soldermask margin
  {
    type: "pcb_plated_hole",
    pcb_plated_hole_id: "oval_rotated_neg_margin",
    shape: "oval",
    x: 0,
    y: -3,
    outer_width: 4.2,
    outer_height: 2.4,
    hole_width: 2.6,
    hole_height: 1.2,
    ccw_rotation: -30,
    is_covered_with_solder_mask: true,
    soldermask_margin: -0.25,
    layers: ["top", "bottom"],
  },
  // Uncovered oval plated hole for comparison
  {
    type: "pcb_plated_hole",
    pcb_plated_hole_id: "oval_no_mask",
    shape: "oval",
    x: 7,
    y: 0,
    outer_width: 4,
    outer_height: 2.4,
    hole_width: 2.6,
    hole_height: 1.2,
    ccw_rotation: 20,
    is_covered_with_solder_mask: false,
    soldermask_margin: 0.3,
    layers: ["top", "bottom"],
  },
]

test("oval pcb_plated_hole renders positive and negative soldermask margins", () => {
  const svg = convertCircuitJsonToPcbSvg(circuitJson, { showSolderMask: true })

  // Positive margins render two substrate cutouts before their copper pads
  const cutoutMatches = [
    ...svg.matchAll(
      /<ellipse[^>]*class="pcb-soldermask-cutout"[^>]*data-type="pcb_soldermask_opening"[^>]*\/>/g,
    ),
  ]
  expect(cutoutMatches).toHaveLength(2)

  // Rotated positive margin preserves rotation transform and expands rx/ry
  const rotatedCutout = cutoutMatches.find((m) =>
    m[0].includes("rotate(-35)"),
  )?.[0]
  expect(rotatedCutout).toBeDefined()
  const rotatedOuter = svg.match(
    /<ellipse[^>]*class="pcb-hole-outer"[^>]*rotate\(-35\)[^>]*\/>/,
  )?.[0]
  expect(rotatedOuter).toBeDefined()
  expect(svg.indexOf(rotatedCutout!)).toBeLessThan(svg.indexOf(rotatedOuter!))

  const cutoutRx = Number(rotatedCutout!.match(/rx="([^"]+)"/)?.[1])
  const outerRx = Number(rotatedOuter!.match(/rx="([^"]+)"/)?.[1])
  const cutoutRy = Number(rotatedCutout!.match(/ry="([^"]+)"/)?.[1])
  const outerRy = Number(rotatedOuter!.match(/ry="([^"]+)"/)?.[1])
  expect(cutoutRx).toBeGreaterThan(outerRx)
  expect(cutoutRy).toBeGreaterThan(outerRy)

  // Negative margins render covered outer ring + exposed inner copper opening
  const coveredMatches = [
    ...svg.matchAll(/<ellipse[^>]*class="pcb-hole-outer-covered"[^>]*\/>/g),
  ]
  const exposedMatches = [
    ...svg.matchAll(
      /<ellipse[^>]*class="pcb-hole-outer-exposed"[^>]*data-type="pcb_soldermask"[^>]*\/>/g,
    ),
  ]
  expect(coveredMatches).toHaveLength(2)
  expect(exposedMatches).toHaveLength(2)

  const rotatedCovered = coveredMatches.find((m) =>
    m[0].includes("rotate(30)"),
  )?.[0]
  const rotatedExposed = exposedMatches.find((m) =>
    m[0].includes("rotate(30)"),
  )?.[0]
  expect(rotatedCovered).toBeDefined()
  expect(rotatedExposed).toBeDefined()
  expect(svg.indexOf(rotatedCovered!)).toBeLessThan(
    svg.indexOf(rotatedExposed!),
  )

  const coveredRx = Number(rotatedCovered!.match(/rx="([^"]+)"/)?.[1])
  const exposedRx = Number(rotatedExposed!.match(/rx="([^"]+)"/)?.[1])
  const coveredRy = Number(rotatedCovered!.match(/ry="([^"]+)"/)?.[1])
  const exposedRy = Number(rotatedExposed!.match(/ry="([^"]+)"/)?.[1])
  expect(exposedRx).toBeLessThan(coveredRx)
  expect(exposedRy).toBeLessThan(coveredRy)

  expect(svg).toMatchSvgSnapshot(import.meta.path)
})

test("oval pcb_plated_hole skips zero-radius exposed ellipse when negative soldermask margin covers pad", () => {
  const fullyCoveredCircuit: AnyCircuitElement[] = [
    {
      type: "pcb_board",
      pcb_board_id: "board_oval_fully_covered",
      center: { x: 0, y: 0 },
      width: 10,
      height: 10,
      thickness: 1.6,
      num_layers: 2,
      material: "fr4",
    },
    {
      type: "pcb_plated_hole",
      pcb_plated_hole_id: "oval_fully_covered",
      shape: "oval",
      x: 0,
      y: 0,
      outer_width: 4,
      outer_height: 2,
      hole_width: 2,
      hole_height: 1,
      ccw_rotation: 0,
      is_covered_with_solder_mask: true,
      soldermask_margin: -1.5,
      layers: ["top", "bottom"],
    },
  ]

  const svg = convertCircuitJsonToPcbSvg(fullyCoveredCircuit, {
    showSolderMask: true,
  })

  expect(svg).toContain('class="pcb-hole-outer-covered"')
  expect(svg).toContain('class="pcb-hole-inner"')
  expect(svg).not.toContain('class="pcb-hole-outer-exposed"')
})
