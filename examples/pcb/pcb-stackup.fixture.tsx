import { useState } from "react"
import type {
  AnyCircuitElement,
  PcbBoard,
  PcbStackup,
  PcbVia,
} from "circuit-json"
import { convertCircuitJsonToPcbStackupSvg } from "../../lib"

// Small illustrative Circuit JSON using the existing schema.
const pcbBoard: PcbBoard = {
  type: "pcb_board",
  pcb_board_id: "board",
  center: { x: 0, y: 0 },
  width: 40,
  height: 30,
  num_layers: 4,
  thickness: 1.6,
  material: "fr4",
}
const pcbStackup: PcbStackup = {
  type: "pcb_stackup",
  pcb_stackup_id: "stackup",
  pcb_board_id: "board",
  layers: [
    { layer_type: "soldermask", thickness: 0.01 },
    { layer_type: "copper", layer: "top", thickness: 0.035 },
    {
      layer_type: "dielectric",
      dielectric_type: "prepreg",
      material_name: "FR-4",
      thickness: 0.2,
    },
    { layer_type: "copper", layer: "inner1", thickness: 0.035 },
    {
      layer_type: "dielectric",
      dielectric_type: "core",
      material_name: "FR-4",
      thickness: 1.04,
    },
    { layer_type: "copper", layer: "inner2", thickness: 0.035 },
    {
      layer_type: "dielectric",
      dielectric_type: "prepreg",
      material_name: "FR-4",
      thickness: 0.2,
    },
    { layer_type: "copper", layer: "bottom", thickness: 0.035 },
    { layer_type: "soldermask", thickness: 0.01 },
  ],
}
const pcbVias: PcbVia[] = [
  {
    type: "pcb_via",
    pcb_via_id: "through",
    x: 0,
    y: 0,
    outer_diameter: 0.6,
    hole_diameter: 0.3,
    layers: ["top", "bottom"],
  },
  {
    type: "pcb_via",
    pcb_via_id: "blind",
    x: 1,
    y: 0,
    outer_diameter: 0.6,
    hole_diameter: 0.3,
    layers: ["top", "inner1"],
  },
  {
    type: "pcb_via",
    pcb_via_id: "buried",
    x: 2,
    y: 0,
    outer_diameter: 0.6,
    hole_diameter: 0.3,
    layers: ["inner1", "inner2"],
  },
]
const circuitJson: AnyCircuitElement[] = [pcbBoard, pcbStackup, ...pcbVias]
const copperLayerCount = pcbStackup.layers.filter(
  (stackupLayer) => stackupLayer.layer_type === "copper",
).length
const dielectricLayerCount = pcbStackup.layers.filter(
  (stackupLayer) => stackupLayer.layer_type === "dielectric",
).length
const stackupThickness = pcbStackup.layers.every(
  (layer) => layer.thickness !== undefined,
)
  ? pcbStackup.layers.reduce((sum, layer) => sum + layer.thickness!, 0)
  : undefined

function formatStackupLength(
  lengthMm: number | undefined,
  units: "mm" | "mil",
) {
  if (lengthMm === undefined) return "—"
  return `${(units === "mil" ? lengthMm / 0.0254 : lengthMm).toFixed(units === "mil" ? 2 : 4)} ${units}`
}

