import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import { LayoutService } from './layout';

describe('LayoutService', () => {
  let service: LayoutService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [LayoutService],
    });
    service = TestBed.inject(LayoutService);
  });

  it('should initialize with default mobile mode single and active tab input', () => {
    expect(service.mobileMode()).toBe('single');
    expect(service.activeTab()).toBe('input');
  });

  it('should toggle mobile mode between single and stacked', () => {
    expect(service.mobileMode()).toBe('single');
    service.toggleMobileMode();
    expect(service.mobileMode()).toBe('stacked');
    service.toggleMobileMode();
    expect(service.mobileMode()).toBe('single');
  });

  it('should set active tab', () => {
    service.setActiveTab('output');
    expect(service.activeTab()).toBe('output');
    service.setActiveTab('options');
    expect(service.activeTab()).toBe('options');
  });

  it('should compute effectiveLayout based on isMobile and mobileMode', () => {
    service.setIsMobile(true);
    service.setMobileMode('single');
    expect(service.effectiveLayout()).toBe('single');

    service.setMobileMode('stacked');
    expect(service.effectiveLayout()).toBe('stacked');

    service.setIsMobile(false);
    expect(service.effectiveLayout()).toBe('side-by-side');
  });
});
