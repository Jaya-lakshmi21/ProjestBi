// Module Federation type declarations
declare module 'SuperAdmin/Header' {
  import { ComponentType } from 'react';
  const Header: ComponentType<{ title?: string }>;
  export default Header;
}

declare module 'SuperAdmin/Sidebar' {
  import { ComponentType } from 'react';
  interface SidebarProps {
    currentPath: string;
    onNavigate: (path: string) => void;
    menus: Array<{
      category: string;
      items: Array<{
        title: string;
        icon?: string;
        link?: string;
        hasSubmenu?: boolean;
        submenu?: Array<{
          title: string;
          link: string;
        }>;
      }>;
    }>;
    logo?: {
      src: string;
      alt: string;
      collapsedSrc?: string;
    };
    footer?: {
      copyright?: string;
      showThemeToggle?: boolean;
      showShareButton?: boolean;
    };
  }
  const Sidebar: ComponentType<SidebarProps>;
  export default Sidebar;
}

declare module 'SuperAdmin/Page' {
  import { ComponentType } from 'react';
  const Page: ComponentType<any>;
  export default Page;
}
