import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ActionCatalogService } from './action-catalog.service';
import { HotkeyRegistryService } from './hotkey-registry.service';
import { MenuService } from './menu.service';

describe('MenuService', () => {
  let service: MenuService;
  let catalog: ActionCatalogService;
  let hotkeys: HotkeyRegistryService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [ActionCatalogService, HotkeyRegistryService, MenuService],
    });
    catalog = TestBed.inject(ActionCatalogService);
    hotkeys = TestBed.inject(HotkeyRegistryService);
    hotkeys.resetAllKeybindings();
    service = TestBed.inject(MenuService);
  });

  it('should resolve MenuItemDescriptors from ActionCatalogService and HotkeyRegistryService', async () => {
    const handler = vi.fn();
    let enabled = true;

    catalog.registerCommand({
      id: 'workbench.action.test',
      title: 'Default Title',
      category: 'View',
      defaultHotkey: 'Mod+K',
      scope: 'global',
      isEnabled: () => enabled,
      handler,
    });

    service.registerGroup({
      id: 'file',
      label: 'File',
      items: [
        { id: 'file.test', commandId: 'workbench.action.test', label: 'Custom Label', icon: '⚡' },
        { id: 'file.div', isDivider: true },
        { id: 'file.fallback', commandId: 'workbench.action.test' },
      ],
    });

    const groups = service.menus();
    expect(groups.length).toBe(1);
    expect(groups[0].label).toBe('File');
    expect(groups[0].items.length).toBe(3);

    const [first, divider, third] = groups[0].items;
    expect(first.label).toBe('Custom Label');
    expect(first.icon).toBe('⚡');
    expect(first.hotkey).toBe('Mod+K');
    expect(first.isEnabled?.()).toBe(true);

    await first.handler?.();
    expect(handler).toHaveBeenCalledTimes(1);

    enabled = false;
    expect(first.isEnabled?.()).toBe(false);

    expect(divider.isDivider).toBe(true);
    expect(third.label).toBe('Default Title');
  });

  it('should reactively track dynamic menu item generators and custom hotkey overrides', () => {
    const dynamicItems = signal([{ id: 't1', label: 'Tool 1' }]);

    catalog.registerCommand({
      id: 'cmd.dynamic',
      title: 'Cmd',
      category: 'View',
      defaultHotkey: 'Mod+1',
      scope: 'global',
      handler: vi.fn(),
    });

    service.registerGroups([
      { id: 'tools', label: 'Tools', items: () => dynamicItems() },
      { id: 'view', label: 'View', items: [{ id: 'v1', commandId: 'cmd.dynamic' }] },
    ]);

    expect(service.menus()[0].items.map((i) => i.label)).toEqual(['Tool 1']);
    expect(service.menus()[1].items[0].hotkey).toBe('Mod+1');

    dynamicItems.set([
      { id: 't1', label: 'Tool 1' },
      { id: 't2', label: 'Tool 2' },
    ]);
    hotkeys.setCustomKeybinding('cmd.dynamic', 'Mod+2');

    expect(service.menus()[0].items.map((i) => i.label)).toEqual(['Tool 1', 'Tool 2']);
    expect(service.menus()[1].items[0].hotkey).toBe('Mod+2');

    service.clear();
    expect(service.menus()).toEqual([]);
  });
});
