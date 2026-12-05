import { useState } from "react"
import type { AnyCircuitElement } from "circuit-json"
import { convertCircuitJsonToPcbStackupSvg, getPcbStackupData } from "../../lib"

// Small illustrative Circuit JSON using the existing schema.
const circuit: AnyCircuitElement[] = [
  {
    type: "pcb_board",
    pcb_board_id: "board",
    center: { x: 0, y: 0 },
    width: 40,
    height: 30,
    num_layers: 4,
    thickness: 1.6,
    material: "fr4",
  },
  {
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
  },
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
const { board, layers, copper, spans } = getPcbStackupData(circuit)
const viaIds = spans.flatMap((span) => span.ids)
const viaCount = (kind: "Through" | "Blind" | "Buried") =>
  spans
    .filter((span) => span.kind === kind)
    .reduce((sum, span) => sum + span.ids.length, 0)

function StackupExample() {
  const [units, setUnits] = useState<"mm" | "mil">("mm")
  const [selectedLayerIndex, setSelectedLayerIndex] = useState<number>()
  const [selectedViaId, setSelectedViaId] = useState<string>()
  const boardThickness =
    units === "mil" ? board.thickness / 0.0254 : board.thickness
  const svg = convertCircuitJsonToPcbStackupSvg(circuit, {
    title: "PCB layer stackup",
    units,
    selectedLayerIndex,
    selectedViaId,
  })
  return (
    <div className="stackup-viewer-example">
      <style>
        {`.stackup-viewer-example { font-family: Arial, Helvetica, sans-serif; color: #35363a; padding: 16px; }
          .stackup-viewer-example h2 { font-size: 16px; font-weight: 500; margin: 0; }
          .stackup-viewer-example p { font-size: 12px; color: #77787b; margin: 8px 0 18px; }
          .stackup-viewer-example label, .stackup-viewer-example button { font-size: 12px; }
          .stackup-viewer-example select, .stackup-viewer-example button { font: inherit; border: 1px solid #c5c5c8; border-radius: 3px; background: white; padding: 4px 8px; }
          .pcb-stackup-example { height: 70vh; min-height: 320px; overflow: auto; margin-top: 14px; background: #e8e8ea; }
          .pcb-stackup-example > svg { display: block; width: 100%; min-width: 960px; height: auto; }`}
      </style>
      <h2>PCB layer stackup</h2>
      <p>
        {copper.length} copper layers ·{" "}
        {layers.filter((layer) => layer.layer_type === "dielectric").length}{" "}
        dielectrics · {boardThickness.toFixed(units === "mil" ? 2 : 4)} {units}{" "}
        · {viaCount("Through")} through / {viaCount("Blind")} blind /{" "}
        {viaCount("Buried")} buried vias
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
            const value = (
              e.currentTarget as typeof e.currentTarget & { value: string }
            ).value
            setSelectedLayerIndex(value === "" ? undefined : Number(value))
          }}
        >
          <option value="">None</option>
          {layers.map((layer, index) => (
            <option key={index} value={index}>
              {index + 1}:{" "}
              {layer.layer_type === "copper"
                ? layer.layer
                : layer.layer_type === "dielectric"
                  ? (layer.dielectric_type ?? "dielectric")
                  : "solder mask"}
            </option>
          ))}
        </select>
      </label>{" "}
      <label>
        Via{" "}
        <select
          value={selectedViaId ?? ""}
          onChange={(e) =>
            setSelectedViaId(
              (e.currentTarget as typeof e.currentTarget & { value: string })
                .value || undefined,
            )
          }
        >
          <option value="">None</option>
          {viaIds.map((viaId) => (
            <option key={viaId} value={viaId}>
              {viaId}
            </option>
          ))}
        </select>
      </label>{" "}
      <button
        type="button"
        onClick={() => {
          setSelectedLayerIndex(undefined)
          setSelectedViaId(undefined)
        }}
      >
        Clear selection
      </button>
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: SVG click selection supplements native hover tooltips. */}
      {/* biome-ignore lint/a11y/noStaticElementInteractions: Demonstrates consuming SVG metadata with event delegation. */}
      <div
        className="pcb-stackup-example"
        onClick={(event) => {
          const target = event.target as typeof event.target & {
            closest(
              selector: string,
            ): { getAttribute(name: string): string | null } | null
          }
          if (typeof target.closest !== "function") return
          const via = target.closest("[data-pcb-via-ids]")
          const layer = target.closest("[data-stackup-layer-index]")
          setSelectedViaId(
            via
              ? JSON.parse(via.getAttribute("data-pcb-via-ids")!)[0]
              : undefined,
          )
          setSelectedLayerIndex(
            layer
              ? Number(layer.getAttribute("data-stackup-layer-index"))
              : undefined,
          )
        }}
        // biome-ignore lint/security/noDangerouslySetInnerHtml: SVG generated by the renderer.
        dangerouslySetInnerHTML={{ __html: svg }}
      />
    </div>
  )
}

export default <StackupExample />
