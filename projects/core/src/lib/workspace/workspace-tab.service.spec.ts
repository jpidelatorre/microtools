import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import { WorkspaceTabService } from './workspace-tab.service';

describe('WorkspaceTabService', () => {
  let service: WorkspaceTabService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [WorkspaceTabService],
    });
    service = TestBed.inject(WorkspaceTabService);
  });

  it('should open new tabs and activate by default', () => {
    expect(service.openTabs().length).toBe(0);
    expect(service.activeTab()).toBeNull();

    const tab1 = service.openTab('diff-studio', { title: 'Diff Studio', icon: '📊' });
    expect(service.openTabs().length).toBe(1);
    expect(service.activeTabId()).toBe(tab1.id);
    expect(service.activeTab()?.toolId).toBe('diff-studio');

    const tab2 = service.openTab('text-data-studio', { title: 'Data Studio', icon: '🔄' });
    expect(service.openTabs().length).toBe(2);
    expect(service.activeTabId()).toBe(tab2.id);
  });

  it('should reuse existing tab instance unless forceNew is true', () => {
    const tab1 = service.openTab('diff-studio', { title: 'Diff Studio' });
    const tab2 = service.openTab('diff-studio', { title: 'Diff Studio' });
    expect(tab1.id).toBe(tab2.id);
    expect(service.openTabs().length).toBe(1);

    const tab3 = service.openTab('diff-studio', { title: 'Diff Studio 2' }, { forceNew: true });
    expect(tab3.id).not.toBe(tab1.id);
    expect(service.openTabs().length).toBe(2);
  });

  it('should close tab and activate adjacent tab when active tab is closed', () => {
    const tab1 = service.openTab('tool-1');
    const tab2 = service.openTab('tool-2');
    const tab3 = service.openTab('tool-3');

    // Tab 3 is active
    expect(service.activeTabId()).toBe(tab3.id);

    // Close Tab 3 -> activates Tab 2
    service.closeTab(tab3.id);
    expect(service.openTabs().length).toBe(2);
    expect(service.activeTabId()).toBe(tab2.id);

    // Close Tab 1 -> Tab 2 stays active
    service.closeTab(tab1.id);
    expect(service.openTabs().length).toBe(1);
    expect(service.activeTabId()).toBe(tab2.id);

    // Close Tab 2 -> active becomes null
    service.closeTab(tab2.id);
    expect(service.openTabs().length).toBe(0);
    expect(service.activeTabId()).toBeNull();
  });

  it('should pin and unpin tabs, positioning pinned tabs to the left', () => {
    const tab1 = service.openTab('tool-1');
    const tab2 = service.openTab('tool-2');
    const tab3 = service.openTab('tool-3');

    service.pinTab(tab2.id);
    expect(service.pinnedTabs().length).toBe(1);
    expect(service.unpinnedTabs().length).toBe(2);
    expect(service.openTabs()[0].id).toBe(tab2.id);

    service.unpinTab(tab2.id);
    expect(service.pinnedTabs().length).toBe(0);
    expect(service.unpinnedTabs().length).toBe(3);
  });

  it('should protect pinned tabs when executing closeOtherTabs and closeTabsToRight', () => {
    const tab1 = service.openTab('tool-1', undefined, { pinned: true });
    const tab2 = service.openTab('tool-2');
    const tab3 = service.openTab('tool-3');
    const tab4 = service.openTab('tool-4');

    // Close others relative to tab3: tab1 (pinned) and tab3 remain
    service.closeOtherTabs(tab3.id);
    expect(service.openTabs().map((t) => t.id)).toEqual([tab1.id, tab3.id]);

    const tab5 = service.openTab('tool-5');
    const tab6 = service.openTab('tool-6');

    // Close to right of tab3: tab1, tab3 remain
    service.closeTabsToRight(tab3.id);
    expect(service.openTabs().map((t) => t.id)).toEqual([tab1.id, tab3.id]);
  });

  it('should close all unpinned tabs on closeAllTabs', () => {
    const tab1 = service.openTab('tool-1', undefined, { pinned: true });
    service.openTab('tool-2');
    service.openTab('tool-3');

    service.closeAllTabs();
    expect(service.openTabs().length).toBe(1);
    expect(service.openTabs()[0].id).toBe(tab1.id);
  });

  it('should duplicate a tab with fresh ID and copy metadata', () => {
    const tab1 = service.openTab('tool-1', { title: 'Tool 1', icon: '⚡' });
    const duplicate = service.duplicateTab(tab1.id);

    expect(duplicate).not.toBeNull();
    expect(duplicate!.id).not.toBe(tab1.id);
    expect(duplicate!.title).toBe('Tool 1 (Copy)');
    expect(service.openTabs().length).toBe(2);
    expect(service.activeTabId()).toBe(duplicate!.id);
  });
});
