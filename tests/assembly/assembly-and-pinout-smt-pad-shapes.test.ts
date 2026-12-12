import { expect, test } from "bun:test"
import type { AnyCircuitElement, PcbSmtPad } from "circuit-json"
import {
  convertCircuitJsonToAssemblySvg,
  convertCircuitJsonToPinoutSvg,
} from "lib"
import { type INode, parseSync } from "svgson"

const board: AnyCircuitElement = {
  type: "pcb_board",
  pcb_board_id: "board",
  center: { x: 0, y: 0 },
  width: 28,
  height: 18,
  num_layers: 2,
  material: "fr4",
  thickness: 1.6,
}

const pads: PcbSmtPad[] = [
  // Row 1 (y = 5): rectangular corner_radius / rect_border_radius / sharp controls
  {
    type: "pcb_smtpad",
    pcb_smtpad_id: "rect_corner_radius",
    shape: "rect",
    x: -14,
    y: 5,
    width: 3.2,
    height: 2.0,
    corner_radius: 0.6,
    layer: "top",
    pcb_port_id: "pcb_port_left",
  },
  {
    type: "pcb_smtpad",
    pcb_smtpad_id: "rect_border_radius",
    shape: "rect",
    x: -5,
    y: 5,
    width: 3.2,
    height: 2.0,
    rect_border_radius: 0.5,
    layer: "top",
  },
  {
    type: "pcb_smtpad",
    pcb_smtpad_id: "rect_sharp",
    shape: "rect",
    x: 4,
    y: 5,
    width: 3.2,
    height: 2.0,
    layer: "top",
  },
  {
    type: "pcb_smtpad",
    pcb_smtpad_id: "rect_zero_override",
    shape: "rect",
    x: 10,
    y: 5,
    width: 3.2,
    height: 2.0,
    corner_radius: 0,
    rect_border_radius: 0.5,
    layer: "top",
  },

  // Row 2 (y = 0): rotated_rect + rotated_pill + pill
  {
    type: "pcb_smtpad",
    pcb_smtpad_id: "rotated_rect_30",
    shape: "rotated_rect",
    x: -9,
    y: 0,
    width: 3.2,
    height: 2.0,
    corner_radius: 0.6,
    ccw_rotation: 30,
    layer: "top",
  },
  {
    type: "pcb_smtpad",
    pcb_smtpad_id: "rotated_rect_0",
    shape: "rotated_rect",
    x: -2,
    y: 0,
    width: 3.2,
    height: 2.0,
    corner_radius: 0.6,
    ccw_rotation: 0,
    layer: "top",
  },
  {
    type: "pcb_smtpad",
    pcb_smtpad_id: "pill_0",
    shape: "pill",
    x: 5,
    y: 0,
    width: 3.4,
    height: 1.6,
    radius: 0.8,
    layer: "top",
  },
  {
    type: "pcb_smtpad",
    pcb_smtpad_id: "rotated_pill_45",
    shape: "rotated_pill",
    x: 14,
    y: 0,
    width: 3.4,
    height: 1.6,
    radius: 0.8,
    ccw_rotation: 45,
    layer: "top",
    pcb_port_id: "pcb_port_right",
  },

  // Row 3 (y = -5): rotated_pill 0 deg, circle, polygon controls
  {
    type: "pcb_smtpad",
    pcb_smtpad_id: "rotated_pill_0",
    shape: "rotated_pill",
    x: -8,
    y: -5,
    width: 3.4,
    height: 1.6,
    radius: 0.8,
    ccw_rotation: 0,
    layer: "top",
  },
  {
    type: "pcb_smtpad",
    pcb_smtpad_id: "circle_pad",
    shape: "circle",
    x: 0,
    y: -5,
    radius: 0.9,
    layer: "top",
  },
  {
    type: "pcb_smtpad",
    pcb_smtpad_id: "polygon_pad",
    shape: "polygon",
    points: [
      { x: 6, y: -5.8 },
      { x: 9.2, y: -5.8 },
      { x: 8.6, y: -4.2 },
      { x: 6.6, y: -4.2 },
    ],
    layer: "top",
  },
]

const pinoutPorts: AnyCircuitElement[] = [
  {
    type: "source_port",
    source_port_id: "source_port_left",
    name: "RECT_R06",
  },
  {
    type: "pcb_port",
    pcb_port_id: "pcb_port_left",
    source_port_id: "source_port_left",
    x: -14,
    y: 5,
    layers: ["top"],
    is_board_pinout: true,
  } as AnyCircuitElement,
  {
    type: "source_port",
    source_port_id: "source_port_right",
    name: "RPILL_45",
  },
  {
    type: "pcb_port",
    pcb_port_id: "pcb_port_right",
    source_port_id: "source_port_right",
    x: 14,
    y: 0,
    layers: ["top"],
    is_board_pinout: true,
  } as AnyCircuitElement,
]

const circuitJson: AnyCircuitElement[] = [board, ...pads, ...pinoutPorts]

