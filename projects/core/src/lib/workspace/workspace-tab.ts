export interface WorkspaceTab {
  /** Unique tab instance identifier (e.g. 'tab-172398234-1') */
  id: string;

  /** Target microtool identifier (e.g. 'text-data-studio') */
  toolId: string;

  /** Display title for the tab */
  title: string;

  /** Emoji or icon representing the tool */
  icon: string;

  /** Whether the tab is pinned to the left and immune to bulk close */
  isPinned: boolean;

  /** Indicates unsaved or modified changes in this tab instance */
  isDirty?: boolean;

  /** Preserved session state or inputs for this specific tab instance */
  state?: Record<string, unknown>;
}

export type SystemViewType = 'settings' | 'about' | 'docs' | 'shortcuts';

/** Checks if a given toolId belongs to a system view */
export function isSystemTab(toolId: string | undefined): boolean {
  return typeof toolId === 'string' && toolId.startsWith('system:');
}

/** Extracts the SystemViewType from a system toolId, or null if not a system tab */
export function getSystemViewType(toolId: string | undefined): SystemViewType | null {
  if (!isSystemTab(toolId) || !toolId) return null;
  return toolId.slice(7) as SystemViewType;
}
