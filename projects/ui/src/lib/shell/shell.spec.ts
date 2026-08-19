import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { LayoutService } from '@microtools/core';
import { Shell } from './shell';

@Component({
  imports: [Shell],
  template: `
    <microtools-shell [orientation]="orientation()">
      <div slot="input" data-testid="input-pane">Input Content</div>
      <div slot="options" data-testid="options-pane">Options Content</div>
      <div slot="output" data-testid="output-pane">Output Content</div>
    </microtools-shell>
  `,
})
class TestHostComponent {
  readonly orientation = signal<'vertical' | 'horizontal'>('vertical');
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
      })
    );
    fixture.detectChanges();

    // Simulate drag move to clientX = 700 (70% width)
    splitter.dispatchEvent(
      new PointerEvent('pointermove', {
        clientX: 700,
        clientY: 300,
        pointerId: 1,
        bubbles: true,
      })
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
      })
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

  it('should render shell container with full-bleed zero border radius structure', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const shellContainer = compiled.querySelector('.shell-container');
    expect(shellContainer).toBeTruthy();

    const paneHeaders = compiled.querySelectorAll('.pane-header');
    expect(paneHeaders.length).toBe(2);
    expect(paneHeaders[0].textContent?.trim()).toBe('Input');
    expect(paneHeaders[1].textContent?.trim()).toBe('Output');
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
      })
    );
    fixture.detectChanges();

    splitter.dispatchEvent(
      new PointerEvent('pointermove', {
        clientX: 500,
        clientY: 180,
        pointerId: 1,
        bubbles: true,
      })
    );
    fixture.detectChanges();

    expect(inputPane.style.height).toBe('30%');
    expect(outputPane.style.height).toBe('70%');
  });
});
