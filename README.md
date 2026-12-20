# circuit-to-svg

A TypeScript library for converting Circuit JSON to Schematic, PCB, Assembly, System and Timing Diagram SVG representations.

[Getting Started Contributor Video](https://share.cleanshot.com/6zXbLGF7)

<div align="center">
  <img src="https://api.tscircuit.com/packages/images/seveibar/led-water-accelerometer/pcb.svg" alt="PCB" height="200" />
  <img src="https://api.tscircuit.com/packages/images/seveibar/led-water-accelerometer/schematic.svg" alt="Schematic" height="200" />
</div>

```bash
npm add circuit-to-svg
# or...
bun add circuit-to-svg
```

## Overview

This library provides functionality to convert Circuit JSON into SVG (Scalable Vector Graphics) representations. It supports schematic, PCB (Printed Circuit Board), Assembly layouts, and system block diagrams.

## Timing diagrams

Use `convertCircuitJsonToTimingDiagramSvg` to render a `timing_diagram` from a Circuit JSON document. Digital states, bus words, linear analog ramps and labeled intervals all use the same proportional time axis.

```ts
import { timing_diagram } from "circuit-json"
import { convertCircuitJsonToTimingDiagramSvg } from "circuit-to-svg"

const enable = timing_diagram.parse({
  type: "timing_diagram", timing_diagram_id: "enable", duration_ms: "2ms",
  signals: [{ kind: "digital", name: "EN", points: [
    { time_ms: 0, value: 0 }, { time_ms: "500us", value: 1 },
  ] }],
})
const svg = convertCircuitJsonToTimingDiagramSvg([enable], { timingDiagramId: "enable", width: 600 })
```

An unknown digital state (`"x"`) draws a crossed band. A high-impedance state (`"z"`) draws a dashed midline. Labels that cannot fit inside a short bus segment remain available in its SVG title.

Omitting `timingDiagramId` selects the first timing diagram. The optional pixel width scales the entire figure, including its labels. See the [power-up example](tests/fixtures/timing-diagram-example.json) for a circuit with three signals and overlapping intervals.

For a datasheet diagram with an uncalibrated time axis, pass `timeAxis: "relative"` to label positions from 0 to 100 percent. Events and intervals keep their relative positions. The default `"elapsed"` shows physical time. Set `signalHeight` to give analog traces more vertical detail, or `rowGap` to adjust the spacing between signals. The defaults are 28 and 30 viewBox units, respectively.

## Installation

```bash
npm install circuit-to-svg
```

## Usage

```typescript
import { readFileSync, writeFileSync } from 'fs'
import { convertCircuitJsonToSchematicSvg } from 'circuit-to-svg'

const circuitJson = JSON.parse(readFileSync('circuit.json', 'utf8'))
const schematicSvg = convertCircuitJsonToSchematicSvg(circuitJson)

writeFileSync('schematic.svg', schematicSvg)
```

Explore the API sections below to render PCB, assembly, system, pinout, simulation, and solder paste views.

| Function | Description |
| --- | --- |
| [`convertCircuitJsonToSchematicSvg`](#convertcircuitjsontoschematicsvg) | Generate schematic SVG output from Circuit JSON. |
| [`convertCircuitJsonToSchematicSimulationSvg`](#convertcircuitjsontoschematicsimulationsvg) | Overlay simulation data on schematic diagrams. |
| [`convertCircuitJsonToPcbSvg`](#convertcircuitjsontopcbsvg) | Render PCB layouts as SVG graphics. |
| [`convertCircuitJsonToPcbStackupSvg`](#convertcircuitjsontopcbstackupsvg) | Render a physical layer cross-section with materials, thicknesses, and via spans. |
| [`convertCircuitJsonToSolderPasteMask`](#convertcircuitjsontosolderpastemask) | Create solder paste mask layers for fabrication. |
| [`convertCircuitJsonToAssemblySvg`](#convertcircuitjsontoassemblysvg) | Produce assembly view SVGs for board visualization. |
| [`convertCircuitJsonToSystemSvg`](#convertcircuitjsontosystemsvg) | Render resolved system block diagrams. |
| [`convertCircuitJsonToPinoutSvg`](#convertcircuitjsontopinoutsvg) | Build annotated pinout diagrams for boards and modules. |
| [`convertCircuitJsonToSimulationGraphSvg`](#convertcircuitjsontosimulationgraphsvg) | Plot simulation experiment results as SVG graphs. |

## API

## convertCircuitJsonToSystemSvg

`convertCircuitJsonToSystemSvg(circuitJson: AnyCircuitElement[], options?: SystemSvgOptions): string`

Requires `circuit-json` 0.0.544 or later. Renders `system_block_page`,
`system_block_group`, `system_block_component`, and `system_block_connection`
records. See the [complete Circuit JSON example](./tests/fixtures/system-block-example.json).

```typescript
import { convertCircuitJsonToSystemSvg } from 'circuit-to-svg'

const systemSvg = convertCircuitJsonToSystemSvg(circuitJson, {
  systemBlockPageId: 'overview',
  width: 1000,
})
```

![System block diagram](./tests/system/__snapshots__/nested-groups.snap.svg)

### Options

- `systemBlockPageId` – select a page by ID; defaults to the first page in document order.
- `width` and `height` – output dimensions in pixels. Defaults to width `1000`
  with height derived from the page aspect ratio. Supplying only one dimension
  derives the other; supplying both fits the page without stretching, leaving
  transparent margins if the aspect ratios differ.
- `colorOverrides` – override entries in the exported `DEFAULT_SYSTEM_COLOR_MAP`.
- `includeVersion` – add `data-circuit-to-svg-version` to the root SVG.

The page bounds, block centers and sizes, route waypoints, and
`label_anchor_center` are already resolved in Circuit JSON. Coordinates are
page-local millimeters with the origin at the page center, +X right, and +Y up.
Nested groups use the same absolute coordinates. The renderer preserves this
geometry and does not perform layout or routing. Producers should leave space
for group headings and place routes and labels clear of blocks.

Block text uses `display_name`, then `name`, then the element ID, with optional
descriptions. Text wraps and shrinks within the supplied rectangle. Page titles
and descriptions are included as accessible SVG metadata.

Connections support `forward`, `both`, and `none` directions, including self-loops.
A route endpoint's optional `cubic_bezier_control_points: [Point, Point]` defines
the cubic Bézier segment arriving at that endpoint. Endpoints without controls
use straight lines; a route may mix both. Controls use the same absolute page-local
coordinates as endpoints. Arrowheads follow curve tangents, including coincident
handles and closed loops. Labels keep their supplied positions.

Circular corners can be represented with circle-derived controls (a quarter-circle
uses handle lengths of approximately `0.55228475 * radius`). The renderer draws
the supplied controls; producers resolve corner radii and ensure page bounds
include the curves before emitting Circuit JSON.

![Circular corners and loops](./tests/system/__snapshots__/circular-corners-and-loops.snap.svg)

The independent flags control their default appearance:

| `is_signal` | `is_power` | Appearance |
| --- | --- | --- |
| `true` | `false` | Blue solid line |
| `false` | `true` | Orange dashed line |
| `true` | `true` | Purple dash-dot line |
| `false` | `false` | Gray solid line |

SVG elements retain their system IDs in `data-system-block-*-id` attributes.
Blocks also retain `data-pcb-group-id` and JSON-encoded `data-pcb-component-ids`
when supplied, so consumers can associate them with PCB views.

The selected page is validated against the Circuit JSON schemas. Missing pages,
invalid geometry, duplicate IDs, cyclic groups, and missing group or connection
endpoint references throw errors. Other pages and unrelated circuit elements
are ignored; referenced PCB records need not be present to render the diagram.

## convertCircuitJsonToSchematicSvg

`convertCircuitJsonToSchematicSvg(circuitJson: AnyCircuitElement[], options?): string`

Converts a schematic circuit description to an SVG string.

```typescript
import { convertCircuitJsonToSchematicSvg } from 'circuit-to-svg'

const schematicSvg = convertCircuitJsonToSchematicSvg(circuitJson, {
  includeVersion: true,
})
```

![Schematic grid snapshot](./tests/sch/__snapshots__/rp2040.snap.svg)

### Options

- `width` and `height` – dimensions of the output SVG. Defaults to `1200x600`.
- `grid` – enable a schematic grid (`true`) or configure cell size and labels.
- `labeledPoints` – annotate specific coordinates with helper labels.
- `colorOverrides` – override portions of the schematic color palette.
- `className` – add one or more extra classes to the root schematic `<svg>`.
- `css` – append custom CSS to the generated schematic SVG.
- `includeVersion` – if `true`, add a `data-circuit-to-svg-version` attribute to
  the root `<svg>`.
- `shouldDrawErrors` – draw pin highlights and a local message callout for
  `source_component_misconfigured_error`, `source_pin_must_be_connected_error`,
  `source_i2c_misconfigured_error`, and `source_trace_not_connected_error`
  elements that reference source ports. Only pins on the selected schematic
  sheet are highlighted; one message is displayed per error.
- `showErrorsInTextOverlay` – display error messages at the top of the SVG.
  This optional overview is independent of the local `shouldDrawErrors`
  callouts.

## convertCircuitJsonToPcbStackupSvg

`convertCircuitJsonToPcbStackupSvg(circuitJson: AnyCircuitElement[], options?): string`

Renders a board's `pcb_stackup` as a cross-section with thicknesses and via spans.

```typescript
import { convertCircuitJsonToPcbStackupSvg } from 'circuit-to-svg'

const stackupSvg = convertCircuitJsonToPcbStackupSvg(circuitJson)
```

## convertCircuitJsonToPcbSvg

`convertCircuitJsonToPcbSvg(circuitJson: AnyCircuitElement[], options?): string`

Converts a PCB layout description to an SVG string.

```typescript
import { convertCircuitJsonToPcbSvg } from 'circuit-to-svg'

const pcbSvg = convertCircuitJsonToPcbSvg(circuitJson, {
  matchBoardAspectRatio: true,
  backgroundColor: '#1e1e1e',
  showPinNumbers: true,
})
```

![PCB default snapshot](https://api.tscircuit.com/packages/images/seveibar/led-water-accelerometer/pcb.svg)

### Options

- `width` and `height` – dimensions of the output SVG. Defaults to `800x600`.
- `matchBoardAspectRatio` – if `true`, adjust the SVG dimensions so the
  resulting aspect ratio matches the `pcb_board` found in the circuit JSON.
- `backgroundColor` – fill color for the SVG background rectangle. Defaults to
  `"#000"`.
- `drawPaddingOutsideBoard` – if `false`, omit the board outline and extra
  padding around it. Defaults to `true`.
- `showPcbNotes` – if `false`, hide all `pcb_note*` overlay primitives at render
  time. Defaults to `true`.
- `showFabricationNotes` – if `false`, omit all `pcb_fabrication_note_*`
  annotations from rendering and bounds. Defaults to `true`.
- `showPinNumbers` – if `true`, annotate PCB pads with small gray pin numbers.
  Defaults to `false`.
- `showSolderPaste` – if `true`, render `pcb_solder_paste` primitives. Defaults
  to `false`.
- `shouldDrawErrors` – if `true`, display visual error indicators (red diamonds with text) for error elements in the circuit JSON. Supports:
  - `pcb_trace_error` – errors related to PCB traces
  - `pcb_footprint_overlap_error` – errors for overlapping pads, plated holes, and holes (displays error indicators at each affected element with connecting lines)
  - `pcb_pad_trace_clearance_error` – clearance errors between pads and traces
  - `pcb_via_trace_clearance_error` – clearance errors between vias and traces
  
  Defaults to `false`.
- `shouldDrawWarnings` – if `true`, display yellow component highlights and
  warning messages for supported warning elements in the circuit JSON. Supports
  `pcb_connector_not_in_accessible_orientation_warning` and
  `pcb_manual_edit_conflict_warning`. Defaults to `false`.
- `includeVersion` – if `true`, add a `data-circuit-to-svg-version` attribute to
  the root `<svg>`.

## PCB return-current simulation overlays

Requires `circuit-json` 0.0.522 or later for the return-current schemas.

Pass `simulationResultId` to render one completed
`simulation_pcb_return_current_result` alongside the actual PCB. Other simulation
results remain hidden. The selected excitation traces appear in cyan on top and
orange on bottom; referenced signal/return pads and vias retain their actual PCB
positions. Return contacts are magenta. Ordinary PCB rendering remains unchanged
when this option is omitted.

```typescript
import { convertCircuitJsonToPcbSimulationSvg } from 'circuit-to-svg'

const svg = await convertCircuitJsonToPcbSimulationSvg(circuitJson, {
  simulationResultId: 'simulation_pcb_return_current_result_0',
  layer: 'inner1',
  returnCurrent: { opacity: 0.65, showVectors: true },
})
```

The asynchronous API loads embedded plain JSON or gzip field Assets, validates
decoded arrays with the official Circuit JSON schema, and then calls
`convertCircuitJsonToPcbSvg`. Supply `resolveAsset(asset)` to read external assets
explicitly; the library never performs network or filesystem requests itself.
Only the selected result/layer's assets are loaded.

The existing synchronous `convertCircuitJsonToPcbSvg` supports the same
`simulationResultId` and `returnCurrent` options. It displays stored heatmap image
URLs directly. To render fields or current arrows synchronously, supply decoded
grids as `returnCurrent.fieldData`, indexed by
`simulation_pcb_return_current_field_id`. Missing results, missing references,
unsupported layers, and field-only results without decoded data fail explicitly.

`returnCurrent` accepts:

- `opacity` (0–1, default 0.65) and `showLegend` (default true).
- `showVectors` (default false). Arrows show current direction when the
  excitation current reaches its positive peak, with a fixed display length.
  For complex fields this uses the in-phase real component. Producers should
  normalize the complex source-current reference to its positive peak before
  exporting results. Arrows do not represent measured via-transfer currents.
- `densityRange: { min, max }` for a common linear color scale of the average
  current density through the copper thickness, in A/mm². With
  decoded fields this replaces stored images, whose color scale is baked in.
  Without a range, sampled fields use their maximum and stored images retain
  their producer's colors.
- `fieldData` for already decoded field grids.

Sampled sheet-current magnitudes in A/mm are divided by `copper_thickness` in
millimeters to produce the magnitude of the current-density vector averaged
through the foil thickness, in A/mm². This does not give the local maximum
density within the skin layer. Complex magnitudes use the Euclidean phasor norm
and include both real and imaginary components. Rows start at the PCB bottom-left;
image top-left maps to `(min_x, max_y)`. Null cells remain empty; zero-current
copper remains visible. No solver runs or frequency approximations are performed
by the renderer. Its legend reports the frequency stored in the result, or says
when frequency was not specified.

![Return-current renderer fixture](./tests/pcb/__snapshots__/pcb-return-current.snap.svg)

## convertCircuitJsonToAssemblySvg

Converts circuit JSON into an assembly view of the board and components.

```typescript
import { convertCircuitJsonToAssemblySvg } from 'circuit-to-svg'

const assemblySvg = convertCircuitJsonToAssemblySvg(circuitJson, {
  includeVersion: false,
})
```

![Assembly board snapshot](./tests/assembly/__snapshots__/first-assembly-test.snap.svg)

### Options

- `width` and `height` – dimensions of the output SVG. Defaults to `800x600`.
- `includeVersion` – if `true`, add a `data-circuit-to-svg-version` attribute to
  the root `<svg>`.

## convertCircuitJsonToPinoutSvg

Generates pinout diagrams that call out ports, pads, and holes for boards or modules.

```typescript
import { convertCircuitJsonToPinoutSvg } from 'circuit-to-svg'

const pinoutSvg = convertCircuitJsonToPinoutSvg(circuitJson)
```

![Pinout snapshot](./tests/pinout/__snapshots__/pinout-pico.snap.svg)

### Options

- `width` and `height` – dimensions of the output SVG. Defaults to `800x600`.
- `includeVersion` – if `true`, add a `data-circuit-to-svg-version` attribute to
  the root `<svg>`.

## convertCircuitJsonToSchematicSimulationSvg

Overlays simulation results directly on the rendered schematic for easy debugging.

```typescript
import { convertCircuitJsonToSchematicSimulationSvg } from 'circuit-to-svg'

const schematicSimulationSvg = convertCircuitJsonToSchematicSimulationSvg({
  circuitJson,
  simulation_experiment_id: 'simulation-experiment-id',
  simulation_transient_current_graph_ids: ['transient-current-graph-id'],
  simulation_transient_voltage_graph_ids: ['transient-graph-id'],
  schematicHeightRatio: 0.6,
})
```

![Schematic simulation snapshot](./tests/sim/__snapshots__/schematic-simulation-combined.snap.svg)

### Options

- `width` and `height` – overall SVG dimensions. Defaults to `1200x1200`.
- `schematicHeightRatio` – ratio of the SVG dedicated to the schematic view. Defaults to `0.55`.
- `schematicOptions` – forward additional schematic rendering options (except `width`, `height`, and `includeVersion`).
- `simulation_transient_current_graph_ids` – optional list of current graph IDs to render.
- `simulation_transient_voltage_graph_ids` – optional list of voltage graph IDs to render.
- `includeVersion` – if `true`, add a `data-circuit-to-svg-version` attribute to
  the root `<svg>`.
- `graphAboveSchematic` – if `true`, place the simulation graph above the
  schematic instead of below (defaults to `false`).

## convertCircuitJsonToSimulationGraphSvg

Creates standalone graphs for circuit simulation experiments.

```typescript
import { convertCircuitJsonToSimulationGraphSvg } from 'circuit-to-svg'

const simulationGraphSvg = convertCircuitJsonToSimulationGraphSvg({
  circuitJson,
  simulation_experiment_id: 'simulation-experiment-id',
  simulation_transient_current_graph_ids: ['transient-current-graph-id'],
  simulation_transient_voltage_graph_ids: ['transient-graph-id'],
})
```

![Simulation graph snapshot](./tests/sim/__snapshots__/simulation-graph.snap.svg)

### Options

- `width` and `height` – SVG dimensions for the graph. Defaults to `1200x600`.
- `simulation_transient_current_graph_ids` – optional list of current graph IDs to render.
- `simulation_transient_voltage_graph_ids` – optional list of voltage graph IDs to render.
- `includeVersion` – if `true`, add a `data-circuit-to-svg-version` attribute to
  the root `<svg>`.

### X-Ray net images

Pass resolved PCB element IDs in `xRayElementIds` to inspect one or more nets.
Selected traces, pads, vias, and plated-hole drills render at full opacity across
all copper layers. Other copper uses `hiddenLayerOpacity` (default `0.2`);
silkscreen, substrate, annotations, and unrelated drills are hidden. Empty or
omitted IDs preserve normal rendering. During X-Ray, `layer` chooses the frontmost
copper layer instead of filtering out other layers.

```typescript
const svg = convertCircuitJsonToPcbSvg(circuitJson, {
  xRayElementIds: ["pcb_trace_1", "pcb_smtpad_1", "pcb_via_1"],
  hiddenLayerOpacity: 0.05,
  layer: "top",
})
```

Resolve electrical connectivity before calling this API: IDs are element IDs,
not net names. The SVG can be rasterized with Resvg to produce the same PNG.

## convertCircuitJsonToSolderPasteMask

`convertCircuitJsonToSolderPasteMask(circuitJson: AnyCircuitElement[], options: { layer: 'top' | 'bottom'; width?; height?; includeVersion? }): string`

Produces top and bottom solder paste mask renderings suitable for stencil generation.

```typescript
import { convertCircuitJsonToSolderPasteMask } from 'circuit-to-svg'

const solderPasteMaskSvg = convertCircuitJsonToSolderPasteMask(circuitJson, {
  layer: 'top',
})
```

![Solder paste snapshot](./tests/pcb/__snapshots__/solder-paste.test.tsx.top.snap.svg)

### Options

- `layer` – `'top' | 'bottom'`, chooses which solder paste layer to render. Defaults to `'top'`.
- `width` and `height` – dimensions of the output SVG. Defaults to `800x600`.
- `includeVersion` – if `true`, add a `data-circuit-to-svg-version` attribute to
  the root `<svg>`.

### Render an authored datasheet

`convertCircuitJsonToDatasheetSvgs` returns one standalone SVG per printed page, in reading order. Regions and paper sizes use print points. Select a document by ID when the input contains several documents. Provide `pageHref` when exporting separate files with clickable cross-page references. The [timer Circuit JSON example](tests/datasheet/timer.circuit.json) shows the document, tables, pins and native schematic rows.

```ts
import { convertCircuitJsonToDatasheetSvgs } from "circuit-to-svg"

const pages = convertCircuitJsonToDatasheetSvgs(circuitJson, {
  datasheetDocumentId: "ds_timer",
  pageHref: (index) => `page-${index + 1}.svg`,
})
```

For a single page use `convertCircuitJsonToDatasheetSvg(circuitJson, { pageIndex: 0 })`. Native schematic figures use the schematic renderer. Author-supplied image and logo paths resolve relative to the exported SVG.

For printing or PDF export, open the SVG in a browser that supports text in embedded SVG images. [resvg can omit those labels](https://github.com/linebender/resvg/issues/740) on plots, pinouts and schematics.
