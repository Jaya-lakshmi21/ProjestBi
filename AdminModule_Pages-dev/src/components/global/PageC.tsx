import DGCard from '@/components/global/DGCard';
import SplitSlideshow from '@/components/LoginSlider/SplitSlideshow';
import RightAngle from '@/graphs/RightAngle.tsx';
import Error from '@components/Error/Error';
import { Form } from '@components/Form';
import Input from '@components/Form/Input';
import ConfirmationPage from '@components/Occupancy-Vacency/ConfirmationPage';
import FreezeStatus from '@components/Occupancy-Vacency/FreezeStatus';
import Payment from '@components/Occupancy-Vacency/Payment';
import UsageSummaryPage from '@components/Occupancy-Vacency/UsageSummartPage';
import MaintenanceMap from '@components/MaintenanceMap';
import RangePicker from '@components/RangePicker/RangePicker';
import ActivityLogCard from '@components/Ticket/ActivityLogCard';
import ChatApplication from '@components/Ticket/ChatApplication';
import ChatComponent from '@components/Ticket/ChatComponent';
import TicketConversationPanel from '@components/Ticket/TicketConversationPanel';
import TicketInfoCard from '@components/Ticket/TicketInfoCard';
import BarChart from '@graphs/BarChart';
import CapacityGauge from '@graphs/CapacityGauge';
import DynamicPowerTriangle from '@graphs/DynamicPowerTriangle';
import GaugeChart from '@graphs/GaugeChart';
import LineChart from '@graphs/LineChart';
import PieChart from '@graphs/PieChart';
import PieRadiusChart from '@graphs/PieRadiusChart';
import StackedBarChart from '@graphs/StackedBarChart';
import ThresholdChart from '@graphs/ThresholdChart';
import VectorialDiagram from '@graphs/VectorialDiagram';
import VectorDiagram from '@graphs/vectorTest';
import VectorTest from '@graphs/vectorTest.tsx';
import AddConsumer from '@pages/AddConsumer';
import ConsumerRegistrationSteps from '@pages/AddConsumer/ConsumerRegistrationSteps';
import Step1 from '@pages/AddConsumer/Step1';
import Step2 from '@pages/AddConsumer/Step2';
import Step3 from '@pages/AddConsumer/Step3';
import ConsumerDetailView from '@pages/ConsumerDetailView';
import LoginV2 from '@pages/LoginV2';
import { Squircle } from '@squircle-js/react';
import React from 'react';
import ProfileContent from '../../pages/ProfileContent';
import ProfileSidebar from '../../pages/ProfileSidebar';
import TicketInformationPannel from '../Ticket/TIcketInformationPannel';
import ActivityLog from './ActivityLog';
import ApplicationCard from './ApplicationCard';
import Button from './Button';
import Calendar from './Calendar';
import Card from './Card';
import Carousel from './Carousel';
import DatePicker from './DatePicker';
import Dropdown from './Dropdown';
import ElectricalMetricsCard from './ElectricalMetricsCard';
import ExpandableTable from './ExpandableTable';
import FormContainer from './FormContainer';
import GoogleMap from './GoogleMap.tsx';
import Heading from './Heading';
import Holder from './Holder';
import InputText from './InputText.tsx';
import LoadingSpinner from './LoadingSpinner';
import Modal from './Modal';
import NodeChart from './NodeChart';
import OccupancyHeader from './OccupancyHeader';
import PageHeader from './PageHeader';
import PageInformation from './PageInformation';
import Permissions from './Permissions';
import RecentActivities from './RecentActivities';
import Search from './Search';
import SectionHeader from './SectionHeader';
import SimpleTracker from './SimpleTracker';
import Spinner from './Spinner';
import SquircleSection from './SquircleSection';
import StatusCard from './StatusCard';
import Stepper from './Stepper';
import Steps from './Steps';
import SummaryInfo from './SummaryInfo';
import Table from './Table';
import Tabs from './Tabs';
import TimeRangeSelector from './TimeRangeSelector';
import TopLevelHierarchy from './TopLevelHierarchy';
import ModalHeader from '@/Modules/My-Gate/Components/ModalHeader';

