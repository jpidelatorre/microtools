import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import { ExecutionMetric, NetworkStatusService } from '@microtools/core';
import { MicrotoolDefinition } from '@microtools/plugin-sdk';
import { StatusBar } from './status-bar';

const MOCK_TOOL: MicrotoolDefinition = {
  id: 'text-data-studio',
  name: 'Data Format Studio',
  category: 'text',
  description: 'Format converter',
  icon: 'file-code',
  tags: ['json'],
  inputs: [],
  outputs: [],
  execute: () => ({ output: '', isValid: true }),
};

@Component({
  imports: [StatusBar],
  template: `
    <microtools-status-bar
      [problemCount]="problemCount()"
      [metrics]="metrics()"
      [activeTool]="activeTool()"
      [statusLabel]="statusLabel()"
      [inputLanguage]="inputLanguage()"
      [outputLanguage]="outputLanguage()"
      (problemsClick)="problemsClicked = true"
      (metricsClick)="metricsClicked = true"
    />
  `,
})
class TestHostComponent {
  readonly problemCount = signal(0);
  readonly metrics = signal<ExecutionMetric | null>(null);
  readonly activeTool = signal<MicrotoolDefinition | null>(MOCK_TOOL);
  readonly statusLabel = signal<string | null>(null);
  readonly inputLanguage = signal('json');
  readonly outputLanguage = signal('yaml');

  problemsClicked = false;
  metricsClicked = false;
}

describe('StatusBar Component', () => {
  let fixture: ComponentFixture<TestHostComponent>;
  let host: TestHostComponent;
  let networkService: NetworkStatusService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TestHostComponent],
      providers: [NetworkStatusService],
    }).compileComponents();

    networkService = TestBed.inject(NetworkStatusService);
    networkService.setIsOnline(true);
    fixture = TestBed.createComponent(TestHostComponent);
    host = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should display Problems button, Metrics button, active tool, and Online/Offline pill', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('footer[role="contentinfo"]')).toBeTruthy();

    const buttons = compiled.querySelectorAll('.status-btn');
    expect(buttons.length).toBe(2);
    expect(buttons[0].textContent).toContain('0 Problems');
    expect(buttons[1].textContent).toContain('Metrics');

    (buttons[0] as HTMLButtonElement).click();
    (buttons[1] as HTMLButtonElement).click();
    expect(host.problemsClicked).toBe(true);
    expect(host.metricsClicked).toBe(true);

    expect(compiled.querySelector('[data-testid="status-active-tool"]')?.textContent).toContain(
      'Data Format Studio'
    );

    const pill = compiled.querySelector('[data-testid="status-network-pill"]') as HTMLElement;
    expect(pill).toBeTruthy();
    expect(pill.textContent).toContain('Online');
    expect(pill.classList.contains('offline')).toBe(false);

    networkService.setIsOnline(false);
    fixture.detectChanges();
    expect(pill.textContent).toContain('Offline');
    expect(pill.classList.contains('offline')).toBe(true);
  });

  it('should display statusLabel when provided and fall back to inputLanguage/outputLanguage when omitted', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const meta = () => compiled.querySelector('[data-testid="status-mode-meta"]')?.textContent?.trim();

    // Fallback when statusLabel is null: inputLanguage -> outputLanguage
    expect(meta()).toBe('JSON → YAML');

    // Same input and output language
    host.outputLanguage.set('json');
    fixture.detectChanges();
    expect(meta()).toBe('JSON');

    // Explicit statusLabel overrides fallback
    host.statusLabel.set('JWT • Visual Cards');
    fixture.detectChanges();
    expect(meta()).toBe('JWT • Visual Cards');
  });

  it('should render metrics summary when metrics are provided', () => {
    host.problemCount.set(2);
    host.metrics.set({
      durationMs: 1.5,
      inputChars: 42,
      inputBytes: 42,
      inputLines: 1,
      outputChars: 80,
      outputBytes: 80,
      outputLines: 2,
      changePercent: 90,
      timestamp: Date.now(),
    });
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const buttons = compiled.querySelectorAll('.status-btn');
    expect(buttons[0].textContent).toContain('2 Problems');
    expect(buttons[1].textContent).toContain('1.5ms • 42ch');
  });
});
