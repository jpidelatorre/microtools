import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import { LayoutService } from './layout';

describe('LayoutService', () => {
  let service: LayoutService;

  beforeEach(() => {
    localStorage.clear();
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

  it('should initialize with sidebar visible and empty collapsedSections', () => {
    expect(service.sidebarVisible()).toBe(true);
    expect(service.sidebarWidth()).toBe(260);
    expect(service.collapsedSections()).toEqual([]);
  });

  it('should set and toggle sidebar visibility', () => {
    expect(service.sidebarVisible()).toBe(true);
    service.toggleSidebar();
    expect(service.sidebarVisible()).toBe(false);
    service.toggleSidebar();
    expect(service.sidebarVisible()).toBe(true);

    service.setSidebarVisible(false);
    expect(service.sidebarVisible()).toBe(false);
    service.toggleSidebar(false);
    expect(service.sidebarVisible()).toBe(false);
    service.toggleSidebar(true);
    expect(service.sidebarVisible()).toBe(true);
  });

  it('should toggle and set collapsedSections and persist to localStorage', () => {
    service.toggleSection('section:favorites');
    expect(service.collapsedSections()).toEqual(['section:favorites']);

    service.toggleSection('category:FORMATTERS');
    expect(service.collapsedSections()).toEqual(['section:favorites', 'category:FORMATTERS']);

    service.toggleSection('section:favorites');
    expect(service.collapsedSections()).toEqual(['category:FORMATTERS']);

    service.setCollapsedSections(['section:recent', '', 'section:recent', 'category:ENCODING']);
    expect(service.collapsedSections()).toEqual(['section:recent', 'category:ENCODING']);

    const saved = JSON.parse(localStorage.getItem('microtools:layout') ?? '{}');
    expect(saved.sidebarVisible).toBe(true);
    expect(saved.activeSidebarView).toBeUndefined();
    expect(saved.collapsedSections).toEqual(['section:recent', 'category:ENCODING']);
  });

  it('should reset layout including sidebarVisible and collapsedSections', () => {
    service.setSidebarVisible(false);
    service.setSidebarWidth(340);
    service.setAuxiliaryVisible(true);
    service.setAuxiliaryHeight(240);
    service.toggleSection('section:favorites');

    service.resetLayout();

    expect(service.sidebarVisible()).toBe(true);
    expect(service.sidebarWidth()).toBe(260);
    expect(service.auxiliaryVisible()).toBe(false);
    expect(service.auxiliaryHeight()).toBe(160);
    expect(service.collapsedSections()).toEqual([]);
  });

  it('should migrate legacy activeSidebarView and sanitize corrupt collapsedSections on load', () => {
    localStorage.setItem(
      'microtools:layout',
      JSON.stringify({
        activeSidebarView: null,
        collapsedSections: ['section:favorites', 42, '', null, 'section:favorites'],
      }),
    );
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [LayoutService] });
    const migratedClosed = TestBed.inject(LayoutService);
    expect(migratedClosed.sidebarVisible()).toBe(false);
    expect(migratedClosed.collapsedSections()).toEqual(['section:favorites']);

    localStorage.setItem(
      'microtools:layout',
      JSON.stringify({
        activeSidebarView: 'tools',
        collapsedSections: 'not-an-array',
      }),
    );
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [LayoutService] });
    const migratedOpen = TestBed.inject(LayoutService);
    expect(migratedOpen.sidebarVisible()).toBe(true);
    expect(migratedOpen.collapsedSections()).toEqual([]);

    localStorage.setItem(
      'microtools:layout',
      JSON.stringify({
        sidebarVisible: false,
        activeSidebarView: 'tools',
      }),
    );
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [LayoutService] });
    const explicitWins = TestBed.inject(LayoutService);
    expect(explicitWins.sidebarVisible()).toBe(false);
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

  it('should snap Side Bar to collapsed when dragged below 140px', () => {
    expect(service.sidebarVisible()).toBe(true);
    service.applySidebarDrag(120);
    expect(service.sidebarVisible()).toBe(false);

    // Dragging back above snap threshold restores sidebar
    service.applySidebarDrag(220);
    expect(service.sidebarVisible()).toBe(true);
    expect(service.sidebarWidth()).toBe(220);
  });

  it('should snap Auxiliary Panel to collapsed when dragged below 80px', () => {
    service.setAuxiliaryVisible(true);
    expect(service.auxiliaryVisible()).toBe(true);

    service.applyAuxiliaryDrag(60);
    expect(service.auxiliaryVisible()).toBe(false);

    // Dragging back above 80px expands and clamps to min 100px
    service.applyAuxiliaryDrag(90);
    expect(service.auxiliaryVisible()).toBe(true);
    expect(service.auxiliaryHeight()).toBe(100); // clamped to min 100
  });

  it('should toggle and set auxiliary panel visibility and height', () => {
    expect(service.auxiliaryVisible()).toBe(false);
    service.toggleAuxiliary();
    expect(service.auxiliaryVisible()).toBe(true);

    service.setAuxiliaryHeight(250);
    expect(service.auxiliaryHeight()).toBe(250);

    // Clamp min height 100
    service.setAuxiliaryHeight(50);
    expect(service.auxiliaryHeight()).toBe(100);
  });

  it('should accurately classify 3-tier responsive form factors and layout modes', () => {
    // Desktop >= 1024px
    service.setViewportWidth(1280);
    expect(service.deviceTier()).toBe('desktop');
    expect(service.isDesktop()).toBe(true);
    expect(service.isTablet()).toBe(false);
    expect(service.isMobile()).toBe(false);
    expect(service.effectiveLayout()).toBe('side-by-side');

    // Tablet 768px - 1023px
    service.setViewportWidth(850);
    expect(service.deviceTier()).toBe('tablet');
    expect(service.isDesktop()).toBe(false);
    expect(service.isTablet()).toBe(true);
    expect(service.isMobile()).toBe(false);
    expect(service.effectiveLayout()).toBe('side-by-side');

    // Mobile < 768px
    service.setViewportWidth(480);
    expect(service.deviceTier()).toBe('mobile');
    expect(service.isDesktop()).toBe(false);
    expect(service.isTablet()).toBe(false);
    expect(service.isMobile()).toBe(true);
    expect(service.effectiveLayout()).toBe('single');
  });
});