import AuthorizationCard from '@/Modules/My-Gate/Components/AuthorizationCard';

import ModalTabs from '@/components/ModalComponents/ModalTabs';
const componentMap: Record<string, React.ComponentType<any>> = {

  Card,
  Button,
  Table,
  SquircleSection,
  Dropdown,
  Modal,
  Spinner,
  Tabs,
  PageHeader,
  RecentActivities,
  Search,
  DatePicker,
  Calendar,
  ExpandableTable,
  Holder,
  LoadingSpinner,
  Heading,
  TimeRangeSelector,
  BarChart,
  ModalHeader,
  PieChart,
  PieRadiusChart,
  GaugeChart,
  CapacityGauge,
  VectorialDiagram,
  PowerTriangle: DynamicPowerTriangle,
  TopLevelHierarchy,
  Stepper,
  FormContainer,
  Form,
  SectionHeader,
  TicketInfoCard,
  ActivityLogCard,
  ChatComponent,
  Carousel,
  SplitSlideshow,
  LoginV2,
  PageInformation,
  SummaryInfo,
  TicketConversationPanel,
  TicketInformationPannel,
  ActivityLog,
  ChatApplication,
  Permissions,
  ProfileSidebar,
  ProfileContent,
  Steps,
  OccupancyHeader,
  ConfirmationPage,
  UsageSummaryPage,
  ElectricalMetricsCard,
  Payment,
  FreezeStatus,
  ApplicationCard,
  StatusCard,
  DGCard,
  NodeChart,
  Error,
  StackedBarChart,
  GoogleMap,
  MaintenanceMap,
  ThresholdChart,
  ConsumerDetailView,
  RangePicker,
  VectorDiagram,
  Input,
  RightAngle,
  SimpleTracker,
  InputText,
  VectorTest,
  LineChart,
  AddConsumer,
  ConsumerRegistrationSteps,
  Step1,
  Step2,
  Step3,
  AuthorizationCard,
  ModalTabs,
};

type LayoutType = 'row' | 'column' | 'grid';

interface RowConfig {
  bg?: string;
  className?: string;
  layout?: 'row' | 'column' | 'grid';
  gridColumns?: number;
  gridRows?: 1 | 2 | 3 | 4 | 5 | 6;
  gap?: string;
  span?: number | { col?: number; row?: number };
  squircle?: {
    cornerRadius?: number;
    cornerSmoothing?: number;
  };
  columns: Array<
    | string
    | {
        name: string;
        props?: Record<string, unknown>;
        span?: number | { col?: number; row?: number };
        align?: 'start' | 'center' | 'end' | 'stretch';
      }
  >;
}

interface LayoutConfig {
  type: LayoutType;
  columns?: number;
  gridRows?: 1 | 2 | 3 | 4 | 5 | 6;
  gap?: string;
  className?: string;
  bg?: string;
  squircle?: {
    cornerRadius?: number;
    cornerSmoothing?: number;
  };
  rows?: RowConfig[];
}

export interface SectionConfig {
  layout: LayoutConfig;
  components?: Array<
    | string
    | {
        name: string;
        props?: Record<string, unknown>;
        span?: number | { col?: number; row?: number };
        align?: 'start' | 'center' | 'end' | 'stretch';
      }
  >;
}

interface PageProps {
  sections: SectionConfig[];
  sectionWrapperClassName?: string;
  style?: React.CSSProperties;
}

