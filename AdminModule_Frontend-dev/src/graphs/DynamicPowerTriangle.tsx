import React from 'react';
import { Stage, Layer, Line, Text, Group, Circle } from 'react-konva';

interface DynamicPowerTriangleProps {
  size?: number;
  kwh?: number; // Real power
  kvarh?: number; // Reactive power
  kvah?: number; // Apparent power
  powerFactor?: number; // Power factor angle
  showValues?: boolean;
  showLabels?: boolean;
  showAxes?: boolean;
  lineColor?: string;
  textColor?: string;
  angleColor?: string;
  axisColor?: string;
}

const DynamicPowerTriangle: React.FC<DynamicPowerTriangleProps> = ({
  size = 400,
  kwh = 900, // Base (real power) - matching the image values
  kvarh = 400, // Height (reactive power) - matching the image values
  kvah = 984.89, // Hypotenuse (apparent power) - calculated from image
  powerFactor = 24.0, // Power factor angle in degrees - matching the image
  showValues = true,
  showLabels = true,
  showAxes = true,
  lineColor = '#163b7c',
  textColor = '#374151',
  angleColor = '#dc2626',
  axisColor = '#d1d5db',
}) => {
  // Calculate dynamic scaling based on actual values
  const maxValue = Math.max(kwh, kvarh, kvah);
  const padding = 60; // Padding from edges
  const availableWidth = size - padding * 2;
  const availableHeight = size - padding * 2;

  // Calculate scale factors for both axes
  const xScale = availableWidth / maxValue;
  const yScale = availableHeight / maxValue;

  // Use the smaller scale to maintain aspect ratio
  const scale = Math.min(xScale, yScale) * 0.8; // 0.8 for some padding

  // Calculate axis ranges
  const xMax = Math.ceil(maxValue / 100) * 100; // Round up to nearest 100
  const yMax = Math.ceil(maxValue / 100) * 100;

  // Calculate grid intervals
  const xInterval = xMax / 5; // 5 intervals
  const yInterval = yMax / 5;

  // Origin point (bottom-left of the triangle area)
  const originX = padding;
  const originY = size - padding;

  // Triangle vertices based on actual values
  const baseStart = {
    x: originX,
    y: originY,
  };
  const baseEnd = {
    x: originX + kwh * scale,
    y: originY,
  };
  const apex = {
    x: originX + kwh * scale,
    y: originY - kvarh * scale,
  };

  // Calculate power factor angle position
  const angleRadius = 30;
  const angleStartX = baseEnd.x - angleRadius * Math.cos((powerFactor * Math.PI) / 180);
  const angleStartY = baseEnd.y - angleRadius * Math.sin((powerFactor * Math.PI) / 180);
  const angleEndX = baseEnd.x - angleRadius;
  const angleEndY = baseEnd.y;

  // Generate grid lines
  const generateGridLines = () => {
    const lines = [];

    // Vertical grid lines (X-axis)
    for (let i = 0; i <= 5; i++) {
      const x = originX + i * xInterval * scale;
      lines.push(
        <Line
          key={`vline-${i}`}
          points={[x, originY, x, originY - yMax * scale]}
          stroke={axisColor}
          strokeWidth={1}
          dash={[5, 5]}
        />
      );
    }

    // Horizontal grid lines (Y-axis)
    for (let i = 0; i <= 5; i++) {
      const y = originY - i * yInterval * scale;
      lines.push(
        <Line
          key={`hline-${i}`}
          points={[originX, y, originX + xMax * scale, y]}
          stroke={axisColor}
          strokeWidth={1}
          dash={[5, 5]}
        />
      );
    }

    return lines;
  };

  // Generate axis labels
  const generateAxisLabels = () => {
    const labels = [];

    // X-axis labels (KWh)
    for (let i = 0; i <= 5; i++) {
      const x = originX + i * xInterval * scale;
      const value = Math.round(i * xInterval);
      labels.push(
        <Text
          key={`xlabel-${i}`}
          x={x}
          y={originY + 20}
          text={value.toString()}
          fontSize={10}
          fontFamily='Manrope, sans-serif'
          fill={textColor}
          align='center'
          verticalAlign='middle'
        />
      );
    }

    // Y-axis labels (Kvarh)
    for (let i = 0; i <= 5; i++) {
      const y = originY - i * yInterval * scale;
      const value = Math.round(i * yInterval);
      labels.push(
        <Text
          key={`ylabel-${i}`}
          x={originX - 30}
          y={y}
          text={value.toString()}
          fontSize={10}
          fontFamily='Manrope, sans-serif'
          fill={textColor}
          align='center'
          verticalAlign='middle'
        />
      );
    }

    return labels;
  };

  return (
    <div className='flex items-center justify-center p-4'>
      <Stage width={size} height={size}>
        <Layer>
          {/* Grid lines */}
          {showAxes && <Group>{generateGridLines()}</Group>}

          {/* Axis labels */}
          {showAxes && <Group>{generateAxisLabels()}</Group>}

          {/* Axis titles */}
          {showAxes && (
            <Group>
              {/* X-axis title */}
              <Text
                x={originX + (xMax * scale) / 2}
                y={originY + 40}
                text='Active Power (kWh)'
                fontSize={12}
                fontFamily='Manrope, sans-serif'
                fontWeight='bold'
                fill={textColor}
                align='center'
                verticalAlign='middle'
              />

              {/* Y-axis title */}
              <Text
                x={originX - 50}
                y={originY - (yMax * scale) / 2}
                text='Reactive Power (kVArh)'
                fontSize={12}
                fontFamily='Manrope, sans-serif'
                fontWeight='bold'
                fill={textColor}
                align='center'
                verticalAlign='middle'
                rotation={-90}
              />
            </Group>
          )}

          {/* Triangle sides */}
          <Group>
            {/* Base (KWh - Real Power) */}
            <Line
              points={[baseStart.x, baseStart.y, baseEnd.x, baseEnd.y]}
              stroke={lineColor}
              strokeWidth={3}
              lineCap='round'
            />

            {/* Height (Kvarh - Reactive Power) */}
            <Line
              points={[baseEnd.x, baseEnd.y, apex.x, apex.y]}
              stroke={lineColor}
              strokeWidth={3}
              lineCap='round'
            />

            {/* Hypotenuse (Kvah - Apparent Power) */}
            <Line
              points={[apex.x, apex.y, baseStart.x, baseStart.y]}
              stroke={lineColor}
              strokeWidth={3}
              lineCap='round'
            />
          </Group>

          {/* Labels */}
          {showLabels && (
            <Group>
              {/* KWh label (base) */}
              <Text
                x={(baseStart.x + baseEnd.x) / 2}
                y={baseStart.y + 20}
                text='KWh'
                fontSize={14}
                fontFamily='Manrope, sans-serif'
                fontWeight='bold'
                fill={textColor}
                align='center'
                verticalAlign='middle'
                offsetX={15}
                offsetY={7}
              />

              {/* Kvarh label (height) */}
              <Text
                x={baseEnd.x + 20}
                y={(baseEnd.y + apex.y) / 2}
                text='Kvarh'
                fontSize={14}
                fontFamily='Manrope, sans-serif'
                fontWeight='bold'
                fill={textColor}
                align='center'
                verticalAlign='middle'
                offsetX={20}
                offsetY={7}
              />

              {/* Kvah label (hypotenuse) */}
              <Text
                x={(apex.x + baseStart.x) / 2 - 20}
                y={(apex.y + baseStart.y) / 2 - 10}
                text='Kvah'
                fontSize={14}
                fontFamily='Manrope, sans-serif'
                fontWeight='bold'
                fill={textColor}
                align='center'
                verticalAlign='middle'
                offsetX={20}
                offsetY={7}
              />
            </Group>
          )}

          {/* Values */}
          {showValues && (
            <Group>
              {/* KWh value */}
              <Text
                x={(baseStart.x + baseEnd.x) / 2}
                y={baseStart.y + 35}
                text={`${kwh} kW`}
                fontSize={12}
                fontFamily='Manrope, sans-serif'
                fill={textColor}
                align='center'
                verticalAlign='middle'
                offsetX={15}
                offsetY={6}
              />

              {/* Kvarh value */}
              <Text
                x={baseEnd.x + 35}
                y={(baseEnd.y + apex.y) / 2}
                text={`${kvarh} kVAR`}
                fontSize={12}
                fontFamily='Manrope, sans-serif'
                fill={textColor}
                align='center'
                verticalAlign='middle'
                offsetX={25}
                offsetY={6}
              />

              {/* Kvah value */}
              <Text
                x={(apex.x + baseStart.x) / 2 - 25}
                y={(apex.y + baseStart.y) / 2 - 25}
                text={`${kvah} kVA`}
                fontSize={12}
                fontFamily='Manrope, sans-serif'
                fill={textColor}
                align='center'
                verticalAlign='middle'
                offsetX={20}
                offsetY={6}
              />
            </Group>
          )}

          {/* Power Factor angle arc and label */}
          <Group>
            {/* Angle arc */}
            <Line
              points={[
                angleEndX,
                angleEndY,
                angleStartX,
                angleStartY,
                angleEndX - 10,
                angleEndY - 5,
              ]}
              stroke={angleColor}
              strokeWidth={2}
              lineCap='round'
            />

            {/* PF label */}
            <Text
              x={angleEndX - 15}
              y={angleEndY - 15}
              text='PF'
              fontSize={12}
              fontFamily='Manrope, sans-serif'
              fontWeight='bold'
              fill={angleColor}
              align='center'
              verticalAlign='middle'
              offsetX={8}
              offsetY={6}
            />

            {/* Power factor value */}
            <Text
              x={angleEndX - 15}
              y={angleEndY - 30}
              text={`${powerFactor}°`}
              fontSize={10}
              fontFamily='Manrope, sans-serif'
              fill={angleColor}
              align='center'
              verticalAlign='middle'
              offsetX={8}
              offsetY={5}
            />
          </Group>

          {/* Right angle indicator */}
          <Group>
            <Circle
              x={baseEnd.x - 8}
              y={baseEnd.y - 8}
              radius={3}
              fill='transparent'
              stroke={lineColor}
              strokeWidth={1}
            />
          </Group>
        </Layer>
      </Stage>
    </div>
  );
};

export default DynamicPowerTriangle;
