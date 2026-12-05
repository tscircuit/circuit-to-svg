# Stackup fixture sources

The viewer example and physical SVG snapshots use projections of native KiCad
boards. Their board dimensions, layer thicknesses, materials, dielectric
properties, and via geometry are sourced from the files below. These projections
retain the board and **every native via**; they are not complete electrical
netlists and do not include component, trace, or net records.

| Fixture | Native source | Copper layers | Native vias |
| --- | --- | --- | --- |
| `ddr5-testbed-stackup.json` | [Antmicro DDR5 Testbed, pinned commit](https://github.com/antmicro/ddr5-testbed/blob/5db9286b45b5ad9b44f2d82230609038476f95b9/ddr5-testbed.kicad_pcb) | 6 | 180 |
| `joule-thief-stackup.json` | [Suneater Labs Joule Thief R1, existing importer fixture at its introducing commit](https://github.com/tscircuit/kicad-to-circuit-json/blob/6241493d2241d0d380151162f94badf199c2c264/tests/repros/repro01-joule-thief/joule-thief.kicad_pcb) | 2 | 32 |

Antmicro also documents its board at the [hardware portal](https://openhardware.antmicro.com/boards/ddr5-testbed/).
The Joule Thief attribution and revision are in the source file's title block;
its original hardware publication has not been independently established.
Neither fixture proves that a board was fabricated or measures its construction.

Each adjacent `.provenance.json` records the immutable source URL, native-file
SHA-256, converter/parser/schema versions, canonical JSON SHA-256, and via count.
The generation script verifies the native-file hashes before importing. Tests
verify the JSON hashes, via counts, schema validity, and preservation of every
supplied key and value after schema parsing, including nested layer fields.

## Reproduction and mapping

```sh
bun install --frozen-lockfile
bun scripts/generate-stackup-fixtures.ts
```

This downloads the pinned source files. Normal tests use the committed JSON
and do not require network access.

`kicad-to-circuit-json@0.0.154` provides board dimensions and vias, but does **not**
emit `pcb_stackup`. The fixture script therefore explicitly maps the native
`setup/stackup` through `kicadts@0.0.53` into the published Circuit JSON schema:

| Native KiCad value | Existing Circuit JSON field |
| --- | --- |
| Copper layer name | `layer_type: "copper"`, `layer: "top" / "innerN" / "bottom"` |
| Core or prepreg type | `layer_type: "dielectric"`, `dielectric_type` |
| F.Mask / B.Mask | `layer_type: "soldermask"` |
| `thickness` (mm) | `thickness` (mm) |
| `material` | `material_name` |
| `epsilon_r` | `relative_permittivity` |
| `loss_tangent` | `loss_tangent` |

Silkscreen and paste are excluded because the schema does not define them as
physical stackup layer types. Missing values are not filled in. IDs are assigned
by the importer or fixture generator; they are identifiers, not physical data.
This is a fixture extraction step, not evidence that the importer automatically
supplies physical stackups to a downstream viewer.

## Other test inputs

- `tests/fixtures/synthetic-six-layer-stackup.json` is explicitly hand-authored
  and used only for validation, ownership, and legacy-via unit cases. Deliberate
  invalid inputs remain in the rejection tests. These are not board evidence.
- The inferred snapshots withhold the native boards' physical stackup records
  to exercise missing-data behavior. Board and via values are retained.
- `tests/assets/am3352-six-layer.circuit.json.gz` is an existing **generated
  tscircuit routing proof**, not verified imported or fabricated hardware. Its
  decompressed SHA-256 matches `tests/assets/am3352-six-layer.md`. It contains no
  physical stackup. Its historical `pcb_board.source_board_id` is not in the
  current board schema. A full schema audit also finds historical extension
  fields on traces and pours. It is no longer used in the stackup tests or
  example. Existing uses elsewhere in this repository are unchanged.
- The earlier hand-transcribed Altium two-layer example has been removed. The
  browser view supplied a visual reference, not a Circuit JSON import.