const getLayoutClass = (layout?: LayoutConfig) => {
  if (!layout) return '';
  const { type, columns, gridRows, gap, className, bg } = layout;

  let baseClass = '';
  switch (type) {
    case 'row':
      baseClass = `flex flex-row ${gap || 'gap-4'}`;
      break;
    case 'column':
      baseClass = `flex flex-col ${gap || 'gap-4'}`;
      break;
    case 'grid': {
      let gridClass = `grid ${gap || 'gap-4'}`;
      if (columns) {
        const gridColsMap: Record<number, string> = {
          1: 'grid-cols-1',
          2: 'grid-cols-2',
          3: 'grid-cols-3',
          4: 'grid-cols-4',
          5: 'grid-cols-5',
          6: 'grid-cols-6',
          7: 'grid-cols-7',
          8: 'grid-cols-8',
          9: 'grid-cols-9',
          10: 'grid-cols-10',
          11: 'grid-cols-11',
          12: 'grid-cols-12',
        };
        gridClass += ` ${gridColsMap[columns]}`;
      }
      if (gridRows) {
        const gridRowsMap: Record<number, string> = {
          1: 'grid-rows-1',
          2: 'grid-rows-2',
          3: 'grid-rows-3',
          4: 'grid-rows-4',
          5: 'grid-rows-5',
          6: 'grid-rows-6',
        };
        gridClass += ` ${gridRowsMap[gridRows]}`;
      }
      baseClass = gridClass;
      break;
    }
    default:
      baseClass = '';
  }

  return `${baseClass} ${className || ''} ${bg || ''}`.trim();
};

const getRowClass = (row: RowConfig) => {
  const { layout = 'row', gridColumns, gridRows, gap, className, bg } = row;

  let baseClass = '';
  switch (layout) {
    case 'row':
      baseClass = `flex flex-row ${gap || 'gap-4'}`;
      break;
    case 'column':
      baseClass = `flex flex-col ${gap || 'gap-4'}`;
      break;
    case 'grid': {
      let gridClass = `grid ${gap || 'gap-4'}`;
      if (gridColumns) {
        const gridColsMap: Record<number, string> = {
          1: 'grid-cols-1',
          2: 'grid-cols-2',
          3: 'grid-cols-3',
          4: 'grid-cols-4',
          5: 'grid-cols-5',
          6: 'grid-cols-6',
          7: 'grid-cols-7',
          8: 'grid-cols-8',
          9: 'grid-cols-9',
          10: 'grid-cols-10',
          11: 'grid-cols-11',
          12: 'grid-cols-12',
        };
        gridClass += ` ${gridColsMap[gridColumns]}`;
      }
      if (gridRows) {
        const gridRowsMap: Record<number, string> = {
          1: 'grid-rows-1',
          2: 'grid-rows-2',
          3: 'grid-rows-3',
          4: 'grid-rows-4',
          5: 'grid-rows-5',
          6: 'grid-rows-6',
        };
        gridClass += ` ${gridRowsMap[gridRows]}`;
      }
      baseClass = gridClass;
      break;
    }
    default:
      baseClass = `flex flex-row ${gap || 'gap-4'}`;
  }

  return ` ${baseClass} ${className || ''} ${bg || ''}`.trim();
};

