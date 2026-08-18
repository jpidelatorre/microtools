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
