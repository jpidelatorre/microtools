import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import { CommandPaletteService } from './command-palette.service';

describe('CommandPaletteService', () => {
  let service: CommandPaletteService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [CommandPaletteService],
    });
    service = TestBed.inject(CommandPaletteService);
  });

  it('should initialize closed with empty query', () => {
    expect(service.isOpen()).toBe(false);
    expect(service.initialQuery()).toBe('');
  });

  it('should open and close modal with query', () => {
    service.open('test');
    expect(service.isOpen()).toBe(true);
    expect(service.initialQuery()).toBe('test');

    service.close();
    expect(service.isOpen()).toBe(false);
    expect(service.initialQuery()).toBe('');
  });

  it('should open in commands mode with > prefix', () => {
    service.openCommands();
    expect(service.isOpen()).toBe(true);
    expect(service.initialQuery()).toBe('>');
  });

  it('should open in shortcuts mode with ? prefix', () => {
    service.openShortcuts();
    expect(service.isOpen()).toBe(true);
    expect(service.initialQuery()).toBe('?');
  });

  it('should toggle open/closed state', () => {
    expect(service.isOpen()).toBe(false);
    service.toggle();
    expect(service.isOpen()).toBe(true);
    service.toggle();
    expect(service.isOpen()).toBe(false);
  });
});
