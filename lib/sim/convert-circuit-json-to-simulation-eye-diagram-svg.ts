import type { AnyCircuitElement } from "circuit-json"
import { CIRCUIT_TO_SVG_VERSION } from "lib/package-version"
import type { SvgObject } from "lib/svg-object"
import { colorMap } from "lib/utils/colors"
import { getSoftwareUsedString } from "lib/utils/get-software-used-string"
import { stringifySvg } from "lib/utils/stringify-svg"
import { foldWaveformIntoEyeWindows } from "./simulation-eye-diagram-svg/fold-waveform-into-eye-windows"
import {
  getEyeDiagramReceiverWaveforms,
  getSimulationEyeDiagram,
} from "./simulation-eye-diagram-svg/get-eye-diagram-receiver-waveforms"
import { createAxes } from "./simulation-graph-svg/create-axes"
import { buildAxisInfo } from "./simulation-graph-svg/create-axes/build-axis-info"
import { createBackgroundRect } from "./simulation-graph-svg/create-axes/create-background-rect"
import { createDefsNode } from "./simulation-graph-svg/create-axes/create-defs-node"
import { createGridLines } from "./simulation-graph-svg/create-axes/create-grid-lines"
import { createLinearScale } from "./simulation-graph-svg/create-axes/create-linear-scale"
import { createPlotBackground } from "./simulation-graph-svg/create-axes/create-plot-background"
import { createStyleNode } from "./simulation-graph-svg/create-axes/create-style-node"
import { createLegend } from "./simulation-graph-svg/create-legend"
import { getLegendBounds } from "./simulation-graph-svg/create-legend/get-legend-bounds"
import {
  type AxisInfo,
  DEFAULT_HEIGHT,
  DEFAULT_WIDTH,
  FALLBACK_LINE_COLOR,
  MARGIN,
  createClipPathId,
  formatNumber,
  svgElement,
  textNode,
} from "./simulation-graph-svg/simulation-graph-svg-shared"

export interface SimulationEyeDiagramSvgOptions {
  /** Defaults to the first simulation_eye_diagram in the Circuit JSON. */
  simulationEyeDiagramId?: string
  width?: number
  height?: number
  includeVersion?: boolean
}

const UNIT_INTERVAL_AXIS: AxisInfo = {
  domainMin: 0,
  domainMax: 2,
  ticks: [0, 0.5, 1, 1.5, 2],
  tickLabelOverrides: new Map([
    [0, "0"],
    [0.5, "0.5 UI"],
    [1, "1 UI"],
    [1.5, "1.5 UI"],
    [2, "2 UI"],
  ]),
}

