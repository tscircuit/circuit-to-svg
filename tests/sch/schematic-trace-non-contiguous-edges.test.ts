import { expect, test } from "bun:test"
import type { AnyCircuitElement } from "circuit-json"
import { convertCircuitJsonToSchematicSvg } from "lib/index"
import { type INode, parseSync } from "svgson"

function findTracePaths(
  svg: string,
  traceId: string,
): { basePath?: string; crossingPaths: string[] } {
  const root = parseSync(svg)
  let basePath: string | undefined
  const crossingPaths: string[] = []

  const visit = (node: INode, currentTraceId?: string) => {
    const nextTraceId =
      node.attributes["data-schematic-trace-id"] ?? currentTraceId
    if (nextTraceId === traceId && node.name === "path") {
      if (node.attributes.class === "sch-trace-path") {
        basePath = node.attributes.d
      } else if (node.attributes.class === "sch-trace-crossing-path") {
        crossingPaths.push(node.attributes.d ?? "")
      }
    }
    for (const child of node.children) {
      visit(child, nextTraceId)
    }
  }

  visit(root)
  return { basePath, crossingPaths }
}

test("schematic_trace renders non-contiguous branch edges as separate subpaths", () => {
  const circuitJson: AnyCircuitElement[] = [
    // T-junction: horizontal bus + vertical branch from midpoint
    {
      type: "schematic_text",
      schematic_text_id: "label_t",
      text: "T-junction",
      position: { x: 2, y: 2.6 },
      anchor: "center",
      rotation: 0,
      font_size: 0.25,
      color: "#000000",
    },
    {
      type: "schematic_trace",
      schematic_trace_id: "trace_t_branch",
      junctions: [{ x: 2, y: 2 }],
      edges: [
        { from: { x: 0, y: 2 }, to: { x: 4, y: 2 } },
        { from: { x: 2, y: 2 }, to: { x: 2, y: 0 } },
      ],
    },
    // 4-way star: two contiguous horizontal edges + two non-contiguous vertical branches
    {
      type: "schematic_text",
      schematic_text_id: "label_star",
      text: "Star branches",
      position: { x: 7, y: 2.9 },
      anchor: "center",
      rotation: 0,
      font_size: 0.25,
      color: "#000000",
    },
    {
      type: "schematic_trace",
      schematic_trace_id: "trace_star_branch",
      junctions: [{ x: 7, y: 1 }],
      edges: [
        { from: { x: 5, y: 1 }, to: { x: 7, y: 1 } },
        { from: { x: 7, y: 1 }, to: { x: 9, y: 1 } },
        { from: { x: 7, y: 1 }, to: { x: 7, y: 2.4 } },
        { from: { x: 7, y: 1 }, to: { x: 7, y: -0.4 } },
      ],
    },
    // Crossing hop between two horizontal segments
    {
      type: "schematic_text",
      schematic_text_id: "label_crossing",
      text: "Crossing hop",
      position: { x: 2, y: -0.7 },
      anchor: "center",
      rotation: 0,
      font_size: 0.25,
      color: "#000000",
    },
    {
      type: "schematic_trace",
      schematic_trace_id: "trace_under_crossing",
      junctions: [],
      edges: [{ from: { x: 2, y: -3 }, to: { x: 2, y: -1 } }],
    },
    {
      type: "schematic_trace",
      schematic_trace_id: "trace_crossing",
      junctions: [],
      edges: [
        { from: { x: 0, y: -2 }, to: { x: 1.8, y: -2 } },
        { from: { x: 1.8, y: -2 }, to: { x: 2.2, y: -2 }, is_crossing: true },
        { from: { x: 2.2, y: -2 }, to: { x: 4, y: -2 } },
      ],
    },
  ]

  const svg = convertCircuitJsonToSchematicSvg(circuitJson, {
    width: 900,
    height: 600,
    grid: { cellSize: 1, labelCells: true },
  })

  const tTrace = findTracePaths(svg, "trace_t_branch")
  expect(tTrace.basePath).toBeDefined()
  // Horizontal segment + vertical branch from midpoint must emit two separate M subpaths
  expect(tTrace.basePath!.match(/M\s+/g)?.length).toBe(2)

  const starTrace = findTracePaths(svg, "trace_star_branch")
  expect(starTrace.basePath).toBeDefined()
  // First two edges are contiguous (1 M), followed by 2 non-contiguous vertical branches (2 more M)
  expect(starTrace.basePath!.match(/M\s+/g)?.length).toBe(3)

  const crossingTrace = findTracePaths(svg, "trace_crossing")
  expect(crossingTrace.basePath).toBeDefined()
  expect(crossingTrace.basePath!.match(/M\s+/g)?.length).toBe(2)
  // Second M command after crossing must be whitespace-separated from previous coordinates
  expect(crossingTrace.basePath!).not.toMatch(/\dM\s/)
  expect(crossingTrace.crossingPaths.length).toBe(1)

  expect(svg).toMatchSvgSnapshot(import.meta.path)
})

test("schematic_trace skips degenerate zero-length crossing edges without NaN", () => {
  const circuitJson: AnyCircuitElement[] = [
    {
      type: "schematic_trace",
      schematic_trace_id: "trace_zero_crossing",
      junctions: [],
      edges: [
        { from: { x: 0, y: 0 }, to: { x: 1, y: 0 } },
        { from: { x: 1, y: 0 }, to: { x: 1, y: 0 }, is_crossing: true },
        { from: { x: 1, y: 0 }, to: { x: 2, y: 0 } },
      ],
    },
  ]

  const svg = convertCircuitJsonToSchematicSvg(circuitJson, {
    width: 400,
    height: 300,
  })

  expect(svg).not.toContain("NaN")
  const trace = findTracePaths(svg, "trace_zero_crossing")
  expect(trace.crossingPaths).toEqual([])
})