function collectNodes(node: INode, pred: (n: INode) => boolean): INode[] {
  const out: INode[] = []
  if (pred(node)) out.push(node)
  for (const child of node.children ?? []) {
    out.push(...collectNodes(child, pred))
  }
  return out
}

const converters = [
  {
    name: "assembly",
    padClass: "assembly-pad",
    render: (soup: AnyCircuitElement[]) =>
      convertCircuitJsonToAssemblySvg(soup, {}),
  },
  {
    name: "pinout",
    padClass: "pinout-pad",
    render: (soup: AnyCircuitElement[]) => convertCircuitJsonToPinoutSvg(soup),
  },
] as const

for (const { name, padClass, render } of converters) {
  test(`${name} SVG renders all SMT pad shapes, rotations, and corner radii`, async () => {
    const svg = render(circuitJson)
    expect(svg).not.toContain("NaN")

    const root = parseSync(svg)
    const padNodes = collectNodes(root, (n) =>
      (n.attributes.class ?? "").split(" ").includes(padClass),
    )
    expect(padNodes).toHaveLength(pads.length)

    const rectNodes = padNodes.filter((n) => n.name === "rect")
    const circleNodes = padNodes.filter((n) => n.name === "circle")
    const polygonNodes = padNodes.filter((n) => n.name === "polygon")
    expect(rectNodes).toHaveLength(9)
    expect(circleNodes).toHaveLength(1)
    expect(polygonNodes).toHaveLength(1)

    await expect(svg).toMatchSvgSnapshot(
      import.meta.path,
      `assembly-and-pinout-smt-pad-shapes.${name}`,
    )
  })

  test(`${name} SVG accurately scales corner_radius, rect_border_radius, sharp controls, and rotated_pill`, () => {
    const getSinglePadRect = (pad: PcbSmtPad) => {
      const svg = render([board, pad])
      expect(svg).not.toContain("NaN")
      const nodes = collectNodes(
        parseSync(svg),
        (n) =>
          n.name === "rect" &&
          (n.attributes.class ?? "").split(" ").includes(padClass),
      )
      expect(nodes).toHaveLength(1)
      return nodes[0]!.attributes
    }

    // 1. corner_radius on rect & rotated_rect (0 deg and 30 deg)
    for (const pad of [pads[0]!, pads[4]!, pads[5]!]) {
      const attrs = getSinglePadRect(pad)
      expect(Number(attrs.rx) / Number(attrs.width)).toBeCloseTo(0.6 / 3.2)
      expect(Number(attrs.ry) / Number(attrs.height)).toBeCloseTo(0.6 / 2.0)
    }

    // 2. rotated_rect (30 deg) centers around local origin and rotates -30
    const rotRectAttrs = getSinglePadRect(pads[4]!)
    expect(Number(rotRectAttrs.x)).toBeCloseTo(-Number(rotRectAttrs.width) / 2)
    expect(Number(rotRectAttrs.y)).toBeCloseTo(-Number(rotRectAttrs.height) / 2)
    expect(rotRectAttrs.transform).toContain("rotate(-30)")

    // 3. legacy rect_border_radius fallback
    const borderAttrs = getSinglePadRect(pads[1]!)
    expect(Number(borderAttrs.rx) / Number(borderAttrs.width)).toBeCloseTo(
      0.5 / 3.2,
    )
    expect(Number(borderAttrs.ry) / Number(borderAttrs.height)).toBeCloseTo(
      0.5 / 2.0,
    )

    // 4. absent corner_radius and corner_radius: 0 override remain sharp
    for (const pad of [pads[2]!, pads[3]!]) {
      const sharpAttrs = getSinglePadRect(pad)
      expect(sharpAttrs.rx).toBeUndefined()
      expect(sharpAttrs.ry).toBeUndefined()
    }

    // 5. rotated_pill (45 deg) centers around origin, scales rx/ry, rotates -45
    const rotPill45Attrs = getSinglePadRect(pads[7]!)
    expect(Number(rotPill45Attrs.x)).toBeCloseTo(
      -Number(rotPill45Attrs.width) / 2,
    )
    expect(Number(rotPill45Attrs.y)).toBeCloseTo(
      -Number(rotPill45Attrs.height) / 2,
    )
    expect(
      Number(rotPill45Attrs.rx) / Number(rotPill45Attrs.width),
    ).toBeCloseTo(0.8 / 3.4)
    expect(
      Number(rotPill45Attrs.ry) / Number(rotPill45Attrs.height),
    ).toBeCloseTo(0.8 / 1.6)
    expect(rotPill45Attrs.transform).toContain("rotate(-45)")

    // 6. rotated_pill (0 deg) renders unrotated pill rect with rx/ry
    const rotPill0Attrs = getSinglePadRect(pads[8]!)
    expect(rotPill0Attrs.transform).toBeUndefined()
    expect(Number(rotPill0Attrs.rx) / Number(rotPill0Attrs.width)).toBeCloseTo(
      0.8 / 3.4,
    )
    expect(Number(rotPill0Attrs.ry) / Number(rotPill0Attrs.height)).toBeCloseTo(
      0.8 / 1.6,
    )
  })
}
