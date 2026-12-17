export interface EyeWindowPoint {
  /** Position inside the window, in unit intervals from 0 to 2. */
  unitIntervals: number
  voltage: number
}

/**
 * Cut a recorded waveform into overlapping windows two unit intervals wide,
 * one starting at every unit interval boundary after `offsetMs`. Only windows
 * that lie completely inside the recording and the eye's time range are kept.
 * Recorded samples are kept as they are; only the window edges are
 * interpolated between the neighbouring samples.
 */
export function foldWaveformIntoEyeWindows({
  timestampsMs,
  voltageLevels,
  unitIntervalMs,
  offsetMs,
  startTimeMs,
  endTimeMs,
}: {
  timestampsMs: number[]
  voltageLevels: number[]
  unitIntervalMs: number
  offsetMs: number
  startTimeMs: number
  endTimeMs: number
}): EyeWindowPoint[][] {
  const firstTimestampMs = timestampsMs[0]!
  const lastTimestampMs = timestampsMs[timestampsMs.length - 1]!
  const earliestMs = Math.max(startTimeMs, firstTimestampMs, offsetMs)
  const latestMs = Math.min(endTimeMs, lastTimestampMs)
  const firstWindowIndex = Math.ceil(
    (earliestMs - offsetMs) / unitIntervalMs - 1e-9,
  )
  const lastWindowIndex = Math.floor(
    (latestMs - offsetMs) / unitIntervalMs - 2 + 1e-9,
  )

  const windows: EyeWindowPoint[][] = []
  let sampleIndex = 0
  for (
    let windowIndex = firstWindowIndex;
    windowIndex <= lastWindowIndex;
    windowIndex++
  ) {
    const windowStartMs = offsetMs + windowIndex * unitIntervalMs
    const windowEndMs = windowStartMs + 2 * unitIntervalMs
    while (timestampsMs[sampleIndex + 1]! <= windowStartMs) sampleIndex++

    const window: EyeWindowPoint[] = [
      {
        unitIntervals: 0,
        voltage: getVoltageAtTime(timestampsMs, voltageLevels, windowStartMs),
      },
    ]
    for (
      let index = sampleIndex + 1;
      timestampsMs[index]! < windowEndMs;
      index++
    ) {
      window.push({
        unitIntervals: (timestampsMs[index]! - windowStartMs) / unitIntervalMs,
        voltage: voltageLevels[index]!,
      })
    }
    window.push({
      unitIntervals: 2,
      voltage: getVoltageAtTime(timestampsMs, voltageLevels, windowEndMs),
    })
    windows.push(window)
  }
  return windows
}

function getVoltageAtTime(
  timestampsMs: number[],
  voltageLevels: number[],
  timeMs: number,
): number {
  const rightIndex = timestampsMs.findIndex(
    (timestampMs) => timestampMs >= timeMs,
  )
  if (rightIndex <= 0) return voltageLevels[Math.max(0, rightIndex)]!
  const leftTimeMs = timestampsMs[rightIndex - 1]!
  const rightTimeMs = timestampsMs[rightIndex]!
  const leftVoltage = voltageLevels[rightIndex - 1]!
  const rightVoltage = voltageLevels[rightIndex]!
  return (
    leftVoltage +
    ((rightVoltage - leftVoltage) * (timeMs - leftTimeMs)) /
      (rightTimeMs - leftTimeMs)
  )
}
