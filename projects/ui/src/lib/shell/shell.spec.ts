import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { LayoutService } from '@microtools/core';
import { Shell, ShellOutputStatus } from './shell';

@Component({
  imports: [Shell],
  template: `
    <microtools-shell
      [orientation]="orientation()"
      [optionsSummary]="optionsSummary()"
      [outputStatus]="outputStatus()"
    >
      <div slot="input" data-testid="input-pane">Input Content</div>
      <div slot="options" data-testid="options-pane">Options Content</div>
      <div slot="output" data-testid="output-pane">Output Content</div>
    </microtools-shell>
  `,
})
class TestHostComponent {
  readonly orientation = signal<'vertical' | 'horizontal'>('vertical');
  readonly optionsSummary = signal<string>('');
  readonly outputStatus = signal<ShellOutputStatus>('idle');
}

describe('Shell Component', () => {
  let fixture: ComponentFixture<TestHostComponent>;
  let layoutService: LayoutService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TestHostComponent],
      providers: [LayoutService],
    }).compileComponents();

    layoutService = TestBed.inject(LayoutService);
    fixture = TestBed.createComponent(TestHostComponent);
    fixture.detectChanges();
  });

  it('should render tab bar and only active tab in single pane mode', () => {
    layoutService.setIsMobile(true);
    layoutService.setMobileMode('single');
    layoutService.setActiveTab('input');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('[role="tablist"]')).toBeTruthy();

    const inputSection = compiled.querySelector('.pane-input');
    const outputSection = compiled.querySelector('.pane-output');

    expect(inputSection?.classList.contains('active')).toBe(true);
    expect(outputSection?.classList.contains('active')).toBe(false);
  });

  it('should switch tabs when clicking tab buttons', () => {
    layoutService.setIsMobile(true);
    layoutService.setMobileMode('single');
    layoutService.setActiveTab('input');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const outputTabBtn = compiled.querySelector('[data-tab="output"]') as HTMLButtonElement;
    expect(outputTabBtn).toBeTruthy();

    outputTabBtn.click();
    fixture.detectChanges();

    expect(layoutService.activeTab()).toBe('output');
  });

  it('should render both input and output simultaneously in stacked mode', () => {
    layoutService.setIsMobile(true);
    layoutService.setMobileMode('stacked');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const stackedContainer = compiled.querySelector('.layout-stacked');
    expect(stackedContainer).toBeTruthy();

    const inputPane = compiled.querySelector('[data-testid="input-pane"]');
    const outputPane = compiled.querySelector('[data-testid="output-pane"]');
    expect(inputPane).toBeTruthy();
    expect(outputPane).toBeTruthy();
  });

  it('should render side-by-side layout with draggable splitter on desktop', () => {
    layoutService.setIsMobile(false);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const sideBySideContainer = compiled.querySelector('.layout-side-by-side');
    const splitter = compiled.querySelector('[role="separator"]') as HTMLElement;

    expect(sideBySideContainer).toBeTruthy();
    expect(splitter).toBeTruthy();
  });

  it('should resize input and output pane widths when dragging the splitter with pointer events', () => {
    layoutService.setIsMobile(false);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const splitter = compiled.querySelector('.splitter') as HTMLElement;
    const inputPane = compiled.querySelector('.pane-input') as HTMLElement;
    const content = compiled.querySelector('.shell-content') as HTMLElement;

    // Mock bounding rect of container
    vi.spyOn(content, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      width: 1000,
      height: 600,
      right: 1000,
      bottom: 600,
      x: 0,
      y: 0,
      toJSON: () => {},
    });

    // Mock pointer capture methods
    splitter.setPointerCapture = vi.fn();
    splitter.releasePointerCapture = vi.fn();

    // Initial width is 50%
    expect(inputPane.style.width).toBe('50%');

    // Simulate drag start at clientX = 500
    splitter.dispatchEvent(
      new PointerEvent('pointerdown', {
        clientX: 500,
        clientY: 300,
        pointerId: 1,
        bubbles: true,
      }),
    );
    fixture.detectChanges();

    // Simulate drag move to clientX = 700 (70% width)
    splitter.dispatchEvent(
      new PointerEvent('pointermove', {
        clientX: 700,
        clientY: 300,
        pointerId: 1,
        bubbles: true,
      }),
    );
    fixture.detectChanges();

    expect(inputPane.style.width).toBe('70%');

    // Simulate drag end
    splitter.dispatchEvent(
      new PointerEvent('pointerup', {
        clientX: 700,
        clientY: 300,
        pointerId: 1,
        bubbles: true,
      }),
    );
    fixture.detectChanges();

    expect(inputPane.style.width).toBe('70%');
  });

  it('should render options content in desktop side-by-side mode', () => {
    layoutService.setIsMobile(false);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const optionsContent = compiled.querySelector('[data-testid="options-pane"]');
    expect(optionsContent).toBeTruthy();

    const paneOptions = optionsContent?.closest('.pane-options, .shell-options-bar');
    expect(paneOptions).toBeTruthy();
    expect(paneOptions?.classList.contains('desktop-hidden')).toBe(false);
  });

  it('should render headerless panes with accessible labels and stacked divider in stacked mode', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const shellContainer = compiled.querySelector('.shell-container');
    expect(shellContainer).toBeTruthy();

    expect(compiled.querySelectorAll('.pane-header').length).toBe(0);
    expect(compiled.querySelector('.pane-input')?.getAttribute('aria-label')).toBe('Input Panel');
    expect(compiled.querySelector('.pane-output')?.getAttribute('aria-label')).toBe('Output Panel');
  });

  it('should toggle mobile layout mode between single and stacked via mode switcher button', () => {
    layoutService.setIsMobile(true);
    layoutService.setMobileMode('single');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const modeBtn = compiled.querySelector('.mode-switch-btn') as HTMLButtonElement;
    expect(modeBtn).toBeTruthy();
    expect(modeBtn.textContent).toContain('⬍ Stacked');

    modeBtn.click();
    fixture.detectChanges();

    expect(layoutService.mobileMode()).toBe('stacked');
    expect(compiled.querySelector('.layout-stacked')).toBeTruthy();
    expect(compiled.querySelector('.stacked-divider')).toBeTruthy();
    expect(modeBtn.textContent).toContain('⧉ Single');
  });

  it('should render horizontal split layout with top/bottom pane heights and draggable horizontal splitter', () => {
    layoutService.setIsMobile(false);
    fixture.componentInstance.orientation.set('horizontal');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const content = compiled.querySelector('.shell-content') as HTMLElement;
    expect(content.classList.contains('layout-horizontal')).toBe(true);

    const inputPane = compiled.querySelector('.pane-input') as HTMLElement;
    const outputPane = compiled.querySelector('.pane-output') as HTMLElement;
    const splitter = compiled.querySelector('.splitter.splitter-horizontal') as HTMLElement;

    expect(inputPane.style.height).toBe('50%');
    expect(outputPane.style.height).toBe('50%');
    expect(splitter).toBeTruthy();
    expect(splitter.getAttribute('aria-orientation')).toBe('horizontal');

    // Mock bounding rect of container
    vi.spyOn(content, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      width: 1000,
      height: 600,
      right: 1000,
      bottom: 600,
      x: 0,
      y: 0,
      toJSON: () => {},
    });

    splitter.setPointerCapture = vi.fn();
    splitter.releasePointerCapture = vi.fn();

    // Drag from clientY = 300 to clientY = 180 (30% height)
    splitter.dispatchEvent(
      new PointerEvent('pointerdown', {
        clientX: 500,
        clientY: 300,
        pointerId: 1,
        bubbles: true,
      }),
    );
    fixture.detectChanges();

    splitter.dispatchEvent(
      new PointerEvent('pointermove', {
        clientX: 500,
        clientY: 180,
        pointerId: 1,
        bubbles: true,
      }),
    );
    fixture.detectChanges();

    expect(inputPane.style.height).toBe('30%');
    expect(outputPane.style.height).toBe('70%');
  });

  describe('Mobile Stacked Mode options disclosure', () => {
    it('should collapse options bar by default behind an Options disclosure button with optionsSummary', () => {
      layoutService.setIsMobile(true);
      layoutService.setMobileMode('stacked');
      fixture.componentInstance.optionsSummary.set('Auto-Detect · Same as Input · 2 Spaces');
      fixture.detectChanges();

      const compiled = fixture.nativeElement as HTMLElement;
      const toggleBtn = compiled.querySelector('.stacked-options-toggle') as HTMLButtonElement;
      const optionsBar = compiled.querySelector('.shell-options-bar') as HTMLElement;

      expect(toggleBtn).toBeTruthy();
      expect(toggleBtn.getAttribute('aria-expanded')).toBe('false');
      expect(toggleBtn.textContent).toContain('Options');
      expect(toggleBtn.textContent).toContain('Auto-Detect · Same as Input · 2 Spaces');
      expect(optionsBar.classList.contains('mobile-hidden')).toBe(true);

      toggleBtn.click();
      fixture.detectChanges();

      expect(toggleBtn.getAttribute('aria-expanded')).toBe('true');
      expect(optionsBar.classList.contains('mobile-hidden')).toBe(false);
    });
  });

  describe('Single Pane Mode outputStatus dot', () => {
    it('should display updated status dot on Output tab without auto-switching and clear once viewed', () => {
      layoutService.setIsMobile(true);
      layoutService.setMobileMode('single');
      layoutService.setActiveTab('input');
      fixture.componentInstance.outputStatus.set('updated');
      fixture.detectChanges();

      const compiled = fixture.nativeElement as HTMLElement;
      const outputTab = compiled.querySelector('[data-tab="output"]') as HTMLButtonElement;
      expect(layoutService.activeTab()).toBe('input');
      expect(outputTab.querySelector('.output-status-dot.status-updated')).toBeTruthy();

      // Viewing Output clears the 'updated' dot
      outputTab.click();
      fixture.detectChanges();
      expect(layoutService.activeTab()).toBe('output');
      expect(outputTab.querySelector('.output-status-dot')).toBeNull();

      // Returning to Input keeps it cleared
      const inputTab = compiled.querySelector('[data-tab="input"]') as HTMLButtonElement;
      inputTab.click();
      fixture.detectChanges();
      expect(outputTab.querySelector('.output-status-dot')).toBeNull();
    });

    it('should display error status dot on Output tab when outputStatus is error', () => {
      layoutService.setIsMobile(true);
      layoutService.setMobileMode('single');
      layoutService.setActiveTab('input');
      fixture.componentInstance.outputStatus.set('error');
      fixture.detectChanges();

      const compiled = fixture.nativeElement as HTMLElement;
      const outputTab = compiled.querySelector('[data-tab="output"]') as HTMLButtonElement;
      expect(outputTab.querySelector('.output-status-dot.status-error')).toBeTruthy();
    });
  });

  describe('Single Pane tablist WAI-ARIA keyboard navigation & linkage', () => {
    it('should link tabs and tabpanels via id, aria-controls, role=tabpanel, and aria-labelledby', () => {
      layoutService.setIsMobile(true);
      layoutService.setMobileMode('single');
      layoutService.setActiveTab('input');
      fixture.detectChanges();

      const compiled = fixture.nativeElement as HTMLElement;
      const tabs = Array.from(compiled.querySelectorAll('[role="tab"]')) as HTMLElement[];
      expect(tabs.length).toBe(3);

      for (const tab of tabs) {
        const tabId = tab.getAttribute('id');
        const controlsId = tab.getAttribute('aria-controls');
        expect(tabId).toBeTruthy();
        expect(controlsId).toBeTruthy();

        const panel = compiled.querySelector(`#${controlsId}`) as HTMLElement;
        expect(panel).toBeTruthy();
        expect(panel.getAttribute('role')).toBe('tabpanel');
        expect(panel.getAttribute('aria-labelledby')).toBe(tabId);
      }
    });

    it('should navigate tabs with ArrowRight, ArrowLeft, Home, and End', () => {
      layoutService.setIsMobile(true);
      layoutService.setMobileMode('single');
      layoutService.setActiveTab('input');
      fixture.detectChanges();

      const compiled = fixture.nativeElement as HTMLElement;
      const tablist = compiled.querySelector('[role="tablist"]') as HTMLElement;
      const inputTab = compiled.querySelector('[data-tab="input"]') as HTMLButtonElement;
      const optionsTab = compiled.querySelector('[data-tab="options"]') as HTMLButtonElement;
      const outputTab = compiled.querySelector('[data-tab="output"]') as HTMLButtonElement;

      expect(inputTab.getAttribute('tabindex')).toBe('0');
      expect(optionsTab.getAttribute('tabindex')).toBe('-1');
      expect(outputTab.getAttribute('tabindex')).toBe('-1');

      tablist.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
      fixture.detectChanges();
      expect(layoutService.activeTab()).toBe('options');
      expect(optionsTab.getAttribute('tabindex')).toBe('0');

      tablist.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
      fixture.detectChanges();
      expect(layoutService.activeTab()).toBe('output');
      expect(outputTab.getAttribute('tabindex')).toBe('0');

      // ArrowRight wraps from output -> input
      tablist.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
      fixture.detectChanges();
      expect(layoutService.activeTab()).toBe('input');

      // ArrowLeft wraps from input -> output
      tablist.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
      fixture.detectChanges();
      expect(layoutService.activeTab()).toBe('output');

      tablist.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
      fixture.detectChanges();
      expect(layoutService.activeTab()).toBe('input');
    });
  });
});
