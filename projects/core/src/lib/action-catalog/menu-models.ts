export interface MenuItem {
  id: string;
  label: string;
  commandId?: string;
  hotkey?: string;
  icon?: string;
  isEnabled?: () => boolean;
  isDivider?: boolean;
  handler?: () => void | Promise<void>;
}

export interface MenuGroup {
  id: string;
  label: string;
  items: MenuItem[];
}
