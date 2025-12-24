import { FILTER_STYLES } from "@/contexts/FilterStyleContext";
import "@/styles/custom.css";
import CardSkeleton from "@components/skeletons/CardSkeleton";
import { formatTableDate } from "@/utils/dateFormat";
import { Squircle } from "@squircle-js/react";
import { useRef, useState, useEffect } from "react";
import { createPortal } from "react-dom";
import Icon from "./Icon";
import VersionManager from "@/utils/VersionController";

interface CardProps {
  title: string;
  value: string | number;
  icon: string;
  showTrend?: boolean;
  comparisonValue?: number;
  previousValue?: string;
  subtitle1?: string;
  subtitle2?: string;
  loading?: boolean;
  onValueClick?: () => void;
  iconStyle?:
    | keyof typeof FILTER_STYLES
    | (typeof FILTER_STYLES)[keyof typeof FILTER_STYLES];
  bg?: string;
  iconClassName?: string;
  width?: string;
  height?: string;
  titleFontSize?: string;
  valueFontSize?: string;
  infoContent?: string;
  autoDateFormat?: boolean;
  version?: string;
  containerClassName?: string;
  contentClassName?: string;
  footerClassName?: string;
}

const Card = ({
  title,
  value,
  icon,
  showTrend,
  comparisonValue,
  previousValue,
  subtitle1,
  subtitle2,
  loading = false,
  onValueClick,
  iconStyle,
  bg,
  iconClassName = "w-7 h-7 lg:w-6 lg:h-6 md:w-5 md:h-5 sm:w-4 sm:h-4",
  width = "w-14 h-14 lg:w-12 lg:h-12 md:w-10 md:h-10 sm:w-8 sm:h-8",
  height = "w-14 h-14 lg:w-12 lg:h-12 md:w-10 md:h-10 sm:w-8 sm:h-8",
  titleFontSize = "text-lg md:text-base sm:text-sm",
  valueFontSize = "text-2xl lg:text-2xl md:text-xl sm:text-lg",
  infoContent,
  autoDateFormat = false,
  version: versionProp,
  containerClassName = "w-full h-full",
  contentClassName = "flex justify-between items-start p-7 md:p-5.5 sm:p-4 dark:border-dark-border bg-white dark:bg-primary-dark",
  footerClassName = "flex justify-between items-start px-5 md:px-5 sm:px-3 py-3 md:py-2.5 sm:py-2 min-h-[3rem] md:min-h-[2.5rem] sm:min-h-[2rem] bg-background-secondary dark:bg-primary-dark",
}: CardProps) => {
  // Store component version from backend (using VersionManager)
  useEffect(() => {
    const componentName = "card-component";
    const versionManager = VersionManager.getInstance();
    
    // Use version prop if provided, otherwise get from VersionManager (with fallback)
    const versionToStore = versionProp || versionManager.getVersion(componentName) || "1.0.0";
    
    // Register the version
    versionManager.registerComponent(componentName, versionToStore);
  }, [versionProp]);

  const [showTooltip, setShowTooltip] = useState(false);
  const [tooltipPos, setTooltipPos] = useState({ top: 0, left: 0 });
  const [isTooltipReady, setIsTooltipReady] = useState(false);
  const iconRef = useRef<HTMLDivElement>(null);

  const updateTooltipPosition = () => {
    if (!iconRef.current) return;

    const rect = iconRef.current.getBoundingClientRect();
    const tooltipWidth = 270;
    const tooltipHeight = 100;
    const padding = 8;

    let top = rect.bottom + padding;
    let left = rect.left + rect.width / 2;

    // Flip tooltip above if not enough space below
    if (top + tooltipHeight > window.innerHeight) {
      top = rect.top - tooltipHeight - padding;
    }

    // Prevent off-screen overflow
    if (left - tooltipWidth / 2 < 8) left = tooltipWidth / 2 + 8;
    if (left + tooltipWidth / 2 > window.innerWidth - 8)
      left = window.innerWidth - tooltipWidth / 2 - 8;

    setTooltipPos({ top, left });
    setIsTooltipReady(true);
    return true;
  };

  const handleMouseEnter = () => {
    if (iconRef.current && updateTooltipPosition()) {
      setShowTooltip(true);
    }
  };

  useEffect(() => {
    if (showTooltip && iconRef.current) {
      updateTooltipPosition();
    }
  }, [showTooltip]);

  const formatDisplayValue = (val: string | number): string => {
    if (autoDateFormat) return formatTableDate(val);
    if (typeof val === "string") return val;
    if (val === 0) return "0";
    const num = Number(val);
    if (num % 1 === 0) return num.toString();
    const decimalPlaces = (num.toString().split(".")[1] || "").length;
    return decimalPlaces > 2 ? num.toFixed(2) : num.toString();
  };

  if (loading || value === "" || value === null || value === undefined) {
    return <CardSkeleton />;
  }

  // Tooltip element rendered outside the card
  const tooltipElement =
    showTooltip && infoContent && isTooltipReady
      ? createPortal(
          <div
            onMouseEnter={() => setShowTooltip(true)}
            onMouseLeave={() => setShowTooltip(false)}
            style={{
              position: "fixed",
              top: tooltipPos.top,
              left: tooltipPos.left,
              transform: "translate(-50%, 0)",
              zIndex: 99999,
            }}
            className="w-[270px] max-w-[90vw] bg-white dark:bg-primary-dark border border-primary-border dark:border-dark-border rounded-xl shadow-lg p-3 text-xs text-neutral-dark dark:text-surface leading-relaxed tooltip-fade show whitespace-pre-line"
          >
            {infoContent}
          </div>,
          document.body
        )
      : null;

  return (
    <div
      style={{ filter: "drop-shadow(0px 2px 2px var(--color-shadow-primary))" }}
      className={`relative card-container ${containerClassName}`}
    >
      <Squircle
        cornerRadius={24}
        cornerSmoothing={1}
        className="w-full h-full min-h-[140px] md:min-h-[130px] sm:min-h-[120px] bg-background-secondary overflow-hidden dark:bg-primary-dark"
      >
        <Squircle
          cornerRadius={24}
          cornerSmoothing={1}
          className={`${contentClassName} ${
            onValueClick ? "cursor-pointer transition-shadow duration-200" : ""
          }`}
          onClick={onValueClick}
        >
          <div className="flex flex-col gap-4 md:gap-3 sm:gap-2 relative">
            <div className="flex items-center gap-2 relative">
              <h3 className={`${titleFontSize} text-main dark:text-white`}>
                {title}
              </h3>

              {/* Info icon trigger */}
              {infoContent && (
                <div
                  ref={iconRef}
                  className="relative z-50"
                  onMouseEnter={handleMouseEnter}
                  onMouseLeave={() => {
                    setShowTooltip(false);
                    setIsTooltipReady(false);
                  }}
                >
                  <button
                    className="w-4 h-4 flex justify-center items-center rounded-full cursor-pointer"
                    aria-label="Information"
                    type="button"
                  >
                    <img alt="Info" src="icons/info.svg" className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            <p
              className={`${valueFontSize} font-bold flex items-center gap-2 md:gap-2 sm:gap-1 ${
                onValueClick
                  ? "hover:text-primary transition-colors duration-200"
                  : ""
              }`}
              style={{ color: "var(--color-primary)" }}
            >
              {formatDisplayValue(value)}
              {showTrend && (
                <span
                  role="img"
                  aria-label={
                    comparisonValue && comparisonValue > 0
                      ? "Trending Up"
                      : "Trending Down"
                  }
                  className={`rounded-full p-1.5 md:p-1 sm:p-0.5 ${
                    comparisonValue && comparisonValue > 0
                      ? "bg-secondary"
                      : "bg-warning"
                  }`}
                >
                  <img
                    src={
                      comparisonValue && comparisonValue > 0
                        ? "icons/arrow-trend-up.svg"
                        : "icons/arrow-trend-down.svg"
                    }
                    alt=""
                    className="w-4 h-4 md:w-3 md:h-3 sm:w-2 sm:h-2"
                  />
                </span>
              )}
            </p>

            {previousValue && (
              <p className="text-sm md:text-sm sm:text-xs text-text-secondary font-normal -mt-1 mb-1">
                {previousValue}
              </p>
            )}
          </div>

          {icon && (
            <figure
              className={`p-2.5 md:p-2 sm:p-1.5 ${
                bg || "bg-stat-icon-gradient"
              } rounded-full ${width} ${height} flex items-center justify-center`}
            >
              <Icon
                src={icon}
                alt={`${title} Icon`}
                className={iconClassName}
                iconStyle={iconStyle}
              />
            </figure>
          )}
        </Squircle>

        <footer className={footerClassName}>
          {subtitle1 ? (
            <p className="text-base md:text-sm sm:text-xs text-text-secondary font-normal">
              {subtitle1}
            </p>
          ) : (
            <span></span>
          )}
          {subtitle2 ? (
            <p className="text-base md:text-sm sm:text-xs text-text-secondary font-normal text-right">
              {subtitle2}
            </p>
          ) : null}
        </footer>
      </Squircle>

      {/* Render tooltip outside Squircle */}
      {tooltipElement}
    </div>
  );
};

export default Card;