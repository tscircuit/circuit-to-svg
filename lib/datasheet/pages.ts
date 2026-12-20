import type { DatasheetDocument } from "circuit-json"
import { escape } from "./draw"
import {
  type DatasheetInline,
  anchor,
  assetHref,
  plain,
  textLine,
  webHref,
  wrapRuns,
} from "./text"

type Paper = "letter" | "a4" | "a4_landscape"
const paperSizes: Record<Paper, [number, number]> = {
  letter: [612, 792],
  a4: [595.28, 841.89],
  a4_landscape: [841.89, 595.28],
}
export const margin = 40
export const top = 62
const lineSpacing = 1.38
export interface Flow {
  page: number
  x: number
  y: number
  width: number
  bottom?: number
}
interface Page {
  paper: Paper
  width: number
  height: number
  title: string
  drawings: string[]
}

export class Pages {
  pages: Page[] = []
  targets = new Map<string, number>()
  constructor(
    readonly document: DatasheetDocument,
    readonly hrefFor: (id: string) => string,
  ) {}

  add(
    paper: Paper = this.document.paper_size,
    title = this.document.part,
  ): Flow {
    const [width, height] = paperSizes[paper]
    this.pages.push({ paper, width, height, title, drawings: [] })
    return {
      page: this.pages.length - 1,
      x: margin,
      y: top,
      width: width - 2 * margin,
    }
  }
  next(flow: Flow) {
    if (flow.bottom !== undefined)
      throw new Error("Datasheet content exceeds its positioned region")
    const current = this.pages[flow.page]!
    if (!this.pages[flow.page + 1]) this.add(current.paper, current.title)
    flow.page++
    flow.y = top
  }
  reserve(flow: Flow, height: number) {
    const bottom = flow.bottom ?? this.pages[flow.page]!.height - margin
    if (flow.y + height <= bottom + 0.01) return
    if (height > bottom - top && flow.bottom === undefined)
      throw new Error("A datasheet item is taller than a printable page")
    this.next(flow)
  }
  put(flow: Flow, svg: string) {
    this.pages[flow.page]!.drawings.push(svg)
  }
  mark(flow: Flow, id: string) {
    this.targets.set(id, flow.page)
    this.put(
      flow,
      `<g id="${anchor(id)}" transform="translate(${flow.x} ${flow.y})"/>`,
    )
  }
  linesHeight(flow: Flow, runs: DatasheetInline[], size = 10, gap = 5) {
    return wrapRuns(runs, flow.width, size).length * size * lineSpacing + gap
  }
  lines(flow: Flow, runs: DatasheetInline[], size = 10, gap = 5) {
    for (const line of wrapRuns(runs, flow.width, size)) {
      this.reserve(flow, size * lineSpacing)
      this.put(flow, textLine(line, flow.x, flow.y + size, size, this.hrefFor))
      flow.y += size * lineSpacing
    }
    flow.y += gap
  }
  title(flow: Flow) {
    const d = this.document
    this.lines(flow, plain(d.title, "strong"), 22, 5)
    if (d.subtitle) this.lines(flow, plain(d.subtitle), 12, 6)
    flow.y += 5
  }
  finish() {
    const d = this.document
    return this.pages.map((p, i) => {
      let logo = ""
      if (d.logo_src && d.logo_alt) {
        const img = `<image x="${margin}" y="18" width="112" height="24" preserveAspectRatio="xMinYMid meet" xlink:href="${assetHref(d.logo_src)}"><title>${escape(d.logo_alt)}</title></image>`
        logo = d.logo_href
          ? `<a href="${webHref(d.logo_href)}">${img}</a>`
          : img
      }
      const footer = [
        d.author,
        d.source_code,
        d.source_edition,
        `Rev ${d.revision}`,
        d.date,
      ]
        .filter(Boolean)
        .join(" · ")
      const credit = textLine(
        plain(footer),
        margin,
        p.height - 19,
        8,
        this.hrefFor,
      )
      return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${p.width}pt" height="${p.height}pt" viewBox="0 0 ${p.width} ${p.height}" role="img" aria-labelledby="page-title"><title id="page-title">${escape(d.title)} — ${i + 1} / ${this.pages.length}</title><rect width="100%" height="100%" fill="white"/><g font-family="Arial,Helvetica,sans-serif" fill="#1b2024">${logo}<text x="${p.width - margin}" y="35" text-anchor="end" font-size="12" font-weight="bold">${escape(p.title)}</text><path d="M${margin} 47H${p.width - margin} M${margin} ${p.height - 33}H${p.width - margin}" stroke="#535c63" stroke-width=".7"/>${p.drawings.join("")}${d.source_url ? `<a href="${webHref(d.source_url)}">${credit}</a>` : credit}<text x="${p.width - margin}" y="${p.height - 19}" text-anchor="end" font-size="8">${i + 1} / ${this.pages.length}</text></g></svg>`
    })
  }
}
