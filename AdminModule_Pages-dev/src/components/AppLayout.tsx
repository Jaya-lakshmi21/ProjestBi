import React, { lazy } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
const Header = lazy(() => import('SuperAdmin/Header'));
const Sidebar = lazy(() => import('SuperAdmin/Sidebar'));
interface AppLayoutProps {
  children: React.ReactNode;
}
function AppLayout({ children }: AppLayoutProps) {
  const location = useLocation();
  const navigate = useNavigate();
  // Simplified page title mapping
  const pageTitles: Record<string, string> = {
    '/consumer-dashboard': 'Consumer Dashboard',
    '/dtr-dashboard': 'DTR Dashboard',
    '/consumers': 'Consumer Management',
    '/consumers/:consumerId': 'Consumer View',
    '/asset-management': 'Asset Management',
    '/users': 'Users',
    '/users/:userId': 'User Detail',
    '/add-user': 'Add User',
    '/role-management': 'Role Management',
    '/data-logger': 'Data Logger',
    '/meters': 'Meter List',
    '/meter-details/:meterId': 'Meter Details',
    '/tickets': 'Tickets',
    '/tickets/:ticketId': 'Ticket View',
    '/add-ticket': 'Add Ticket',
    '/bills/prepaid': 'Prepaid Bills',
    '/bills/postpaid': 'Postpaid Bills',
    '/': 'Consumer Dashboard',
    '/dashboard': 'Consumer Dashboard',
  };
  // Menu configuration
  const menuItems = [
    { title: 'Consumer Dashboard', icon: '/icons/dashboard.svg', link: '/dashboard' },
    {
      title: 'Dashboard',
      icon: '/icons/dashboard.svg',
      hasSubmenu: true,
      submenu: [
        {
          title: 'Consumer Dashboard',
          link: '/consumer-dashboard',
        },
        {
          title: 'DTR Dashboard',
          link: '/dtr-dashboard',
        },
      ],
    },
    { title: 'Consumer Management', icon: '/icons/customer-service.svg', link: '/consumers' },
    { title: 'Assets', icon: '/icons/workflow-setting-alt.svg', link: '/asset-management' },
    {
      title: 'User Management',
      icon: '/icons/user.svg',
      hasSubmenu: true,
      submenu: [
        {
          title: 'Users',
          link: '/users',
        },
        {
          title: 'User Detail',
          link: '/users/:userId',
        },
        {
          title: 'Add User',
          link: '/add-user',
        },
        {
          title: 'Role Management',
          link: '/role-management',
        },
      ],
    },
    { title: 'Users', icon: '/icons/user.svg', link: '/users' },
    { title: 'Role Management', icon: '/icons/roles.svg', link: '/role-management' },
    {
      title: 'Meter Management',
      icon: '/icons/meter-bolt.svg',
      hasSubmenu: true,
      submenu: [
        {
          title: 'Data Logger',
          link: '/data-logger',
        },
        {
          title: 'Meter List',
          link: '/meters',
        },
        {
          title: 'Meter Details',
          link: '/meter-details/:meterId',
        },
        {
          title: 'Add Meter',
          link: '/add-meter',
        },
      ],
    },
    { title: 'Data Logger', icon: '/icons/meter-bolt.svg', link: '/data-logger' },
    { title: 'Meter List', icon: '/icons/meter-bolt.svg', link: '/meters' },
    { title: 'All Tickets', icon: '/icons/customer-service.svg', link: '/tickets' },
    {
      title: 'Billing',
      icon: '/icons/bills.svg',
      hasSubmenu: true,
      submenu: [
        {
          title: 'Prepaid Bills',
          link: '/bills/prepaid',
        },
        {
          title: 'Postpaid Bills',
          link: '/bills/postpaid',
        },
      ],
    },
    { title: 'Prepaid Bills', icon: '/icons/bills.svg', link: '/bills/prepaid' },
    { title: 'Postpaid Bills', icon: '/icons/bills.svg', link: '/bills/postpaid' },
  ];
  return (
    <div className="flex h-screen bg-white">
      {/* Sidebar */}
      <Sidebar
        currentPath={location.pathname}
        onNavigate={(path: string) => navigate(path)}
        menus={[{ category: 'GENERAL', items: menuItems }]}
        logo={{
          src: '/images/bi-blue-logo.svg',
          alt: 'Cooler',
          collapsedSrc: '/images/changed-logo.svg',
        }}
        footer={{
          copyright: '© 2024 Best',
          showThemeToggle: true,
          showShareButton: false,
        }}
      />
      <div className="flex flex-col flex-1">
        {/* Header */}
        <Header title={pageTitles[location.pathname] || 'Dashboard'} />
        {/* Main Content */}
        <main className="flex-1 p-6 bg-white overflow-auto dark:bg-primary-dark">{children}</main>
      </div>
    </div>
  );
}
export default AppLayout;
