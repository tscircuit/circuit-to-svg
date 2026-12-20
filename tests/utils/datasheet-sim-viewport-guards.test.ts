import { describe, expect, test } from "bun:test"
import type { AnyCircuitElement } from "circuit-json"
import { Pages } from "lib/datasheet/pages"
import { drawTable } from "lib/datasheet/table"
import { assetHref, webHref } from "lib/datasheet/text"
import { formatTickLabel } from "lib/sim/simulation-graph-svg/format-value-with-unit"
import { getViewportBounds } from "lib/utils/get-viewport-bounds"
import { ringToPathD } from "lib/utils/ring-to-path-d"
import { identity } from "transformation-matrix"

describe("datasheet, simulation, and viewport guards", () => {
  test("assetHref blocks whitespace and control-char protocol bypasses, and webHref trims valid URLs", () => {
    expect(() => assetHref("  javascript:alert(1)")).toThrow(
      "Unsupported datasheet image URL",
    )
    expect(() => assetHref("\tjavascript:alert(1)")).toThrow(
      "Unsupported datasheet image URL",
    )
    expect(() => assetHref("java\tscript:alert(1)")).toThrow(
      "Unsupported datasheet image URL",
    )
    expect(() => assetHref(" data:text/html,<svg/>")).toThrow(
      "Unsupported datasheet image URL",
    )
    expect(assetHref("  https://example.com/chip.png  ")).toBe(
      "https://example.com/chip.png",
    )
    expect(webHref("  https://tscircuit.com/docs  ")).toBe(
      "https://tscircuit.com/docs",
    )
    expect(webHref("https://tscircuit.com/\nfoo")).toBe("#")
  })

  test("drawTable falls back to equal column widths when widths sum to zero", () => {
    const pages = new Pages(
      {
        type: "datasheet_document",
        datasheet_document_id: "doc_1",
        part: "TEST-PART",
        paper_size: "letter",
      } as any,
      () => "#",
    )
    const flow = pages.add("letter", "TEST-PART")
    drawTable(pages, flow, {
      columns: ["Param", "Value"],
      widths: [0, 0],
      rows: [["VCC", "3.3V"]],
    })
    const svg = pages.pages[0]?.drawings.join("") ?? ""
    expect(svg).not.toContain("NaN")
    expect(svg).not.toContain("Infinity")
  })

  test("formatTickLabel avoids negative zero and handles descending tick spans", () => {
    expect(
      formatTickLabel(-1e-16, {
        domainMin: -5,
        domainMax: 5,
        ticks: [-5, 0, 5],
      }),
    ).toBe("0")

    expect(
      formatTickLabel(50.1234, {
        domainMin: 0,
        domainMax: 100,
        ticks: [100, 50, 0],
      }),
    ).toBe("50")
  })

  test("getViewportBounds ignores panels with non-finite dimensions instead of producing NaN/Infinity bounds", () => {
    const bounds = getViewportBounds({
      circuitJson: [
        {
          type: "pcb_panel",
          pcb_panel_id: "panel_bad",
          center: { x: Number.POSITIVE_INFINITY, y: 0 },
          width: 100,
          height: 100,
        } as unknown as AnyCircuitElement,
      ],
      drawPaddingOutsideBoard: false,
      baseBounds: {
        minX: -10,
        minY: -10,
        maxX: 10,
        maxY: 10,
        boardMinX: -10,
        boardMinY: -10,
        boardMaxX: 10,
        boardMaxY: 10,
        hasBoardBounds: true,
      },
    })

    expect(Number.isFinite(bounds.boundsMinX)).toBe(true)
    expect(bounds.boundsMinX).toBe(-10)
    expect(bounds.boundsMaxX).toBe(10)
  })

  test("ringToPathD falls back to line segment when bulge is non-finite", () => {
    const d = ringToPathD(
      [
        { x: 0, y: 0, bulge: Number.POSITIVE_INFINITY },
        { x: 10, y: 0 },
        { x: 10, y: 10 },
      ],
      identity(),
    )
    expect(d).not.toContain("NaN")
    expect(d).not.toContain("Infinity")
    expect(d).toContain("L 10 0")
  })
})
