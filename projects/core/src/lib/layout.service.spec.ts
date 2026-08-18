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

  it('should initialize with tools sidebar active and visible', () => {
    expect(service.activeSidebarView()).toBe('tools');
    expect(service.sidebarVisible()).toBe(true);
    expect(service.sidebarWidth()).toBe(260);
  });

  it('should toggle sidebar view: collapse when clicked active, expand when clicked different', () => {
    // Clicking active 'tools' collapses
    service.toggleSidebarView('tools');
    expect(service.activeSidebarView()).toBeNull();
    expect(service.sidebarVisible()).toBe(false);

    // Clicking 'favorites' expands with favorites
    service.toggleSidebarView('favorites');
    expect(service.activeSidebarView()).toBe('favorites');
    expect(service.sidebarVisible()).toBe(true);

    // Clicking 'settings' switches view
    service.toggleSidebarView('settings');
    expect(service.activeSidebarView()).toBe('settings');
    expect(service.sidebarVisible()).toBe(true);
  });

  it('should set and clamp sidebar width', () => {
    service.setSidebarWidth(350);
    expect(service.sidebarWidth()).toBe(350);

    // Clamp minimum to 180
    service.setSidebarWidth(100);
    expect(service.sidebarWidth()).toBe(180);

    // Clamp maximum to 800
    service.setSidebarWidth(1200);
    expect(service.sidebarWidth()).toBe(800);
  });
});
