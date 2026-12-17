import { expect, test } from "bun:test"
import type { PcbTrace } from "circuit-json"
import { getPcbTraceSegments } from "lib/pcb/get-pcb-trace-segments"

test("segment spanning two distinct copper pours is not classified as inside a single pour", () => {
  const route = [
    {
      route_type: "wire",
      x: 0,
      y: 0,
      width: 0.2,
      layer: "top",
      is_inside_copper_pour: true,
      copper_pour_id: "pour_a",
    },
    {
      route_type: "wire",
      x: 10,
      y: 0,
      width: 0.2,
      layer: "top",
      is_inside_copper_pour: true,
      copper_pour_id: "pour_b",
    },
  ] as PcbTrace["route"]

  const segments = getPcbTraceSegments(route)
  expect(segments).toHaveLength(1)
  expect(segments[0]).toMatchObject({
    isInsideCopperPour: false,
    startIsInsideCopperPour: true,
    endIsInsideCopperPour: true,
    copperPourId: undefined,
  })
})

test("segment with both endpoints in the same copper pour remains inside that pour", () => {
  const route = [
    {
      route_type: "wire",
      x: 0,
      y: 0,
      width: 0.2,
      layer: "top",
      is_inside_copper_pour: true,
      copper_pour_id: "pour_a",
    },
    {
      route_type: "wire",
      x: 5,
      y: 0,
      width: 0.2,
      layer: "top",
      is_inside_copper_pour: true,
      copper_pour_id: "pour_a",
    },
  ] as PcbTrace["route"]

  const segments = getPcbTraceSegments(route)
  expect(segments).toHaveLength(1)
  expect(segments[0]).toMatchObject({
    isInsideCopperPour: true,
    startIsInsideCopperPour: true,
    endIsInsideCopperPour: true,
    copperPourId: "pour_a",
  })
})

test("segment crossing boundary of a single copper pour preserves that pour id", () => {
  const route = [
    {
      route_type: "wire",
      x: 0,
      y: 0,
      width: 0.2,
      layer: "top",
      is_inside_copper_pour: false,
    },
    {
      route_type: "wire",
      x: 5,
      y: 0,
      width: 0.2,
      layer: "top",
      is_inside_copper_pour: true,
      copper_pour_id: "pour_b",
    },
  ] as PcbTrace["route"]

  const segments = getPcbTraceSegments(route)
  expect(segments).toHaveLength(1)
  expect(segments[0]).toMatchObject({
    isInsideCopperPour: false,
    startIsInsideCopperPour: false,
    endIsInsideCopperPour: true,
    copperPourId: "pour_b",
  })
})
