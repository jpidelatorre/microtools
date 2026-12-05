import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ActionCatalogService } from './action-catalog.service';
import { HotkeyRegistryService } from './hotkey-registry.service';

describe('HotkeyRegistryService', () => {
  let service: HotkeyRegistryService;
  let catalog: ActionCatalogService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [ActionCatalogService, HotkeyRegistryService],
    });
    catalog = TestBed.inject(ActionCatalogService);
    service = TestBed.inject(HotkeyRegistryService);

    localStorage.clear();
    service.resetAllKeybindings();
  });

  it('should normalize Mod key across platforms (Mac Meta vs Windows/Linux Ctrl)', () => {
    // Force non-mac
    vi.spyOn(service, 'isMac').mockReturnValue(false);

    const winCtrlP = new KeyboardEvent('keydown', {
      ctrlKey: true,
      key: 'p',
    });
    expect(service.eventToChord(winCtrlP)).toBe('Mod+P');

    // Force mac
    vi.spyOn(service, 'isMac').mockReturnValue(true);

    const macCmdP = new KeyboardEvent('keydown', {
      metaKey: true,
      key: 'p',
    });
    expect(service.eventToChord(macCmdP)).toBe('Mod+P');
  });

  it('should parse multi-modifier chords accurately', () => {
    vi.spyOn(service, 'isMac').mockReturnValue(false);

    const event = new KeyboardEvent('keydown', {
      ctrlKey: true,
      shiftKey: true,
      key: 'p',
    });
    expect(service.eventToChord(event)).toBe('Mod+Shift+P');
  });

  it('should normalize chord strings into canonical format', () => {
    vi.spyOn(service, 'isMac').mockReturnValue(false);

    expect(service.normalizeChord('ctrl+shift+p')).toBe('Mod+Shift+P');
    expect(service.normalizeChord('mod+b')).toBe('Mod+B');
    expect(service.normalizeChord('mod+,')).toBe('Mod+,');
  });

  it('should execute command and prevent default on matching shell hotkey', () => {
    const handler = vi.fn();
    catalog.registerCommand({
      id: 'workbench.action.toggleSidebar',
      title: 'Toggle Side Bar',
      category: 'View',
      scope: 'global',
      defaultHotkey: 'Mod+B',
      handler,
    });

    vi.spyOn(service, 'isMac').mockReturnValue(false);

    const event = new KeyboardEvent('keydown', {
      ctrlKey: true,
      key: 'b',
      cancelable: true,
    });
    const preventDefaultSpy = vi.spyOn(event, 'preventDefault');

    service.handleKeydown(event);

    expect(preventDefaultSpy).toHaveBeenCalled();
    expect(handler).toHaveBeenCalled();
  });

  it('should allow text editing shortcuts to pass through when input/editor is focused', () => {
    const handler = vi.fn();
    catalog.registerCommand({
      id: 'custom.find',
      title: 'Find',
      category: 'Workspace',
      scope: 'global',
      defaultHotkey: 'Mod+F',
      handler,
    });

    vi.spyOn(service, 'isMac').mockReturnValue(false);

    const input = document.createElement('input');
    document.body.appendChild(input);
    input.focus();

    const event = new KeyboardEvent('keydown', {
      ctrlKey: true,
      key: 'f',
      cancelable: true,
    });
    Object.defineProperty(event, 'target', { value: input });
    const preventDefaultSpy = vi.spyOn(event, 'preventDefault');

    service.handleKeydown(event);

    expect(preventDefaultSpy).not.toHaveBeenCalled();
    expect(handler).not.toHaveBeenCalled();

    document.body.removeChild(input);
  });

  it('should detect conflicts when assigning existing hotkeys', () => {
    catalog.registerCommand({
      id: 'cmd.one',
      title: 'Command One',
      category: 'View',
      scope: 'global',
      defaultHotkey: 'Mod+B',
      handler: vi.fn(),
    });

    const conflict = service.findConflict('Mod+B', 'cmd.two');
    expect(conflict).toBeTruthy();
    expect(conflict?.id).toBe('cmd.one');

    const noConflict = service.findConflict('Mod+B', 'cmd.one');
    expect(noConflict).toBeUndefined();
  });

  it('should set and persist custom keybindings in localStorage', () => {
    catalog.registerCommand({
      id: 'cmd.one',
      title: 'Command One',
      category: 'View',
      scope: 'global',
      defaultHotkey: 'Mod+B',
      handler: vi.fn(),
    });

    service.setCustomKeybinding('cmd.one', 'Mod+K');
    expect(service.getHotkeyForCommand('cmd.one')).toBe('Mod+K');

    // Retrieve by hotkey
    const cmd = service.getCommandForHotkey('Mod+K');
    expect(cmd?.id).toBe('cmd.one');

    // Reset keybinding
    service.resetKeybinding('cmd.one');
    expect(service.getHotkeyForCommand('cmd.one')).toBe('Mod+B');
    expect(catalog.getHotkeyForCommand('cmd.one')).toBe('Mod+B');
  });

  it('should sync normalized hotkeys into ActionCatalogService and remove global listener on destroy', () => {
    const removeSpy = vi.spyOn(window, 'removeEventListener');
    catalog.registerCommand({
      id: 'cmd.sync',
      title: 'Sync Test',
      category: 'View',
      scope: 'global',
      defaultHotkey: 'ctrl+k',
      handler: vi.fn(),
    });

    expect(catalog.getHotkeyForCommand('cmd.sync')).toBe('Mod+K');
    expect(catalog.resolvedCommands().find((c) => c.id === 'cmd.sync')).toMatchObject({
      hotkey: 'Mod+K',
      isCustomized: false,
    });

    service.setCustomKeybinding('cmd.sync', 'ctrl+shift+k');
    expect(catalog.getHotkeyForCommand('cmd.sync')).toBe('Mod+Shift+K');
    expect(catalog.getResolvedCommand('cmd.sync')).toMatchObject({
      hotkey: 'Mod+Shift+K',
      isCustomized: true,
    });

    TestBed.resetTestingModule();
    expect(removeSpy).toHaveBeenCalledWith('keydown', expect.any(Function), true);
  });
});