/** Draw one simulation_eye_diagram: every receiver waveform folded into two-unit-interval windows. */
export function convertCircuitJsonToSimulationEyeDiagramSvg(
  circuitJson: AnyCircuitElement[],
  options: SimulationEyeDiagramSvgOptions = {},
): string {
  const { width = DEFAULT_WIDTH, height = DEFAULT_HEIGHT } = options
  const eyeDiagram = getSimulationEyeDiagram(
    circuitJson,
    options.simulationEyeDiagramId,
  )
  const palette = colorMap.simulation_palette

  const eyeTraces = getEyeDiagramReceiverWaveforms(circuitJson, eyeDiagram).map(
    ({ channel, receiverIndex, waveform }, index) => {
      const unitIntervalMs = 1000 / channel.bit_rate_bps
      const windows = foldWaveformIntoEyeWindows({
        timestampsMs: waveform.timestamps_ms,
        voltageLevels: waveform.voltage_levels,
        unitIntervalMs,
        offsetMs: channel.offset_ms,
        // circuit-json: an omitted start skips startup settling. Like the
        // simulation charts viewer, that skips the first two unit intervals.
        startTimeMs:
          eyeDiagram.start_time_ms ?? channel.offset_ms + 2 * unitIntervalMs,
        endTimeMs: eyeDiagram.end_time_ms ?? Number.POSITIVE_INFINITY,
      })
      if (windows.length === 0) {
        throw new Error(
          `simulation_signal_waveform_result "${waveform.simulation_signal_waveform_result_id}" has no complete two-unit-interval window inside simulation_eye_diagram "${eyeDiagram.simulation_eye_diagram_id}"`,
        )
      }
      return {
        waveform,
        windows,
        label: `${channel.name} · receiver ${receiverIndex + 1}`,
        color: palette[index % palette.length] ?? FALLBACK_LINE_COLOR,
      }
    },
  )

  const valueAxis = buildAxisInfo(
    eyeTraces.flatMap(({ windows }) =>
      windows.flatMap((window) => window.map((point) => point.voltage)),
    ),
    true,
  )
  const legendBounds = getLegendBounds({ graphs: eyeTraces, width, height })
  const plotLeft = MARGIN.left
  const plotWidth = Math.max(1, width - MARGIN.left - MARGIN.right)
  const plotHeight = Math.max(1, height - MARGIN.top - MARGIN.bottom)
  const scaleX = createLinearScale(0, 2, plotLeft, plotLeft + plotWidth)
  const scaleY = createLinearScale(
    valueAxis.domainMin,
    valueAxis.domainMax,
    MARGIN.top + plotHeight,
    MARGIN.top,
  )
  const clipPathId = createClipPathId(eyeDiagram.simulation_eye_diagram_id)

  const windowPaths: SvgObject[] = eyeTraces.flatMap(
    ({ waveform, windows, color }) =>
      windows.map((window) =>
        svgElement("path", {
          class: "eye-window",
          d: window
            .map(
              (point, pointIndex) =>
                `${pointIndex === 0 ? "M" : "L"} ${formatNumber(scaleX(point.unitIntervals))} ${formatNumber(scaleY(point.voltage))}`,
            )
            .join(" "),
          fill: "none",
          stroke: color,
          "stroke-width": "1.5",
          "stroke-opacity": "0.5",
          "data-simulation-signal-waveform-result-id":
            waveform.simulation_signal_waveform_result_id,
        }),
      ),
  )

  const softwareUsedString = getSoftwareUsedString(circuitJson)
  const svgObject = svgElement(
    "svg",
    {
      xmlns: "http://www.w3.org/2000/svg",
      width: legendBounds.width.toString(),
      height: legendBounds.height.toString(),
      style: `background-color: ${colorMap.schematic.background}`,
      viewBox: `0 0 ${formatNumber(legendBounds.width)} ${formatNumber(legendBounds.height)}`,
      "data-simulation-eye-diagram-id": eyeDiagram.simulation_eye_diagram_id,
      ...(softwareUsedString && {
        "data-software-used-string": softwareUsedString,
      }),
      ...(options.includeVersion && {
        "data-circuit-to-svg-version": CIRCUIT_TO_SVG_VERSION,
      }),
    },
    [
      createStyleNode(),
      createBackgroundRect(legendBounds.width, legendBounds.height),
      createDefsNode(clipPathId, plotLeft, plotWidth, plotHeight),
      createPlotBackground(plotLeft, plotWidth, plotHeight),
      createGridLines({
        timeAxis: UNIT_INTERVAL_AXIS,
        valueAxis,
        scaleX,
        scaleY,
        plotLeft,
        plotWidth,
        plotHeight,
      }),
      svgElement(
        "g",
        { class: "eye-windows", "clip-path": `url(#${clipPathId})` },
        windowPaths,
      ),
      createAxes({
        timeAxis: UNIT_INTERVAL_AXIS,
        valueAxis,
        graphs: [],
        scaleX,
        scaleY,
        plotLeft,
        plotWidth,
        plotHeight,
        yAxisTitle: "Voltage (V)",
        xAxisTitle: "Time within two unit intervals",
        usesScopeTraceDisplay: false,
      }),
      createLegend(eyeTraces, width),
      svgElement(
        "text",
        {
          class: "chart-title",
          x: formatNumber(legendBounds.width / 2),
          y: formatNumber(MARGIN.top - 40),
          "text-anchor": "middle",
        },
        [textNode(eyeDiagram.name)],
      ),
    ],
  )

  return stringifySvg(svgObject)
}
