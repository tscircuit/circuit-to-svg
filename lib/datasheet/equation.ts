import { mathjax } from "mathjax-full/js/mathjax.js"
import { liteAdaptor } from "mathjax-full/js/adaptors/liteAdaptor.js"
import { RegisterHTMLHandler } from "mathjax-full/js/handlers/html.js"
import { TeX } from "mathjax-full/js/input/tex.js"
import { SVG } from "mathjax-full/js/output/svg.js"

const adaptor = liteAdaptor()
RegisterHTMLHandler(adaptor)
const document = mathjax.document("", {
  InputJax: new TeX({
    packages: ["base"],
    formatError: (_jax: unknown, error: Error) => {
      throw new Error(`Invalid datasheet equation: ${error.message}`)
    },
  }),
  OutputJax: new SVG({ fontCache: "none" }),
})

/** Embed vector glyphs so the PDF and offline HTML display the same notation. */
export function equationSvg(tex: string): string {
  const container = document.convert(tex, { display: true })
  const svg = adaptor.tags(container, "svg")[0]
  if (!svg) throw new Error("Could not typeset datasheet equation")
  return adaptor.outerHTML(svg)
}
