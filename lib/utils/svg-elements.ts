import type { SvgObject } from "lib/svg-object"

export function element(
  name: string,
  attributes: Record<string, string> = {},
  children: SvgObject[] = [],
): SvgObject {
  return { name, type: "element", value: "", attributes, children }
}

export function textElement(
  name: string,
  text: string,
  attributes: Record<string, string> = {},
): SvgObject {
  // svgson escapes the first CDATA terminator in each text node.
  const children = text.split(/(?<=\]\]>)/).map((value) => ({
    name: "",
    type: "text",
    value,
    attributes: {},
    children: [],
  }))
  return element(name, attributes, children)
}
