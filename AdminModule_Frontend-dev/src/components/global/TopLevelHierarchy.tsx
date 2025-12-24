import React, { useState, useRef, useEffect } from 'react';

interface MenuItem {
  id: string;
  label: string;
  isDestructive?: boolean;
  link?: string;
}

interface NodeType {
  hierarchy_type_title: string;
  id: number;
  name: string;
  count?: number;
  children?: NodeType[];
  [key: string]: unknown;
}

interface TopLevelHierarchyProps {
  nodes: NodeType[];
  title?: string;
  actions?: MenuItem[];
  onActionClick?: (actionId: string, node: NodeType) => void;
  showActions?: boolean;
  autoDateFormat?: boolean;
}

const TopLevelHierarchy: React.FC<TopLevelHierarchyProps> = ({
  nodes,
  actions = [],
  onActionClick,
  showActions = true,
}) => {
  const [expandedNodes, setExpandedNodes] = useState<Record<string, boolean>>({});
  const [showEditMenu, setShowEditMenu] = useState(false);
  const [editMenuPosition, setEditMenuPosition] = useState({ x: 0, y: 0 });
  const [selectedNode, setSelectedNode] = useState<NodeType | null>(null);
  const [isParentMenu, setIsParentMenu] = useState(false);
  const editMenuRef = useRef<HTMLDivElement>(null);
  const dropdownIconRef = useRef<HTMLDivElement>(null);

  const defaultParentActions: MenuItem[] = [
    { id: 'edit-asset-title', label: 'Edit Asset Title' },
    { id: 'change-node-to-sub-node', label: 'Change Node to Sub Node' },
    { id: 'download-template', label: 'Download Template' },
    { id: 'duplicate-entire-asset', label: 'Duplicate Entire Asset' },
    { id: 'remove-sub-node-list', label: 'Remove Sub Node List' },
    { id: 'delete', label: 'Delete', isDestructive: true },
  ];

  const defaultChildActions: MenuItem[] = [
    { id: 'edit-asset-name', label: 'Edit Asset Name' },
    { id: 'change-child', label: 'Change Child' },
    { id: 'download-template', label: 'Download Template' },
    { id: 'delete', label: 'Delete', isDestructive: true },
  ];

  const handleMenuClick = (e: React.MouseEvent<HTMLSpanElement>, node?: NodeType) => {
    e.stopPropagation();
    const headerRightRect = e.currentTarget.closest('.header-right')?.getBoundingClientRect();

    if (headerRightRect) {
      setEditMenuPosition({
        x: headerRightRect.right - headerRightRect.width - 20,
        y: headerRightRect.bottom + 5,
      });
      setSelectedNode(node || null);
      setIsParentMenu(true);
      setShowEditMenu(true);
    }
  };

  const handleMenuItemClick = (itemId: string, node?: NodeType | null) => {
    if (onActionClick && node) {
      onActionClick(itemId, node);
    } else {
    }
    setShowEditMenu(false);
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        editMenuRef.current &&
        !editMenuRef.current.contains(event.target as Node) &&
        dropdownIconRef.current &&
        !dropdownIconRef.current.contains(event.target as Node)
      ) {
        setShowEditMenu(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const toggleExpand = (nodeId: string) => {
    setExpandedNodes(prev => ({ ...prev, [nodeId]: !prev[nodeId] }));
  };

  const topLevelGroups = nodes.reduce((acc: Record<string, NodeType[]>, node) => {
    const type = node.hierarchy_type_title;
    if (!acc[type]) acc[type] = [];
    acc[type].push(node);
    return acc;
  }, {});

  const renderNode = (node: NodeType, level: number = 0, parentKey: string = '') => {
    const nodeKey = `${parentKey}-${node.id}`;
    const hasChildren = node.children && node.children.length > 0;
    const isExpanded = expandedNodes[nodeKey] ?? false;

    return (
      <div key={nodeKey} className='relative w-full'>
        <div
          className={`flex items-center justify-between px-4 py-3 rounded-lg cursor-pointer transition-all duration-200 hover:bg-background-primary dark:hover:bg-dark-background-primary ${
            isExpanded ? 'bg-white dark:bg-dark-background-secondary shadow-sm' : ''
          }`}
          onClick={e => {
            e.stopPropagation();
            if (hasChildren) {
              toggleExpand(nodeKey);
            }
          }}
        >
          <div className='flex items-center gap-3'>
            <span
              className='flex items-center p-1 rounded hover:bg-background-secondary dark:hover:bg-dark-background-secondary transition-colors'
              onClick={e => {
                e.stopPropagation();
                const rect = e.currentTarget.getBoundingClientRect();
                setEditMenuPosition({
                  x: rect.right - 150,
                  y: rect.bottom + 5,
                });
                setSelectedNode(node);
                setIsParentMenu(false);
                setShowEditMenu(true);
              }}
              title='Filter Menu'
            >
              <img src='icons/menu-h.svg' alt='dropdown' className='w-4 h-4 dark:invert' />
            </span>
            <span
              className={`font-medium ${
                isExpanded
                  ? 'text-text-primary dark:text-dark-text-primary'
                  : 'text-text-secondary dark:text-dark-text-secondary'
              } ${level === 0 ? 'text-base' : level === 1 ? 'text-sm' : 'text-xs'}`}
            >
              {node.name}
            </span>
            {hasChildren && (
              <span className='inline-flex items-center justify-center w-6 aspect-square text-xs font-medium bg-primary text-white rounded-full'>
                {node.children?.length || 0}
              </span>
            )}
            {!hasChildren && node.count != null && (
              <span className='px-2 py-1 text-xs rounded-full bg-background-secondary dark:bg-dark-background-secondary text-text-secondary dark:text-dark-text-secondary font-medium'>
                {node.count}
              </span>
            )}
          </div>
          <div className='flex items-center'>
            {hasChildren && (
              <svg
                className={`w-5 h-5 text-text-tertiary dark:text-dark-text-tertiary transition-transform duration-200 ${
                  isExpanded ? 'rotate-90' : ''
                }`}
                fill='none'
                stroke='currentColor'
                viewBox='0 0 24 24'
              >
                <path
                  strokeLinecap='round'
                  strokeLinejoin='round'
                  strokeWidth={2}
                  d='M9 5l7 7-7 7'
                />
              </svg>
            )}
          </div>
        </div>
        {hasChildren && isExpanded && (
          <div className='relative'>
            <span className='absolute left-6 top-0 bottom-0 w-0.5 bg-primary-border dark:bg-dark-border z-0'></span>
            <div className='mt-2 space-y-2'>
              {node.children?.map((child, index) => {
                return (
                  <div key={`${nodeKey}-child-${index}`} className='relative'>
                    <span className='absolute left-6 top-1/2 -translate-y-1/2 w-4 h-0.5 bg-primary-border dark:bg-dark-border z-20'></span>
                    <div className='ml-4 mr-4'>{renderNode(child, level + 1, nodeKey)}</div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className='w-full bg-white dark:bg-dark-background-secondary rounded-3xl bg-background-secondary dark:bg-dark-background-secondary h-full flex flex-col'>
      <div className='p-4 bg-background-secondary dark:bg-primary-dark-light flex-1 overflow-hidden'>
        <div className='relative h-full overflow-y-auto scrollbar-hide'>
          <div className='space-y-3 pb-4'>
            {Object.entries(topLevelGroups).map(([type, groupNodes]) => {
              const groupId = `top-${type.replace(/\s+/g, '-').toLowerCase()}`;
              const isExpanded = expandedNodes[groupId] ?? false;
              return (
                <div key={groupId} className='relative w-full'>
                  <div
                    className={`flex items-center justify-between px-4 py-2 rounded-lg cursor-pointer transition-all duration-200 hover:bg-background-primary dark:hover:bg-dark-background-primary ${
                      isExpanded ? 'bg-white dark:bg-dark-background-secondary shadow-sm' : ''
                    }`}
                    onClick={e => {
                      e.stopPropagation();
                      toggleExpand(groupId);
                    }}
                  >
                    <div className='flex items-center gap-3'>
                      <svg
                        className={`w-5 h-5 text-text-tertiary dark:text-dark-text-tertiary transition-transform duration-200 ${
                          isExpanded ? 'rotate-90' : ''
                        }`}
                        fill='none'
                        stroke='currentColor'
                        viewBox='0 0 24 24'
                      >
                        <path
                          strokeLinecap='round'
                          strokeLinejoin='round'
                          strokeWidth={2}
                          d='M9 5l7 7-7 7'
                        />
                      </svg>
                      <span
                        className={`font-semibold text-md ${
                          isExpanded
                            ? 'text-text-primary dark:text-dark-text-primary'
                            : 'text-text-secondary dark:text-white'
                        }`}
                      >
                        {type}
                      </span>
                      <span className='inline-flex items-center justify-center w-7 aspect-square text-sm font-medium bg-primary text-white rounded-full'>
                        {groupNodes.length}
                      </span>
                    </div>
                    <div className='header-right'>
                      <span
                        className='flex items-center justify-center w-8 h-8 bg-background-secondary dark:bg-dark-background-secondary rounded-lg shadow-md cursor-pointer hover:bg-background-primary dark:hover:bg-dark-background-primary transition-colors'
                        ref={dropdownIconRef}
                        onClick={e => handleMenuClick(e, groupNodes[0])}
                        title='Filter Menu'
                      >
                        <img
                          src='icons/menu-dots.svg'
                          alt='dropdown'
                          className='w-4 h-4 filter dark:invert'
                        />
                      </span>
                    </div>
                  </div>
                  {isExpanded && (
                    <div className='mt-3 space-y-2'>
                      {groupNodes.map((node, index) => {
                        return (
                          <div key={`${groupId}-child-${index}`} className='ml-4 mr-4'>
                            {renderNode(node, 1, groupId)}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
      {showEditMenu && showActions && (
        <div
          className='fixed bg-background-secondary dark:bg-dark-background-secondary shadow-lg rounded-2xl min-w-[150px] max-h-[300px] z-50 p-2 flex flex-col animate-fadeIn border border-primary-border dark:border-dark-border'
          style={{
            left: editMenuPosition.x,
            top: editMenuPosition.y,
          }}
          ref={editMenuRef}
        >
          <div className='overflow-y-auto scrollbar-thin scrollbar-thumb-primary-border dark:scrollbar-thumb-dark-border scrollbar-track-background-secondary dark:scrollbar-track-dark-background-secondary'>
            {(actions.length > 0
              ? actions
              : isParentMenu
                ? defaultParentActions
                : defaultChildActions
            ).map((item: MenuItem) => (
              <div
                key={item.id}
                className={`px-5 py-3 text-sm cursor-pointer flex items-center gap-3 hover:bg-primary hover:text-white rounded-lg active:bg-primary active:text-white transition-colors ${
                  item.isDestructive
                    ? 'text-danger hover:bg-danger-light dark:text-dark-danger dark:hover:bg-dark-danger-light'
                    : ''
                }`}
                onClick={() => handleMenuItemClick(item.id, selectedNode)}
              >
                {item.label}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default TopLevelHierarchy;