const getSpanClasses = (span: number | { col?: number; row?: number } | undefined) => {
  if (!span) return '';

  if (typeof span === 'number') {
    // Handle number span (col-span only)
    switch (span) {
      case 1:
        return 'col-span-1';
      case 2:
        return 'col-span-2';
      case 3:
        return 'col-span-3';
      case 4:
        return 'col-span-4';
      case 5:
        return 'col-span-5';
      case 6:
        return 'col-span-6';
      case 7:
        return 'col-span-7';
      case 8:
        return 'col-span-8';
      case 9:
        return 'col-span-9';
      case 10:
        return 'col-span-10';
      case 11:
        return 'col-span-11';
      case 12:
        return 'col-span-12';
      default:
        return '';
    }
  }

  const classes = [];
  if (span.col) {
    // Handle col span with any number
    switch (span.col) {
      case 1:
        classes.push('col-span-1');
        break;
      case 2:
        classes.push('col-span-2');
        break;
      case 3:
        classes.push('col-span-3');
        break;
      case 4:
        classes.push('col-span-4');
        break;
      case 5:
        classes.push('col-span-5');
        break;
      case 6:
        classes.push('col-span-6');
        break;
      case 7:
        classes.push('col-span-7');
        break;
      case 8:
        classes.push('col-span-8');
        break;
      case 9:
        classes.push('col-span-9');
        break;
      case 10:
        classes.push('col-span-10');
        break;
      case 11:
        classes.push('col-span-11');
        break;
      case 12:
        classes.push('col-span-12');
        break;
    }
  }
  if (span.row) {
    // Handle row span with any number
    switch (span.row) {
      case 1:
        classes.push('row-span-1');
        break;
      case 2:
        classes.push('row-span-2');
        break;
      case 3:
        classes.push('row-span-3');
        break;
      case 4:
        classes.push('row-span-4');
        break;
      case 5:
        classes.push('row-span-5');
        break;
      case 6:
        classes.push('row-span-6');
        break;
    }
  }

  return classes.join(' ');
};

const getAlignClasses = (
  align?: 'start' | 'center' | 'end' | 'stretch',
  isGrid: boolean = false
) => {
  if (!align) return '';

  if (isGrid) {
    switch (align) {
      case 'start':
        return 'justify-self-start';
      case 'center':
        return 'justify-self-center';
      case 'end':
        return 'justify-self-end';
      case 'stretch':
        return 'justify-self-stretch';
      default:
        return '';
    }
  } else {
    switch (align) {
      case 'start':
        return 'self-start';
      case 'center':
        return 'self-center';
      case 'end':
        return 'self-end';
      case 'stretch':
        return 'self-stretch';
      default:
        return '';
    }
  }
};

/**
 * Detects squircle pattern in className and extracts it
 * Supports patterns like: "squircle", "bg:squircle", "squircle:30", "squircle:30:1"
 * Returns: { hasSquircle: boolean, className: string (cleaned), cornerRadius?: number, cornerSmoothing?: number }
 */
const detectSquircleFromClassName = (className?: string) => {
  if (!className) return { hasSquircle: false, className: '' };

  // Patterns to match: squircle, bg:squircle, squircle:30, squircle:30:1
  const squirclePattern = /(?:^|\s)(?:bg:)?squircle(?::(\d+))?(?::(\d+(?:\.\d+)?))?(?=\s|$)/i;
  const match = className.match(squirclePattern);

  if (!match) {
    return { hasSquircle: false, className: className.trim() };
  }

  // Remove squircle pattern from className
  const cleanedClassName = className.replace(squirclePattern, '').trim();
  const cornerRadius = match[1] ? parseInt(match[1], 10) : undefined;
  const cornerSmoothing = match[2] ? parseFloat(match[2]) : undefined;

  return {
    hasSquircle: true,
    className: cleanedClassName,
    cornerRadius,
    cornerSmoothing,
  };
};

