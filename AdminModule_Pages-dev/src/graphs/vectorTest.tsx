import { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import { Stage, Layer, Line, Text, Group, Arrow, Circle } from 'react-konva';
import { useApp } from '@context/AppContext';
import Holder from '@components/global/Holder';
import ChartSkeleton from '@components/skeletons/ChartSkeleton';
import html2canvas from 'html2canvas';

interface VectorDiagramProps {
  width?: number;
  height?: number;
  autoSize?: boolean;
  magnitude?: number;
  animate?: boolean;
  durationMs?: number;
  vrValue?: number;
  vbValue?: number;
  vyValue?: number;
  irValue?: number;
  ibValue?: number;
  iyValue?: number;
  defaultVrAngle?: number;
  defaultVbAngle?: number;
  defaultVyAngle?: number;
  defaultVrLabel?: string;
  defaultVbLabel?: string;
  defaultVyLabel?: string;
  customDashedVrAngle?: number;
  customDashedVbAngle?: number;
  customDashedVyAngle?: number;
  useCustomDashedAngles?: boolean;
  showHeader?: boolean;
  headerTitle?: string;
  prependTimeRangeInTitle?: boolean;
  availableTimeRanges?: string[];
  initialTimeRange?: string;
  onTimeRangeChange?: (range: string) => void;
  onDownload?: (format: 'png' | 'excel') => void;
  showDownloadButton?: boolean;
  onClick?: (vectorName: string) => void;
  enableHover?: boolean;
  isLoading?: boolean;
  showLabels?: boolean;
  showAngles?: boolean;
  showStatsSection?: boolean;
  statsSectionPosition?: 'right' | 'left' | 'bottom' | 'top';
  textColor?: string;
  centerColor?: string;
}

export default function VectorDiagram({
  width: propWidth,
  height: propHeight,
  autoSize = false,
  animate = true,
  durationMs = 1200,
  vrValue = 100,
  vbValue = 100,
  vyValue = 100,
  irValue = 50,
  ibValue = 50,
  iyValue = 50,
  defaultVrAngle,
  defaultVbAngle,
  defaultVyAngle,
  defaultVrLabel,
  defaultVbLabel,
  defaultVyLabel,
  customDashedVrAngle,
  customDashedVbAngle,
  customDashedVyAngle,
  useCustomDashedAngles = false,

  showHeader = false,
  headerTitle = 'Vector Diagram',
  prependTimeRangeInTitle = true,
  availableTimeRanges = [],
  initialTimeRange = '',
  onTimeRangeChange = () => {},
  showDownloadButton = false,
  onDownload = () => {},

  onClick,
  enableHover = true,
  isLoading = false,

  showLabels = true,
  showAngles = true,
  showStatsSection = true,
  statsSectionPosition = 'bottom',
  textColor = '#374151',
  centerColor = '#dc2626',
}: VectorDiagramProps) {
  const { isDarkMode } = useApp();

  const containerRef = useRef<HTMLDivElement>(null);

  const [dimensions, setDimensions] = useState({
    width: propWidth || 320,
    height: propHeight || 280,
  });

  const width = propWidth ?? (autoSize ? dimensions.width : 320);
  const height = propHeight ?? (autoSize ? dimensions.height : 280);

  const center = { x: width / 2, y: height / 2 };
  const axisLen = Math.min(width, height) / 3; // More conservative scaling to ensure all vectors fit within bounds

  const defaultAnglesDeg = {
    VR: defaultVrAngle ?? -120, // Use prop to set -120°
    VY: defaultVyAngle ?? 0, // Use prop to set 0°
    VB: defaultVbAngle ?? 120, // Use prop to set 120°
  };

  const defaultLabels = {
    VR: defaultVrLabel ?? 'VR',
    VY: defaultVyLabel ?? 'VY',
    VB: defaultVbLabel ?? 'VB',
  };

  const colors = { VR: '#dc2626', VY: '#2563eb', VB: '#059669' };
  const getDashedLineAngle = (value: number, baseAngle: number, vectorName: string) => {
    if (useCustomDashedAngles) {
      if (vectorName === 'VR' && customDashedVrAngle !== undefined) {
        return baseAngle + animatedDashedVrAngle;
      }
      if (vectorName === 'VY' && customDashedVyAngle !== undefined) {
        return baseAngle + animatedDashedVyAngle;
      }
      if (vectorName === 'VB' && customDashedVbAngle !== undefined) {
        return baseAngle + animatedDashedVbAngle;
      }
    }

    const voltageMagnitude = Math.abs(value);
    const normalizedVoltage = voltageMagnitude / 100;
    const minAngle = 15;
    const maxAngle = 45;
    const dynamicOffset = minAngle + normalizedVoltage * (maxAngle - minAngle);
    const offset = value < 0 ? -dynamicOffset : dynamicOffset;
    return baseAngle + offset;
  };

  const [progress, setProgress] = useState(animate ? 0 : 1);
  const [selectedTimeRange, setSelectedTimeRange] = useState(initialTimeRange);
  const [hoveredVector, setHoveredVector] = useState<string | null>(null);
  const [animatedDashedVrAngle, setAnimatedDashedVrAngle] = useState(0);
  const [animatedDashedVbAngle, setAnimatedDashedVbAngle] = useState(0);
  const [animatedDashedVyAngle, setAnimatedDashedVyAngle] = useState(0);
  const rafRef = useRef(0);
  const dashedLineRafRef = useRef(0);
  const downloadRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!autoSize || !containerRef.current) return;

    const updateDimensions = () => {
      if (containerRef.current) {
        const { offsetWidth, offsetHeight } = containerRef.current;
        setDimensions({
          width: offsetWidth || 320,
          height: offsetHeight || 280,
        });
      }
    };

    updateDimensions();

    const resizeObserver = new ResizeObserver(updateDimensions);
    resizeObserver.observe(containerRef.current);

    return () => {
      resizeObserver.disconnect();
    };
  }, [autoSize]);

  useEffect(() => {
    if (!animate) {
      setProgress(1);
      return;
    }
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      setProgress(t);
      if (t < 1) rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [animate, durationMs]);

  // Animate dashed line angles when they change
  useEffect(() => {
    if (!animate) {
      setAnimatedDashedVrAngle(customDashedVrAngle || 0);
      setAnimatedDashedVbAngle(customDashedVbAngle || 0);
      setAnimatedDashedVyAngle(customDashedVyAngle || 0);
      return;
    }

    // Cancel any existing dashed line animation
    if (dashedLineRafRef.current) {
      cancelAnimationFrame(dashedLineRafRef.current);
    }

    const start = performance.now();
    const startVr = animatedDashedVrAngle;
    const startVb = animatedDashedVbAngle;
    const startVy = animatedDashedVyAngle;
    const targetVr = customDashedVrAngle || 0;
    const targetVb = customDashedVbAngle || 0;
    const targetVy = customDashedVyAngle || 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      // Use easing function for smooth animation
      const easedT = 1 - Math.pow(1 - t, 3); // ease-out cubic

      const newVr = startVr + (targetVr - startVr) * easedT;
      const newVb = startVb + (targetVb - startVb) * easedT;
      const newVy = startVy + (targetVy - startVy) * easedT;

      setAnimatedDashedVrAngle(newVr);
      setAnimatedDashedVbAngle(newVb);
      setAnimatedDashedVyAngle(newVy);

      if (t < 1) dashedLineRafRef.current = requestAnimationFrame(tick);
    };
    dashedLineRafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(dashedLineRafRef.current);
  }, [customDashedVrAngle, customDashedVbAngle, customDashedVyAngle, animate, durationMs]);

  // Sync internal state with external prop changes
  useEffect(() => {
    setSelectedTimeRange(initialTimeRange);
  }, [initialTimeRange]);

  // Helper function to get dynamic title based on selected time range
  const getDynamicTitle = useCallback(
    (timeRange: string) => {
      if (!prependTimeRangeInTitle) {
        return headerTitle;
      }

      const titleLower = headerTitle.toLowerCase();
      const timeRangeLower = timeRange.toLowerCase();

      if (titleLower.includes(timeRangeLower)) {
        return headerTitle;
      } else {
        return `${timeRange} ${headerTitle}`;
      }
    },
    [headerTitle, prependTimeRangeInTitle]
  );

  // Handle time range change
  const handleTimeRangeChange = useCallback(
    (range: string) => {
      setSelectedTimeRange(range);
      onTimeRangeChange(range);
    },
    [onTimeRangeChange]
  );

  // Handle download
  const handleDownload = useCallback(
    async (format: 'png' | 'excel' = 'png') => {
      if (format === 'png' && downloadRef.current) {
        try {
          const canvas = await html2canvas(downloadRef.current, {
            backgroundColor: isDarkMode ? '#1a1a1a' : '#ffffff',
            scale: 2,
            useCORS: true,
            allowTaint: false,
            height: downloadRef.current.offsetHeight,
            width: downloadRef.current.offsetWidth,
          });

          const dataURL = canvas.toDataURL('image/png');
          const link = document.createElement('a');
          link.download = `${headerTitle.replace(/\s+/g, '-').toLowerCase()}-${selectedTimeRange.toLowerCase() || 'vector-diagram'}.png`;
          link.href = dataURL;
          link.style.display = 'none';
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
        } catch (error) {
          console.error('PNG download failed:', error);
          alert('Download failed. Please try again.');
        }
      } else {
        onDownload(format);
      }
    },
    [selectedTimeRange, headerTitle, isDarkMode, onDownload]
  );

  const toPoint = (deg: number, magnitude: number = 1) => {
    // Add 30° offset to rotate coordinate system so VR (-120°) points up along y-axis
    const rotatedDeg = deg + 30;
    const rad = (rotatedDeg * Math.PI) / 180;
    return {
      x: center.x + axisLen * progress * magnitude * Math.cos(rad),
      y: center.y + axisLen * progress * magnitude * Math.sin(rad),
    };
  };

  // Helper function to get dynamic label positioning based on vector angle
  const getDynamicLabelOffset = (angle: number, isVoltage: boolean = true) => {
    // Apply rotation offset to get actual screen angle
    const rotatedAngle = (((angle + 30) % 360) + 360) % 360;

    // Determine optimal position based on vector direction
    if (rotatedAngle >= 330 || rotatedAngle < 30) {
      // Pointing right (VY typical)
      return isVoltage
        ? { x: 15, y: -30, align: 'left' as const, valueY: -15 }
        : { x: 15, y: 10, align: 'left' as const };
    } else if (rotatedAngle >= 30 && rotatedAngle < 60) {
      // Right-up diagonal
      return isVoltage
        ? { x: 10, y: -40, align: 'left' as const, valueY: -25 }
        : { x: -70, y: 0, align: 'right' as const };
    } else if (rotatedAngle >= 60 && rotatedAngle < 120) {
      // Pointing up (VR typical)
      return isVoltage
        ? { x: -10, y: -75, align: 'center' as const, valueY: -58 }
        : { x: 90, y: 10, align: 'left' as const };
    } else if (rotatedAngle >= 120 && rotatedAngle < 150) {
      // Left-up diagonal
      return isVoltage
        ? { x: -70, y: -30, align: 'right' as const, valueY: -15 }
        : { x: 15, y: 0, align: 'left' as const };
    } else if (rotatedAngle >= 150 && rotatedAngle < 210) {
      // Pointing left (VB typical)
      return isVoltage
        ? { x: -75, y: -10, align: 'right' as const, valueY: 5 }
        : { x: -75, y: 15, align: 'right' as const };
    } else if (rotatedAngle >= 210 && rotatedAngle < 240) {
      // Left-down diagonal
      return isVoltage
        ? { x: -70, y: 10, align: 'right' as const, valueY: 25 }
        : { x: 15, y: 15, align: 'left' as const };
    } else if (rotatedAngle >= 240 && rotatedAngle < 300) {
      // Pointing down
      return isVoltage
        ? { x: 0, y: 35, align: 'center' as const, valueY: 50 }
        : { x: 70, y: 0, align: 'left' as const };
    } else {
      // Right-down diagonal
      return isVoltage
        ? { x: 15, y: 10, align: 'left' as const, valueY: 25 }
        : { x: -70, y: 10, align: 'right' as const };
    }
  };

  // Calculate vector magnitudes based on values - ensure they fit within the canvas
  const vectorMagnitudes = useMemo(() => {
    const maxValue = Math.max(vrValue, vyValue, vbValue);
    const scaleFactor = Math.min(100 / maxValue, 1); // Scale down if values are too large

    return {
      VR: Math.max((vrValue * scaleFactor) / 100, 0.4), // Minimum 0.4 for good visibility
      VY: Math.max((vyValue * scaleFactor) / 100, 0.4),
      VB: Math.max((vbValue * scaleFactor) / 100, 0.4),
    };
  }, [vrValue, vyValue, vbValue]);

  // Chart content component
  const chartContent = (
    <div
      ref={autoSize ? containerRef : downloadRef}
      className={autoSize ? 'w-full h-full' : 'w-full flex items-center justify-center'}
      role='img'
      aria-label='vector diagram'
    >
      <div
        ref={!autoSize ? undefined : downloadRef}
        className='w-full flex items-center justify-center'
      >
        <Stage width={width} height={height} style={{ background: '#ffffff00' }}>
          <Layer>
            {/* axes - commented out */}
            {/* <Line 
            points={[center.x, center.y - axisLen, center.x, center.y + axisLen]} 
            stroke="#adb5bd" 
            strokeWidth={1} 
          />
          <Line 
            points={[center.x - axisLen, center.y, center.x + axisLen, center.y]} 
            stroke="#adb5bd" 
            strokeWidth={1} 
          /> */}

            {/* quadrature marker - commented out */}
            {/* <Arrow 
            points={[center.x, center.y, center.x + axisLen * 0.55, center.y]} 
            stroke="#999" 
            fill="#999" 
            pointerLength={8} 
            pointerWidth={8} 
          /> */}

            {/* Default vectors with 120-degree separation */}
            {['VR', 'VY', 'VB'].map(key => {
              const magnitude = Math.max(
                vectorMagnitudes[key as keyof typeof vectorMagnitudes],
                0.5
              ); // Ensure minimum visibility
              const baseAngle = defaultAnglesDeg[key as keyof typeof defaultAnglesDeg];
              const p = toPoint(baseAngle, magnitude);
              const isHovered = hoveredVector === `default_${key}`;

              // Get dynamic label offset for voltage
              const voltageOffset = getDynamicLabelOffset(baseAngle, true);

              return (
                <Group
                  key={`default_${key}`}
                  onMouseEnter={() => enableHover && setHoveredVector(`default_${key}`)}
                  onMouseLeave={() => enableHover && setHoveredVector(null)}
                  onClick={() => onClick?.(key)}
                  style={{ cursor: onClick ? 'pointer' : 'default' }}
                >
                  <Arrow
                    points={[center.x, center.y, p.x, p.y]}
                    stroke={colors[key as keyof typeof colors]}
                    fill={colors[key as keyof typeof colors]}
                    pointerLength={isHovered ? 15 : 12}
                    pointerWidth={isHovered ? 15 : 12}
                    strokeWidth={isHovered ? 6 : 5}
                  />

                  {showLabels && (
                    <Group>
                      {/* Vector label positioned dynamically */}
                      <Text
                        text={defaultLabels[key as keyof typeof defaultLabels]}
                        x={p.x + voltageOffset.x}
                        y={p.y + voltageOffset.y}
                        fontSize={isHovered ? 16 : 14}
                        fill={colors[key as keyof typeof colors]}
                        fontFamily='Manrope, sans-serif'
                        fontWeight='bold'
                        align={voltageOffset.align}
                      />
                      {/* Voltage value positioned below the label */}
                      <Text
                        text={`${Math.round(key === 'VR' ? vrValue : key === 'VY' ? vyValue : vbValue)}V`}
                        x={p.x + voltageOffset.x}
                        y={p.y + (voltageOffset.valueY || voltageOffset.y + 15)}
                        fontSize={isHovered ? 12 : 10}
                        fill={colors[key as keyof typeof colors]}
                        fontFamily='Manrope, sans-serif'
                        align={voltageOffset.align}
                        fontWeight='600'
                      />
                    </Group>
                  )}
                </Group>
              );
            })}

            {/* Individual dashed lines based on current values */}
            {['VR', 'VY', 'VB'].map(key => {
              const currentValue = key === 'VR' ? irValue : key === 'VY' ? iyValue : ibValue;
              const baseAngle = defaultAnglesDeg[key as keyof typeof defaultAnglesDeg];
              const dashedAngle = getDashedLineAngle(currentValue, baseAngle, key);
              const magnitude = Math.max(
                vectorMagnitudes[key as keyof typeof vectorMagnitudes],
                0.4
              );
              const dashedP = toPoint(dashedAngle, magnitude * 0.7); // Slightly shorter than solid line
              const isHovered = hoveredVector === `dashed_${key}`;

              // Get dynamic label offset for current (opposite side of voltage)
              const currentOffset = getDynamicLabelOffset(dashedAngle, false);

              return (
                <Group
                  key={`dashed_${key}`}
                  onMouseEnter={() => enableHover && setHoveredVector(`dashed_${key}`)}
                  onMouseLeave={() => enableHover && setHoveredVector(null)}
                  onClick={() => onClick?.(key)}
                  style={{ cursor: onClick ? 'pointer' : 'default' }}
                >
                  <Arrow
                    points={[center.x, center.y, dashedP.x, dashedP.y]}
                    stroke={colors[key as keyof typeof colors]}
                    fill={colors[key as keyof typeof colors]}
                    pointerLength={isHovered ? 12 : 10}
                    pointerWidth={isHovered ? 12 : 10}
                    strokeWidth={isHovered ? 4 : 3}
                    dash={[8, 4]} // Dashed line pattern
                    opacity={0.8}
                  />

                  {showLabels && (
                    <Group>
                      {/* Dashed line label - displays current dynamically positioned */}
                      <Text
                        text={`I${key.charAt(1)}: ${Math.round(currentValue)}A`}
                        x={dashedP.x + currentOffset.x}
                        y={dashedP.y + currentOffset.y}
                        fontSize={isHovered ? 14 : 12}
                        fill={colors[key as keyof typeof colors]}
                        fontFamily='Manrope, sans-serif'
                        fontWeight='700'
                        align={currentOffset.align}
                        opacity={1.0}
                      />
                    </Group>
                  )}
                </Group>
              );
            })}

            {/* Angle labels - positioned around the vectors showing 120° separation */}
            {showAngles && (
              <Group>
                <Text
                  text='120°'
                  x={center.x - 30}
                  y={center.y - 20}
                  fontSize={11}
                  fill={textColor}
                  fontFamily='Manrope, sans-serif'
                  align='center'
                />
                <Text
                  text='120°'
                  x={center.x + 20}
                  y={center.y - 20}
                  fontSize={11}
                  fill={textColor}
                  fontFamily='Manrope, sans-serif'
                  align='center'
                />
                <Text
                  text='120°'
                  x={center.x - 8}
                  y={center.y + 20}
                  fontSize={11}
                  fill={textColor}
                  fontFamily='Manrope, sans-serif'
                  align='center'
                />
              </Group>
            )}

            {/* Angle arcs and labels for dashed lines from parent solid lines */}
            {showAngles && (
              <Group>
                {/* VR dashed line angle arc and label */}
                {(() => {
                  const baseAngle = defaultAnglesDeg.VR;
                  const dashedAngle = getDashedLineAngle(irValue, baseAngle, 'VR');
                  const arcRadius = Math.min(width, height) / 12; // Dynamic radius based on chart size (1/12 of smallest dimension)
                  const startAngle = Math.min(baseAngle, dashedAngle);
                  const arcPoints = [];

                  // Create arc points showing the actual angle between solid and dashed lines
                  const actualAngleSpan = Math.abs(dashedAngle - baseAngle);
                  const actualEndAngle = startAngle + actualAngleSpan;

                  for (let angle = startAngle; angle <= actualEndAngle; angle += 1) {
                    // Apply same 30° rotation offset
                    const rotatedAngle = angle + 30;
                    const rad = (rotatedAngle * Math.PI) / 180;
                    arcPoints.push(
                      center.x + arcRadius * Math.cos(rad),
                      center.y + arcRadius * Math.sin(rad)
                    );
                  }

                  return (
                    <Group>
                      <Line
                        points={arcPoints}
                        stroke={colors.VR}
                        strokeWidth={4}
                        lineCap='round'
                        opacity={1.0}
                      />
                      <Text
                        text={`${Math.round(actualAngleSpan)}°`}
                        x={
                          center.x +
                          (arcRadius + 25) *
                            Math.cos((((baseAngle + dashedAngle) / 2 + 30) * Math.PI) / 180) -
                          10
                        }
                        y={
                          center.y +
                          (arcRadius + 25) *
                            Math.sin((((baseAngle + dashedAngle) / 2 + 30) * Math.PI) / 180) -
                          5
                        }
                        fontSize={11}
                        fill={colors.VR}
                        fontFamily='Manrope, sans-serif'
                        align='center'
                        fontWeight='600'
                      />
                    </Group>
                  );
                })()}

                {/* VY dashed line angle arc and label */}
                {(() => {
                  const baseAngle = defaultAnglesDeg.VY;
                  const dashedAngle = getDashedLineAngle(iyValue, baseAngle, 'VY');
                  const arcRadius = Math.min(width, height) / 12; // Dynamic radius based on chart size (1/12 of smallest dimension)
                  const startAngle = Math.min(baseAngle, dashedAngle);
                  const arcPoints = [];

                  // Create arc points showing the actual angle between solid and dashed lines
                  const actualAngleSpan = Math.abs(dashedAngle - baseAngle);
                  const actualEndAngle = startAngle + actualAngleSpan;

                  for (let angle = startAngle; angle <= actualEndAngle; angle += 1) {
                    // Apply same 30° rotation offset
                    const rotatedAngle = angle + 30;
                    const rad = (rotatedAngle * Math.PI) / 180;
                    arcPoints.push(
                      center.x + arcRadius * Math.cos(rad),
                      center.y + arcRadius * Math.sin(rad)
                    );
                  }

                  return (
                    <Group>
                      <Line
                        points={arcPoints}
                        stroke={colors.VY}
                        strokeWidth={4}
                        lineCap='round'
                        opacity={1.0}
                      />
                      <Text
                        text={`${Math.round(actualAngleSpan)}°`}
                        x={
                          center.x +
                          (arcRadius + 25) *
                            Math.cos((((baseAngle + dashedAngle) / 2 + 30) * Math.PI) / 180) -
                          10
                        }
                        y={
                          center.y +
                          (arcRadius + 25) *
                            Math.sin((((baseAngle + dashedAngle) / 2 + 30) * Math.PI) / 180) -
                          5
                        }
                        fontSize={11}
                        fill={colors.VY}
                        fontFamily='Manrope, sans-serif'
                        align='center'
                        fontWeight='600'
                      />
                    </Group>
                  );
                })()}

                {/* VB dashed line angle arc and label */}
                {(() => {
                  const baseAngle = defaultAnglesDeg.VB;
                  const dashedAngle = getDashedLineAngle(ibValue, baseAngle, 'VB');
                  const arcRadius = Math.min(width, height) / 12; // Dynamic radius based on chart size (1/12 of smallest dimension)
                  const startAngle = Math.min(baseAngle, dashedAngle);
                  const arcPoints = [];

                  // Create arc points showing the actual angle between solid and dashed lines
                  const actualAngleSpan = Math.abs(dashedAngle - baseAngle);
                  const actualEndAngle = startAngle + actualAngleSpan;

                  for (let angle = startAngle; angle <= actualEndAngle; angle += 1) {
                    // Apply same 30° rotation offset
                    const rotatedAngle = angle + 30;
                    const rad = (rotatedAngle * Math.PI) / 180;
                    arcPoints.push(
                      center.x + arcRadius * Math.cos(rad),
                      center.y + arcRadius * Math.sin(rad)
                    );
                  }

                  return (
                    <Group>
                      <Line
                        points={arcPoints}
                        stroke={colors.VB}
                        strokeWidth={4}
                        lineCap='round'
                        opacity={1.0}
                      />
                      <Text
                        text={`${Math.round(actualAngleSpan)}°`}
                        x={
                          center.x +
                          (arcRadius + 25) *
                            Math.cos((((baseAngle + dashedAngle) / 2 + 30) * Math.PI) / 180) -
                          10
                        }
                        y={
                          center.y +
                          (arcRadius + 25) *
                            Math.sin((((baseAngle + dashedAngle) / 2 + 30) * Math.PI) / 180) -
                          5
                        }
                        fontSize={11}
                        fill={colors.VB}
                        fontFamily='Manrope, sans-serif'
                        align='center'
                        fontWeight='600'
                      />
                    </Group>
                  );
                })()}
              </Group>
            )}

            {/* origin - more prominent center point */}
            <Circle
              x={center.x}
              y={center.y}
              radius={6}
              fill={centerColor}
              stroke={centerColor}
              strokeWidth={3}
            />
            <Circle
              x={center.x}
              y={center.y}
              radius={3}
              fill='#ffffff'
              stroke={centerColor}
              strokeWidth={1}
            />
          </Layer>
        </Stage>
      </div>
    </div>
  );

  if (isLoading) {
    return <ChartSkeleton height={height} />;
  }

  // Position classes for stats section
  const getPositionClasses = () => {
    switch (statsSectionPosition) {
      case 'right':
      case 'left':
        return 'w-80 h-full overflow-y-auto p-4';
      case 'top':
        return 'mb-4 p-4';
      case 'bottom':
      default:
        return 'mt-4 p-4';
    }
  };

  const isAbsolute = statsSectionPosition === 'right' || statsSectionPosition === 'left';
  const isHorizontalLayout = statsSectionPosition === 'bottom' || statsSectionPosition === 'top';

  // Stats section for voltage, current, and power values
  const statsSection = (
    <div
      className={`${getPositionClasses()} border border-primary-border dark:border-dark-border rounded-3xl bg-background-secondary dark:bg-primary-dark-light`}
    >
      {/* Right/Left Side Layout: Organized by Metric Type (Voltage, Current, Power) */}
      {isAbsolute ? (
        <div className='flex flex-row gap-3'>
          {/* Voltage Card */}
          <div className='bg-white dark:bg-primary-dark rounded-2xl p-4 flex-1'>
            <div className='flex items-center gap-2 mb-3'>
              <div className='w-3 h-0.5 bg-[#dc2626]'></div>
              <p className='text-xs text-text-tertiary dark:text-subinfo font-light'>
                Voltage
              </p>
            </div>
            <div className='space-y-3'>
              {/* VR Value */}
              <div>
                <div className='flex items-center gap-2 mb-1'>
                  <div className='w-3 h-0.5 bg-[#dc2626]'></div>
                  <p className='text-xs text-text-tertiary dark:text-subinfo font-light'>
                    VR
                  </p>
                </div>
                <p className='text-sm font-medium text-primary-dark dark:text-primary-lightest'>
                  {Math.round(vrValue)}V
                </p>
              </div>
              {/* VY Value */}
              <div>
                <div className='flex items-center gap-2 mb-1'>
                  <div className='w-3 h-0.5 bg-[#2563eb]'></div>
                  <p className='text-xs text-text-tertiary dark:text-subinfo font-light'>
                    VY
                  </p>
                </div>
                <p className='text-sm font-medium text-primary-dark dark:text-primary-lightest'>
                  {Math.round(vyValue)}V
                </p>
              </div>
              {/* VB Value */}
              <div>
                <div className='flex items-center gap-2 mb-1'>
                  <div className='w-3 h-0.5 bg-[#059669]'></div>
                  <p className='text-xs text-text-tertiary dark:text-subinfo font-light'>
                    VB
                  </p>
                </div>
                <p className='text-sm font-medium text-primary-dark dark:text-primary-lightest'>
                  {Math.round(vbValue)}V
                </p>
              </div>
            </div>
          </div>

          {/* Current Card */}
          <div className='bg-white dark:bg-primary-dark rounded-2xl p-4 flex-1'>
            <div className='flex items-center gap-2 mb-3'>
              <div className='w-3 h-0.5 border-t border-dashed border-[#dc2626]'></div>
              <p className='text-xs text-text-tertiary dark:text-subinfo font-light'>
                Current
              </p>
            </div>
            <div className='space-y-3'>
              {/* IR Value */}
              <div>
                <div className='flex items-center gap-2 mb-1'>
                  <div className='w-3 h-0.5 border-t border-dashed border-[#dc2626]'></div>
                  <p className='text-xs text-text-tertiary dark:text-subinfo font-light'>
                    IR
                  </p>
                </div>
                <p className='text-sm font-medium text-primary-dark dark:text-primary-lightest'>
                  {Math.round(irValue)}A
                </p>
              </div>
              {/* IY Value */}
              <div>
                <div className='flex items-center gap-2 mb-1'>
                  <div className='w-3 h-0.5 border-t border-dashed border-[#2563eb]'></div>
                  <p className='text-xs text-text-tertiary dark:text-subinfo font-light'>
                    IY
                  </p>
                </div>
                <p className='text-sm font-medium text-primary-dark dark:text-primary-lightest'>
                  {Math.round(iyValue)}A
                </p>
              </div>
              {/* IB Value */}
              <div>
                <div className='flex items-center gap-2 mb-1'>
                  <div className='w-3 h-0.5 border-t border-dashed border-[#059669]'></div>
                  <p className='text-xs text-text-tertiary dark:text-subinfo font-light'>
                    IB
                  </p>
                </div>
                <p className='text-sm font-medium text-primary-dark dark:text-primary-lightest'>
                  {Math.round(ibValue)}A
                </p>
              </div>
            </div>
          </div>

          {/* Power Card */}
          <div className='bg-white dark:bg-primary-dark rounded-2xl p-4 flex-1'>
            <div className='flex items-center gap-2 mb-3'>
              <div className='w-3 h-0.5 bg-[#dc2626]' style={{ borderStyle: 'dotted' }}></div>
              <p className='text-xs text-text-tertiary dark:text-subinfo font-light'>
                Power
              </p>
            </div>
            <div className='space-y-3'>
              {/* VR Power Value */}
              <div>
                <div className='flex items-center gap-2 mb-1'>
                  <div className='w-3 h-0.5 bg-[#dc2626]' style={{ borderStyle: 'dotted' }}></div>
                  <p className='text-xs text-text-tertiary dark:text-subinfo font-light'>
                    VR
                  </p>
                </div>
                <p className='text-sm font-medium text-primary-dark dark:text-primary-lightest'>
                  {Math.round(vrValue * irValue / 1000)}kW
                </p>
              </div>
              {/* VY Power Value */}
              <div>
                <div className='flex items-center gap-2 mb-1'>
                  <div className='w-3 h-0.5 bg-[#2563eb]' style={{ borderStyle: 'dotted' }}></div>
                  <p className='text-xs text-text-tertiary dark:text-subinfo font-light'>
                    VY
                  </p>
                </div>
                <p className='text-sm font-medium text-primary-dark dark:text-primary-lightest'>
                  {Math.round(vyValue * iyValue / 1000)}kW
                </p>
              </div>
              {/* VB Power Value */}
              <div>
                <div className='flex items-center gap-2 mb-1'>
                  <div className='w-3 h-0.5 bg-[#059669]' style={{ borderStyle: 'dotted' }}></div>
                  <p className='text-xs text-text-tertiary dark:text-subinfo font-light'>
                    VB
                  </p>
                </div>
                <p className='text-sm font-medium text-primary-dark dark:text-primary-lightest'>
                  {Math.round(vbValue * ibValue / 1000)}kW
                </p>
              </div>
            </div>
          </div>
        </div>
      ) : isHorizontalLayout ? (
        /* Top/Bottom Layout: Organized by Phase (VR, VY, VB) - Original Structure */
        <div className='grid grid-cols-3 gap-4'>
          {/* VR Card */}
          <div className='bg-white dark:bg-primary-dark rounded-2xl p-4'>
            <div className='flex items-start gap-3'>
              <div className='flex-1 min-w-0'>
                <p className='text-xs text-text-secondary dark:text-text-tertiary font-light mb-3'>
                  VR Phase
                </p>
                <div className='space-y-3'>
                  {/* Voltage */}
                  <div>
                    <div className='flex items-center gap-2 mb-1'>
                      <div className='w-3 h-0.5 bg-[#dc2626]'></div>
                      <p className='text-xs text-text-tertiary dark:text-subinfo font-light'>
                        Voltage
                      </p>
                    </div>
                    <p className='text-sm font-medium text-primary-dark dark:text-primary-lightest'>
                      {Math.round(vrValue)}V
                    </p>
                  </div>
                  {/* Current */}
                  <div>
                    <div className='flex items-center gap-2 mb-1'>
                      <div className='w-3 h-0.5 border-t border-dashed border-[#dc2626]'></div>
                      <p className='text-xs text-text-tertiary dark:text-subinfo font-light'>
                        Current
                      </p>
                    </div>
                    <p className='text-sm font-medium text-primary-dark dark:text-primary-lightest'>
                      {Math.round(irValue)}A
                    </p>
                  </div>
                  {/* Power */}
                  <div>
                    <div className='flex items-center gap-2 mb-1'>
                      <div className='w-3 h-0.5 bg-[#dc2626]' style={{ borderStyle: 'dotted' }}></div>
                      <p className='text-xs text-text-tertiary dark:text-subinfo font-light'>
                        Power
                      </p>
                    </div>
                    <p className='text-sm font-medium text-primary-dark dark:text-primary-lightest'>
                      {Math.round(vrValue * irValue / 1000)}kW
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* VY Card */}
          <div className='bg-white dark:bg-primary-dark rounded-2xl p-4'>
            <div className='flex items-start gap-3'>
              <div className='flex-1 min-w-0'>
                <p className='text-xs text-text-secondary dark:text-text-tertiary font-light mb-3'>
                  VY Phase
                </p>
                <div className='space-y-3'>
                  {/* Voltage */}
                  <div>
                    <div className='flex items-center gap-2 mb-1'>
                      <div className='w-3 h-0.5 bg-[#2563eb]'></div>
                      <p className='text-xs text-text-tertiary dark:text-subinfo font-light'>
                        Voltage
                      </p>
                    </div>
                    <p className='text-sm font-medium text-primary-dark dark:text-primary-lightest'>
                      {Math.round(vyValue)}V
                    </p>
                  </div>
                  {/* Current */}
                  <div>
                    <div className='flex items-center gap-2 mb-1'>
                      <div className='w-3 h-0.5 border-t border-dashed border-[#2563eb]'></div>
                      <p className='text-xs text-text-tertiary dark:text-subinfo font-light'>
                        Current
                      </p>
                    </div>
                    <p className='text-sm font-medium text-primary-dark dark:text-primary-lightest'>
                      {Math.round(iyValue)}A
                    </p>
                  </div>
                  {/* Power */}
                  <div>
                    <div className='flex items-center gap-2 mb-1'>
                      <div className='w-3 h-0.5 bg-[#2563eb]' style={{ borderStyle: 'dotted' }}></div>
                      <p className='text-xs text-text-tertiary dark:text-subinfo font-light'>
                        Power
                      </p>
                    </div>
                    <p className='text-sm font-medium text-primary-dark dark:text-primary-lightest'>
                      {Math.round(vyValue * iyValue / 1000)}kW
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* VB Card */}
          <div className='bg-white dark:bg-primary-dark rounded-2xl p-4'>
            <div className='flex items-start gap-3'>
              <div className='flex-1 min-w-0'>
                <p className='text-xs text-text-secondary dark:text-text-tertiary font-light mb-3'>
                  VB Phase
                </p>
                <div className='space-y-3'>
                  {/* Voltage */}
                  <div>
                    <div className='flex items-center gap-2 mb-1'>
                      <div className='w-3 h-0.5 bg-[#059669]'></div>
                      <p className='text-xs text-text-tertiary dark:text-subinfo font-light'>
                        Voltage
                      </p>
                    </div>
                    <p className='text-sm font-medium text-primary-dark dark:text-primary-lightest'>
                      {Math.round(vbValue)}V
                    </p>
                  </div>
                  {/* Current */}
                  <div>
                    <div className='flex items-center gap-2 mb-1'>
                      <div className='w-3 h-0.5 border-t border-dashed border-[#059669]'></div>
                      <p className='text-xs text-text-tertiary dark:text-subinfo font-light'>
                        Current
                      </p>
                    </div>
                    <p className='text-sm font-medium text-primary-dark dark:text-primary-lightest'>
                      {Math.round(ibValue)}A
                    </p>
                  </div>
                  {/* Power */}
                  <div>
                    <div className='flex items-center gap-2 mb-1'>
                      <div className='w-3 h-0.5 bg-[#059669]' style={{ borderStyle: 'dotted' }}></div>
                      <p className='text-xs text-text-tertiary dark:text-subinfo font-light'>
                        Power
                      </p>
                    </div>
                    <p className='text-sm font-medium text-primary-dark dark:text-primary-lightest'>
                      {Math.round(vbValue * ibValue / 1000)}kW
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );

  // Wrapper for positioning stats
  const contentWithStats = showStatsSection ? (
    isAbsolute ? (
      <div className='relative flex gap-4'>
        {statsSectionPosition === 'left' && statsSection}
        <div className='flex-1'>{chartContent}</div>
        {statsSectionPosition === 'right' && statsSection}
      </div>
    ) : (
      <>
        {statsSectionPosition === 'top' && statsSection}
        {chartContent}
        {statsSectionPosition === 'bottom' && statsSection}
      </>
    )
  ) : (
    chartContent
  );

  if (!showHeader) {
    return contentWithStats;
  }

  return (
    <Holder
      title={getDynamicTitle(selectedTimeRange)}
      availableTimeRanges={availableTimeRanges}
      selectedTimeRange={selectedTimeRange}
      handleTimeRangeChange={handleTimeRangeChange}
      hasDownload={showDownloadButton}
      onDownload={format => handleDownload(format)}
      loading={isLoading}
      contentPadding='px-4 py-4'
    >
      {contentWithStats}
    </Holder>
  );
}
