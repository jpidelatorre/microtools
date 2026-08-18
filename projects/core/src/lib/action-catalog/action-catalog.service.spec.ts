import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ActionCatalogService } from './action-catalog.service';
import { CommandDefinition } from './command-definition';

describe('ActionCatalogService', () => {
  let service: ActionCatalogService;

  const mockCommand: CommandDefinition = {
    id: 'test.command.one',
    title: 'Test Command One',
    category: 'View',
    scope: 'global',
    defaultHotkey: 'Mod+B',
    handler: vi.fn(),
  };

  const mockToolCommand: CommandDefinition = {
    id: 'test.command.two',
    title: 'Test Command Two',
    category: 'Tools',
    scope: 'tool',
    toolId: 'diff-studio',
    handler: vi.fn(),
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [ActionCatalogService],
    });
    service = TestBed.inject(ActionCatalogService);
  });

  it('should register, query, and unregister commands', () => {
    expect(service.allCommands().length).toBe(0);

    service.registerCommand(mockCommand);
    expect(service.allCommands().length).toBe(1);
    expect(service.getCommand('test.command.one')).toEqual(mockCommand);

    service.unregisterCommand('test.command.one');
    expect(service.allCommands().length).toBe(0);
    expect(service.getCommand('test.command.one')).toBeUndefined();
  });

  it('should register commands in bulk', () => {
    service.registerCommands([mockCommand, mockToolCommand]);
    expect(service.allCommands().length).toBe(2);
  });

  it('should filter commands by scope', () => {
    service.registerCommands([mockCommand, mockToolCommand]);

    const globalCommands = service.getCommandsByScope('global')();
    const toolCommands = service.getCommandsByScope('tool')();

    expect(globalCommands.length).toBe(1);
    expect(globalCommands[0].id).toBe('test.command.one');

    expect(toolCommands.length).toBe(1);
    expect(toolCommands[0].id).toBe('test.command.two');
  });

  it('should filter commands by category', () => {
    service.registerCommands([mockCommand, mockToolCommand]);

    const viewCommands = service.getCommandsByCategory('View')();
    const toolsCommands = service.getCommandsByCategory('Tools')();

    expect(viewCommands.length).toBe(1);
    expect(viewCommands[0].id).toBe('test.command.one');

    expect(toolsCommands.length).toBe(1);
    expect(toolsCommands[0].id).toBe('test.command.two');
  });

  it('should execute command when enabled', async () => {
    const handler = vi.fn();
    service.registerCommand({
      id: 'exec.enabled',
      title: 'Exec Enabled',
      category: 'Workspace',
      scope: 'global',
      isEnabled: () => true,
      handler,
    });

    const success = await service.executeCommand('exec.enabled', { data: 123 });
    expect(success).toBe(true);
    expect(handler).toHaveBeenCalledWith({ data: 123 });
  });

  it('should not execute command when disabled', async () => {
    const handler = vi.fn();
    service.registerCommand({
      id: 'exec.disabled',
      title: 'Exec Disabled',
      category: 'Workspace',
      scope: 'global',
      isEnabled: () => false,
      handler,
    });

    const success = await service.executeCommand('exec.disabled');
    expect(success).toBe(false);
    expect(handler).not.toHaveBeenCalled();
  });
});