const Page: React.FC<PageProps> = ({ sections, sectionWrapperClassName = '', style = {} }) => {
  return (
    <div className={`w-full h-full flex flex-col gap-4`} style={style}>
      {sections.map((section, idx) => {
        if (section.layout && section.layout.rows) {
          // Check for squircle in layout config or className
          const squircleFromClassName = detectSquircleFromClassName(section.layout.className);
          const hasSquircle = section.layout.squircle || squircleFromClassName.hasSquircle;
          const squircleConfig = section.layout.squircle || (squircleFromClassName.hasSquircle ? {
            cornerRadius: squircleFromClassName.cornerRadius,
            cornerSmoothing: squircleFromClassName.cornerSmoothing,
          } : undefined);

          // Get cleaned className (without squircle pattern)
          const cleanedLayout = {
            ...section.layout,
            className: squircleFromClassName.className || section.layout.className,
          };
          const sectionClass = getLayoutClass(cleanedLayout);
          
          const sectionContent = (
            <>
              {section.layout.rows.map((row, rowIdx) => {
                const rowSquircleFromClassName = detectSquircleFromClassName(row.className);
                const rowHasSquircle = row.squircle || rowSquircleFromClassName.hasSquircle;
                const rowSquircleConfig = row.squircle || (rowSquircleFromClassName.hasSquircle ? {
                  cornerRadius: rowSquircleFromClassName.cornerRadius,
                  cornerSmoothing: rowSquircleFromClassName.cornerSmoothing,
                } : undefined);

                // Get cleaned className (without squircle pattern)
                const cleanedRow = {
                  ...row,
                  className: rowSquircleFromClassName.className || row.className,
                };
                const rowClass = getRowClass(cleanedRow);
                const rowSpanClasses = getSpanClasses(row.span);
                const rowElement = (
                  <div key={rowIdx} className={`${rowClass}`}>
                    {row.columns.map((comp, cidx) => {
                      let name: string;
                      let props: Record<string, unknown> = {};
                      let span: number | { col?: number; row?: number } | undefined;
                      let align: 'start' | 'center' | 'end' | 'stretch' | undefined;

                      if (typeof comp === 'string') {
                        name = comp;
                      } else {
                        name = comp.name;
                        props = comp.props || {};
                        span = comp.span;
                        align = comp.align;
                      }

                      const Component = componentMap[name];
                      if (!Component) {
                        return (
                          <div key={cidx} className="text-danger">
                            Unknown component: {name}
                          </div>
                        );
                      }

                      // Optimize Modal rendering - only render when needed
                      const shouldRenderComponent = name === 'Modal' ? props.isOpen : true;

                      const componentElement = shouldRenderComponent ? (
                        <Component key={cidx} {...props} />
                      ) : null;
                      const spanClasses = getSpanClasses(span);
                      const alignClasses = getAlignClasses(align, row.layout === 'grid');

                      if (spanClasses && row.layout === 'grid') {
                        return (
                          <div key={cidx} className={`${spanClasses} ${alignClasses}`.trim()}>
                            {componentElement}
                          </div>
                        );
                      }

                      if (alignClasses) {
                        return (
                          <div key={cidx} className={alignClasses}>
                            {componentElement}
                          </div>
                        );
                      }

                      return componentElement;
                    })}
                  </div>
                );

                // Wrap in Squircle if squircle config is present (from property or className)
                const finalRowElement = rowHasSquircle && rowSquircleConfig ? (
                  <Squircle
                    key={rowIdx}
                    cornerRadius={rowSquircleConfig.cornerRadius || 30}
                    cornerSmoothing={rowSquircleConfig.cornerSmoothing || 1}
                    className={rowClass}
                  >
                    {row.columns.map((comp, cidx) => {
                      let name: string;
                      let props: Record<string, unknown> = {};
                      let span: number | { col?: number; row?: number } | undefined;
                      let align: 'start' | 'center' | 'end' | 'stretch' | undefined;

                      if (typeof comp === 'string') {
                        name = comp;
                      } else {
                        name = comp.name;
                        props = comp.props || {};
                        span = comp.span;
                        align = comp.align;
                      }

                      const Component = componentMap[name];
                      if (!Component) {
                        return (
                          <div key={cidx} className="text-danger">
                            Unknown component: {name}
                          </div>
                        );
                      }

                      const shouldRenderComponent = name === 'Modal' ? props.isOpen : true;
                      const componentElement = shouldRenderComponent ? (
                        <Component key={cidx} {...props} />
                      ) : null;
                      const spanClasses = getSpanClasses(span);
                      const alignClasses = getAlignClasses(align, row.layout === 'grid');

                      if (spanClasses && row.layout === 'grid') {
                        return (
                          <div key={cidx} className={`${spanClasses} ${alignClasses}`.trim()}>
                            {componentElement}
                          </div>
                        );
                      }

                      if (alignClasses) {
                        return (
                          <div key={cidx} className={alignClasses}>
                            {componentElement}
                          </div>
                        );
                      }

                      return componentElement;
                    })}
                  </Squircle>
                ) : (
                  rowElement
                );

                if (rowSpanClasses) {
                  return (
                    <div key={rowIdx} className={rowSpanClasses}>
                      {finalRowElement}
                    </div>
                  );
                }

                return finalRowElement;
              })}
            </>
          );

          // Wrap section in Squircle if needed
          if (hasSquircle && squircleConfig) {
            return (
              <Squircle
                key={idx}
                cornerRadius={squircleConfig.cornerRadius || 30}
                cornerSmoothing={squircleConfig.cornerSmoothing || 1}
                className={`${sectionClass} ${sectionWrapperClassName}`.trim()}
              >
                {sectionContent}
              </Squircle>
            );
          }

          return (
            <section key={idx} className={`${sectionClass} ${sectionWrapperClassName}`.trim()}>
              {sectionContent}
            </section>
          );
        }

        // Check for squircle in flat components section
        const squircleFromClassName = detectSquircleFromClassName(section.layout.className);
        const hasSquircle = section.layout.squircle || squircleFromClassName.hasSquircle;
        const squircleConfig = section.layout.squircle || (squircleFromClassName.hasSquircle ? {
          cornerRadius: squircleFromClassName.cornerRadius,
          cornerSmoothing: squircleFromClassName.cornerSmoothing,
        } : undefined);

        // Get cleaned className (without squircle pattern)
        const cleanedLayout = {
          ...section.layout,
          className: squircleFromClassName.className || section.layout.className,
        };
        const sectionClass = getLayoutClass(cleanedLayout);

        const sectionContent = (
          <>
            {section.components?.map((comp, cidx) => {
              let name: string;
              let props: Record<string, unknown> = {};
              let span: number | { col?: number; row?: number } | undefined;
              let align: 'start' | 'center' | 'end' | 'stretch' | undefined;

              if (typeof comp === 'string') {
                name = comp;
              } else {
                name = comp.name;
                props = comp.props || {};
                span = comp.span;
                align = comp.align;
              }

              const Component = componentMap[name];
              if (!Component) {
                return (
                  <div key={cidx} className="text-danger">
                    Unknown component: {name}
                  </div>
                );
              }

              // Optimize Modal rendering - only render when needed
              const shouldRenderComponent = name === 'Modal' ? props.isOpen : true;

              const componentElement = shouldRenderComponent ? (
                <Component key={cidx} {...props} />
              ) : null;
              const spanClasses = getSpanClasses(span);
              const alignClasses = getAlignClasses(align, section.layout.type === 'grid');

              if (spanClasses && section.layout.type === 'grid') {
                return (
                  <div key={cidx} className={`${spanClasses} ${alignClasses}`.trim()}>
                    {componentElement}
                  </div>
                );
              }

              if (alignClasses) {
                return (
                  <div key={cidx} className={alignClasses}>
                    {componentElement}
                  </div>
                );
              }

              return componentElement;
            })}
          </>
        );

        // Wrap section in Squircle if needed
        if (hasSquircle && squircleConfig) {
          return (
            <Squircle
              key={idx}
              cornerRadius={squircleConfig.cornerRadius || 30}
              cornerSmoothing={squircleConfig.cornerSmoothing || 1}
              className={`${sectionClass} ${sectionWrapperClassName}`.trim()}
            >
              {sectionContent}
            </Squircle>
          );
        }

        return (
          <section
            key={idx}
            className={`${sectionClass} ${sectionWrapperClassName}`.trim()}
          >
            {sectionContent}
          </section>
        );
      })}
    </div>
  );
};

export default Page;