function StackupExample() {
  const [units, setUnits] = useState<"mm" | "mil">("mm")
  const [selectedLayerIndex, setSelectedLayerIndex] = useState<number>()
  const [selectedPcbViaId, setSelectedPcbViaId] = useState<string>()
  const selectedStackupLayer =
    selectedLayerIndex === undefined
      ? undefined
      : pcbStackup.layers[selectedLayerIndex]
  const selectedPcbVia = pcbVias.find(
    (pcbVia) => pcbVia.pcb_via_id === selectedPcbViaId,
  )
  const boardThickness =
    units === "mil" ? pcbBoard.thickness / 0.0254 : pcbBoard.thickness
  const svg = convertCircuitJsonToPcbStackupSvg(circuitJson, {
    title: "PCB layer stackup",
    units,
    selectedLayerIndex,
    selectedPcbViaId,
  })
  return (
    <div className="stackup-viewer-example">
      <style>
        {`.stackup-viewer-example { font-family: Arial, Helvetica, sans-serif; color: #35363a; padding: 16px; }
          .stackup-viewer-example h2 { font-size: 18px; font-weight: 500; margin: 0; }
          .stackup-viewer-example p { font-size: 13px; color: #626367; margin: 8px 0 18px; }
          .stackup-viewer-example label, .stackup-viewer-example button { font-size: 13px; }
          .stackup-viewer-example label { display: inline-flex; align-items: center; gap: 4px; white-space: nowrap; }
          .stackup-viewer-example select, .stackup-viewer-example button { font: inherit; border: 1px solid #c5c5c8; border-radius: 3px; background: white; padding: 4px 8px; }
          .stackup-viewer-example select:focus-visible, .stackup-viewer-example button:focus-visible { outline: 2px solid #2a7fff; outline-offset: 2px; }
          .stackup-viewer-content { display: grid; grid-template-columns: minmax(0, 1fr) 220px; gap: 16px; margin-top: 14px; }
          .pcb-stackup-example { height: 70vh; min-height: 320px; overflow: auto; background: #e8e8ea; }
          .pcb-stackup-example > svg { display: block; width: 100%; min-width: 960px; height: auto; }
          .stackup-properties { padding: 12px 0 12px 16px; border-left: 1px solid #d8d8db; font-size: 13px; }
          .stackup-properties h3 { margin: 0 0 18px; font-size: 14px; font-weight: 600; }
          .stackup-properties h4 { margin: 20px 0 12px; font-size: 13px; font-weight: 600; }
          .stackup-properties dl { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 12px; margin: 0; }
          .stackup-properties dt { color: #626367; }
          .stackup-properties dd { margin: 0; text-align: right; overflow-wrap: anywhere; font-variant-numeric: tabular-nums; }
          @media (max-width: 1100px) { .stackup-viewer-content { grid-template-columns: minmax(0, 1fr); } .stackup-properties { border-left: 0; border-top: 1px solid #d8d8db; padding: 16px 0; } .stackup-properties dl { max-width: 360px; } }`}
      </style>
      <h2>PCB layer stackup</h2>
      <p>
        {copperLayerCount} copper layers · {dielectricLayerCount} dielectrics ·{" "}
        {boardThickness.toFixed(units === "mil" ? 2 : 4)} {units} ·{" "}
        {pcbVias.length} vias
      </p>
      <label>
        Units{" "}
        <select
          value={units}
          onChange={(e) =>
            setUnits(
              (
                e.currentTarget as typeof e.currentTarget & {
                  value: "mm" | "mil"
                }
              ).value,
            )
          }
        >
          <option value="mm">mm</option>
          <option value="mil">mil</option>
        </select>
      </label>{" "}
      <label>
        Layer{" "}
        <select
          value={selectedLayerIndex ?? ""}
          onChange={(e) => {
            const selectedLayerIndexText = (
              e.currentTarget as typeof e.currentTarget & { value: string }
            ).value
            setSelectedLayerIndex(
              selectedLayerIndexText === ""
                ? undefined
                : Number(selectedLayerIndexText),
            )
          }}
        >
          <option value="">None</option>
          {pcbStackup.layers.map((stackupLayer, index) => (
            <option key={index} value={index}>
              {index + 1}:{" "}
              {stackupLayer.layer_type === "copper"
                ? stackupLayer.layer
                : stackupLayer.layer_type === "dielectric"
                  ? (stackupLayer.dielectric_type ?? "dielectric")
                  : "solder mask"}
            </option>
          ))}
        </select>
      </label>{" "}
      <label>
        Via{" "}
        <select
          value={selectedPcbViaId ?? ""}
          onChange={(e) =>
            setSelectedPcbViaId(
              (e.currentTarget as typeof e.currentTarget & { value: string })
                .value || undefined,
            )
          }
        >
          <option value="">None</option>
          {pcbVias.map(({ pcb_via_id }) => (
            <option key={pcb_via_id} value={pcb_via_id}>
              {pcb_via_id}
            </option>
          ))}
        </select>
      </label>{" "}
      <button
        type="button"
        onClick={() => {
          setSelectedLayerIndex(undefined)
          setSelectedPcbViaId(undefined)
        }}
      >
        Clear selection
      </button>
      <div className="stackup-viewer-content">
        {/* biome-ignore lint/a11y/useKeyWithClickEvents: SVG click selection supplements native hover tooltips. */}
        {/* biome-ignore lint/a11y/noStaticElementInteractions: Demonstrates consuming SVG metadata with event delegation. */}
        <div
          className="pcb-stackup-example"
          onClick={(event) => {
            const svgEventTarget = event.target as typeof event.target & {
              closest(
                selector: string,
              ): { getAttribute(name: string): string | null } | null
            }
            if (typeof svgEventTarget.closest !== "function") return
            const viaSpanElement = svgEventTarget.closest("[data-pcb-via-ids]")
            const stackupLayerElement = svgEventTarget.closest(
              "[data-stackup-layer-index]",
            )
            setSelectedPcbViaId(
              viaSpanElement
                ? JSON.parse(
                    viaSpanElement.getAttribute("data-pcb-via-ids")!,
                  )[0]
                : undefined,
            )
            setSelectedLayerIndex(
              stackupLayerElement
                ? Number(
                    stackupLayerElement.getAttribute(
                      "data-stackup-layer-index",
                    ),
                  )
                : undefined,
            )
          }}
          // biome-ignore lint/security/noDangerouslySetInnerHtml: SVG generated by the renderer.
          dangerouslySetInnerHTML={{ __html: svg }}
        />
        <aside className="stackup-properties" aria-label="Stackup properties">
          <h3>{selectedStackupLayer ? "Layer properties" : "Stackup"}</h3>
          <dl>
            {selectedStackupLayer ? (
              <>
                <dt>Layer</dt>
                <dd>
                  {selectedStackupLayer.layer_type === "copper"
                    ? selectedStackupLayer.layer
                    : selectedStackupLayer.layer_type === "dielectric"
                      ? `Dielectric ${pcbStackup.layers.slice(0, selectedLayerIndex! + 1).filter((layer) => layer.layer_type === "dielectric").length}`
                      : "Solder mask"}
                </dd>
                <dt>Type</dt>
                <dd>
                  {selectedStackupLayer.layer_type === "dielectric"
                    ? selectedStackupLayer.dielectric_type === "core"
                      ? "Core"
                      : selectedStackupLayer.dielectric_type === "prepreg"
                        ? "Prepreg"
                        : "Dielectric"
                    : selectedStackupLayer.layer_type === "copper"
                      ? "Copper"
                      : "Solder mask"}
                </dd>
                <dt>Thickness</dt>
                <dd>
                  {formatStackupLength(selectedStackupLayer.thickness, units)}
                </dd>
                <dt>Material</dt>
                <dd>
                  {selectedStackupLayer.layer_type === "dielectric"
                    ? (selectedStackupLayer.material_name ?? "—")
                    : selectedStackupLayer.layer_type === "copper"
                      ? "Cu"
                      : "—"}
                </dd>
                {selectedStackupLayer.layer_type === "dielectric" &&
                  selectedStackupLayer.relative_permittivity !== undefined && (
                    <>
                      <dt>Relative permittivity</dt>
                      <dd>{selectedStackupLayer.relative_permittivity}</dd>
                    </>
                  )}
              </>
            ) : (
              <>
                <dt>Copper layers</dt>
                <dd>{copperLayerCount}</dd>
                <dt>Dielectrics</dt>
                <dd>{dielectricLayerCount}</dd>
                <dt>Thickness</dt>
                <dd>{formatStackupLength(stackupThickness, units)}</dd>
                <dt>Vias</dt>
                <dd>{pcbVias.length}</dd>
              </>
            )}
          </dl>
          {selectedPcbVia && (
            <>
              <h4>Via properties</h4>
              <dl>
                <dt>Via</dt>
                <dd>{selectedPcbVia.pcb_via_id}</dd>
                <dt>Layers</dt>
                <dd>{selectedPcbVia.layers.join(" – ")}</dd>
                <dt>Drill diameter</dt>
                <dd>
                  {formatStackupLength(selectedPcbVia.hole_diameter, units)}
                </dd>
                <dt>Outer diameter</dt>
                <dd>
                  {formatStackupLength(selectedPcbVia.outer_diameter, units)}
                </dd>
              </dl>
            </>
          )}
          {!selectedStackupLayer && !selectedPcbVia && (
            <p>Select a layer or via to see its properties.</p>
          )}
        </aside>
      </div>
    </div>
  )
}

export default <StackupExample />
