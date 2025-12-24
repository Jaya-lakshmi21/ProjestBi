import React, { useState, useCallback, useRef, useEffect } from 'react';
import { Stage, Layer, Line, Text, Circle, Group, Rect } from 'react-konva';
import Holder from '@components/global/Holder';

interface VectorialDiagramProps {
  size?: number;
  vectorLength?: number;
  showLabels?: boolean;
  showAngles?: boolean;
  textColor?: string;
  centerColor?: string;
  // Vector values (metrics)
  vrValue?: number;
  vbValue?: number;
  vyValue?: number;
  // Header functionality props
  showHeader?: boolean;
  headerTitle?: string;
  showDownloadButton?: boolean;
  onDownload?: (format: 'png' | 'excel') => void;
  // Interactive features
  onClick?: (vectorName: string) => void;
  enableHover?: boolean;
  // Loading state
  isLoading?: boolean;
  // Animation
  enableAnimation?: boolean;
  animationDuration?: number;
}

const VectorialDiagram: React.FC<VectorialDiagramProps> = ({
  size = 300,
  vectorLength = 80,
  showLabels = true,
  showAngles = true,
  textColor = '#374151',
  centerColor = '#dc2626',
  // Vector values (metrics)
  vrValue = 100,
  vbValue = 100,
  vyValue = 100,
  // Header functionality props with defaults
  showHeader = false,
  headerTitle = 'Vectorial Diagram',
  showDownloadButton = false,
  onDownload = () => {},
  // Interactive features
  onClick,
  enableHover = true,
  isLoading = false,
  // Animation
  enableAnimation = true,
  animationDuration = 2000,
}) => {
  const [hoveredVector, setHoveredVector] = useState<string | null>(null);
  const [animatedValues, setAnimatedValues] = useState({
    vr: 0,
    vb: 0,
    vy: 0,
  });
  const [tooltip, setTooltip] = useState<{
    x: number;
    y: number;
    visible: boolean;
    content: string;
  }>({
    x: 0,
    y: 0,
    visible: false,
    content: '',
  });
  const animationRef = useRef<number | undefined>(undefined);
  const downloadRef = useRef<HTMLDivElement>(null);

  const centerX = size / 2;
  const centerY = size / 2;

  // Animation effect for vector values
  useEffect(() => {
    if (enableAnimation) {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }

      const startTime = Date.now();
      // Start from current animated values, not from 0
      const startValues = {
        vr: animatedValues.vr,
        vb: animatedValues.vb,
        vy: animatedValues.vy,
      };
      const endValues = { vr: vrValue, vb: vbValue, vy: vyValue };

      const animate = () => {
        const elapsed = Date.now() - startTime;
        const progress = Math.min(elapsed / animationDuration, 1);

        const easeOut = 1 - Math.pow(1 - progress, 3);

        setAnimatedValues({
          vr: startValues.vr + (endValues.vr - startValues.vr) * easeOut,
          vb: startValues.vb + (endValues.vb - startValues.vb) * easeOut,
          vy: startValues.vy + (endValues.vy - startValues.vy) * easeOut,
        });

        if (progress < 1) {
          animationRef.current = requestAnimationFrame(animate);
        }
      };

      animate();
    } else {
      setAnimatedValues({ vr: vrValue, vb: vbValue, vy: vyValue });
    }

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [vrValue, vbValue, vyValue, enableAnimation, animationDuration]);

  // Calculate dynamic angles based on all voltage values and their relationships
  const getDynamicAngle = (baseAngle: number, vectorName: string) => {
    // const totalVoltage = animatedValues.vr + animatedValues.vb + animatedValues.vy;
    // const normalizedTotal = totalVoltage / 300; // Normalize to 0-1 (300V = 100% each phase)

    // Calculate imbalance factor based on voltage differences
    const vrFactor = animatedValues.vr / 100;
    const vbFactor = animatedValues.vb / 100;
    const vyFactor = animatedValues.vy / 100;

    // Calculate angle variation based on voltage imbalance
    const imbalanceFactor =
      Math.abs(vrFactor - vbFactor) + Math.abs(vbFactor - vyFactor) + Math.abs(vyFactor - vrFactor);
    // const angleVariation = imbalanceFactor * 45; // Up to 45 degrees variation based on imbalance

    if (vectorName === 'VB') {
      // VB stays vertical as reference
      return baseAngle;
    } else if (vectorName === 'VR') {
      // VR angle changes based on VR/VB ratio and total imbalance
      const vrVbRatio = animatedValues.vr / Math.max(animatedValues.vb, 1);
      const angleShift = (vrVbRatio - 1) * 20 + imbalanceFactor * 15;
      return baseAngle - angleShift;
    } else if (vectorName === 'VY') {
      // VY angle changes based on VY/VB ratio and total imbalance
      const vyVbRatio = animatedValues.vy / Math.max(animatedValues.vb, 1);
      const angleShift = (vyVbRatio - 1) * 20 + imbalanceFactor * 15;
      return baseAngle + angleShift;
    }
    return baseAngle;
  };

  // Vector definitions with dynamic angles based on all voltage values
  const vectors = [
    {
      name: 'VR',
      baseAngle: -135, // Southwest direction
      angle: getDynamicAngle(-135, 'VR'),
      color: '#dc2626', // Red
      description: `Red Phase Voltage: ${Math.round(animatedValues.vr)}V`,
      value: animatedValues.vr,
    },
    {
      name: 'VB',
      baseAngle: -90, // Straight up
      angle: getDynamicAngle(-90, 'VB'),
      color: '#059669', // Green
      description: `Blue Phase Voltage: ${Math.round(animatedValues.vb)}V`,
      value: animatedValues.vb,
    },
    {
      name: 'VY',
      baseAngle: 0, // Straight right
      angle: getDynamicAngle(0, 'VY'),
      color: '#2563eb', // Blue
      description: `Yellow Phase Voltage: ${Math.round(animatedValues.vy)}V`,
      value: animatedValues.vy,
    },
  ];

  // Handle mouse events
  const handleVectorHover = useCallback(
    (vectorName: string, e: any) => {
      if (enableHover) {
        setHoveredVector(vectorName);
        const stage = e.target.getStage();
        const pointerPosition = stage.getPointerPosition();
        const vector = vectors.find(v => v.name === vectorName);
        setTooltip({
          x: pointerPosition.x,
          y: pointerPosition.y - 30,
          visible: true,
          content: `${vector?.name}: ${vector?.description}`,
        });
      }
    },
    [enableHover, vectors]
  );

  const handleVectorLeave = useCallback(() => {
    setHoveredVector(null);
    setTooltip(prev => ({ ...prev, visible: false }));
  }, []);

  const handleVectorClick = useCallback(
    (vectorName: string) => {
      if (onClick) {
        onClick(vectorName);
      }
    },
    [onClick]
  );

  // Handle download
  const handleDownload = useCallback(
    async (format: 'png' | 'excel' = 'png') => {
      if (format === 'png') {
        if (showHeader && downloadRef.current) {
          try {
            // Use html2canvas when header is shown to capture everything
            const { default: html2canvas } = await import('html2canvas');
            const canvas = await html2canvas(downloadRef.current, {
              backgroundColor: '#ffffff',
              scale: 2,
              useCORS: true,
              allowTaint: false,
              height: downloadRef.current.offsetHeight,
              width: downloadRef.current.offsetWidth,
            });

            const dataURL = canvas.toDataURL('image/png');
            const link = document.createElement('a');
            link.download = `${headerTitle.replace(/\s+/g, '-').toLowerCase()}-vectorial-diagram.png`;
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
          // Use canvas toDataURL when no header
          const stage = document.querySelector('canvas');
          if (stage) {
            const dataURL = stage.toDataURL('image/png');
            const link = document.createElement('a');
            link.download = `${headerTitle.replace(/\s+/g, '-').toLowerCase()}-vectorial-diagram.png`;
            link.href = dataURL;
            link.style.display = 'none';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
          }
        }
      } else {
        onDownload(format);
      }
    },
    [headerTitle, onDownload, showHeader]
  );

  // Calculate vector endpoints
  const getVectorEndPoint = (angle: number, length: number) => {
    const angleRad = (angle * Math.PI) / 180;
    return {
      x: centerX + length * Math.cos(angleRad),
      y: centerY + length * Math.sin(angleRad),
    };
  };

  // Calculate angle between vectors
  const getAngleBetweenVectors = (angle1: number, angle2: number) => {
    let diff = Math.abs(angle1 - angle2);
    if (diff > 180) {
      diff = 360 - diff;
    }
    return diff;
  };

  // Chart content component
  const chartContent = (
    <div className='flex items-center justify-center p-4'>
      <Stage width={size} height={size}>
        <Layer>
          {/* Center point */}
          <Circle
            x={centerX}
            y={centerY}
            radius={4}
            fill={centerColor}
            stroke={centerColor}
            strokeWidth={2}
          />

          {/* Draw vectors */}
          {vectors.map(vector => {
            const endPoint = getVectorEndPoint(vector.angle, vectorLength);
            const isHovered = hoveredVector === vector.name;

            return (
              <Group
                key={vector.name}
                onMouseEnter={e => handleVectorHover(vector.name, e)}
                onMouseLeave={handleVectorLeave}
                onClick={() => handleVectorClick(vector.name)}
                style={{ cursor: onClick ? 'pointer' : 'default' }}
              >
                {/* Vector line */}
                <Line
                  points={[centerX, centerY, endPoint.x, endPoint.y]}
                  stroke={vector.color}
                  strokeWidth={isHovered ? 4 : 3}
                  lineCap='round'
                  opacity={isHovered ? 0.8 : 1}
                />

                {/* Arrow head */}
                <Line
                  points={[
                    endPoint.x - 8 * Math.cos(((vector.angle - 30) * Math.PI) / 180),
                    endPoint.y - 8 * Math.sin(((vector.angle - 30) * Math.PI) / 180),
                    endPoint.x,
                    endPoint.y,
                    endPoint.x - 8 * Math.cos(((vector.angle + 30) * Math.PI) / 180),
                    endPoint.y - 8 * Math.sin(((vector.angle + 30) * Math.PI) / 180),
                  ]}
                  stroke={vector.color}
                  strokeWidth={isHovered ? 3 : 2}
                  lineCap='round'
                  opacity={isHovered ? 0.8 : 1}
                />

                {/* Vector label with animated value */}
                {showLabels && (
                  <Group>
                    <Text
                      x={endPoint.x + 10}
                      y={endPoint.y - 20}
                      text={vector.name}
                      fontSize={isHovered ? 18 : 16}
                      fontFamily='Manrope, sans-serif'
                      fontWeight='bold'
                      fill={vector.color}
                      align='center'
                      verticalAlign='middle'
                    />
                    <Text
                      x={endPoint.x + 10}
                      y={endPoint.y - 5}
                      text={`${Math.round(vector.value)}V`}
                      fontSize={isHovered ? 12 : 10}
                      fontFamily='Manrope, sans-serif'
                      fill={vector.color}
                      align='center'
                      verticalAlign='middle'
                    />
                  </Group>
                )}
              </Group>
            );
          })}

          {/* Draw angle arcs and labels */}
          {showAngles && (
            <Group>
              {/* Angle between VR and VB */}
              <Text
                x={centerX - 20}
                y={centerY - 20}
                text={`${Math.round(getAngleBetweenVectors(vectors[0].angle, vectors[1].angle))}°`}
                fontSize={12}
                fontFamily='Manrope, sans-serif'
                fill={textColor}
                align='center'
                verticalAlign='middle'
              />

              {/* Angle between VB and VY */}
              <Text
                x={centerX + 20}
                y={centerY - 20}
                text={`${Math.round(getAngleBetweenVectors(vectors[1].angle, vectors[2].angle))}°`}
                fontSize={12}
                fontFamily='Manrope, sans-serif'
                fill={textColor}
                align='center'
                verticalAlign='middle'
              />

              {/* Angle between VY and VR */}
              <Text
                x={centerX + 10}
                y={centerY + 20}
                text={`${Math.round(getAngleBetweenVectors(vectors[2].angle, vectors[0].angle))}°`}
                fontSize={12}
                fontFamily='Manrope, sans-serif'
                fill={textColor}
                align='center'
                verticalAlign='middle'
              />
            </Group>
          )}

          {/* Tooltip */}
          {tooltip.visible && enableHover && (
            <Group>
              <Rect
                x={tooltip.x - 80}
                y={tooltip.y - 25}
                width={160}
                height={50}
                fill='rgba(0, 0, 0, 0.8)'
                cornerRadius={8}
                shadowColor='black'
                shadowBlur={10}
                shadowOffset={{ x: 0, y: 2 }}
              />
              <Text
                x={tooltip.x}
                y={tooltip.y - 10}
                text={tooltip.content}
                fontSize={12}
                fontFamily='Manrope, sans-serif'
                fill='white'
                align='center'
                verticalAlign='middle'
                offsetX={80}
                offsetY={6}
              />
            </Group>
          )}
        </Layer>
      </Stage>
    </div>
  );

  if (!showHeader) {
    return chartContent;
  }

  return (
    <div ref={downloadRef}>
      <Holder
        title={headerTitle}
        hasDownload={showDownloadButton}
        onDownload={format => handleDownload(format)}
        loading={isLoading}
        contentPadding='px-4 py-4'
      >
        {chartContent}
      </Holder>
    </div>
  );
};

export default VectorialDiagram;
