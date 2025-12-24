declare module 'SuperAdmin/Header' {
  const Header: React.ComponentType<any>;
  export default Header;
}

declare module 'SuperAdmin/Sidebar' {
  const Sidebar: React.ComponentType<any>;
  export default Sidebar;
}

declare module 'SuperAdmin/Form' {
  const Form: React.ComponentType<any>;
  export default Form;
}

declare module 'SuperAdmin/Form/types' {
  export interface FormInputConfig {
    name: string;
    label: string;
    type: string;
    placeholder?: string;
    required?: boolean;
    options?: Array<{ value: string; label: string }>;
    row?: number;
    col?: number;
    colSpan?: number;
    defaultValue?: string | number | boolean;
    searchable?: boolean;
    validation?: {
      minLength?: number;
      maxLength?: number;
      pattern?: string | RegExp;
      message?: string;
    };
  }

  export interface FormInputValue {
    [key: string]: string | number | boolean | File | null;
  }

  export type FormValues = Record<string, string | number | boolean | File | null>;

  export interface FormConfig {
    inputs: FormInputConfig[];
    submitButtonText?: string;
    onSubmit: (values: FormInputValue) => void;
  }
}

declare module 'SuperAdmin/types/module' {
  export interface Page {
    id: string;
    name: string;
    description: string;
  }

  export interface Module {
    id: string;
    name: string;
    description: string;
    pages: Page[];
  }
}

declare module 'SuperAdmin/*' {
  const Component: React.ComponentType<any>;
  export default Component;
}