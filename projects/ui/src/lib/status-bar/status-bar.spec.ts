import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import { ExecutionMetric, NetworkStatusService, StatusBarLanguageState } from '@microtools/core';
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
      [languageState]="languageState()"
      [editorMode]="editorMode()"
      (problemsClick)="problemsClicked = true"
      (metricsClick)="metricsClicked = true"
      (languageClick)="languageClicked = true"
      (outputLanguageClick)="outputLanguageClicked = true"
      (editorModeToggle)="editorModeToggled = true"
    />
  `,
})
class TestHostComponent {
  readonly problemCount = signal(0);
  readonly metrics = signal<ExecutionMetric | null>(null);
  readonly activeTool = signal<MicrotoolDefinition | null>(MOCK_TOOL);
  readonly languageState = signal<StatusBarLanguageState>({
    mode: 'dual',
    inputParamId: 'sourceFormat',
    outputParamId: 'targetFormat',
    inputSelected: 'auto',
    inputResolved: 'json',
    isInputAutoDetected: true,
    outputSelected: 'yaml',
    outputResolved: 'yaml',
    inputOptions: [],
    outputOptions: [],
  });
  readonly editorMode = signal<'monaco' | 'plain'>('monaco');

  problemsClicked = false;
  metricsClicked = false;
  languageClicked = false;
  outputLanguageClicked = false;
  editorModeToggled = false;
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

  it('should display Problems, Metrics, active tool, dual language buttons, editor mode toggle, and Online/Offline pill', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('footer[role="contentinfo"]')).toBeTruthy();

    const leftButtons = compiled.querySelectorAll('.status-left .status-btn');
    expect(leftButtons.length).toBe(2);
    expect(leftButtons[0].textContent).toContain('0');
    expect(leftButtons[0].textContent).toContain('Problems');
    expect(leftButtons[1].textContent).toContain('Metrics');

    (leftButtons[0] as HTMLButtonElement).click();
    (leftButtons[1] as HTMLButtonElement).click();
    expect(host.problemsClicked).toBe(true);
    expect(host.metricsClicked).toBe(true);

    expect(compiled.querySelector('[data-testid="status-active-tool"]')?.textContent).toContain(
      'Data Format Studio',
    );

    const inputLangBtn = compiled.querySelector(
      '[data-testid="status-input-language-btn"]',
    ) as HTMLButtonElement;
    const outputLangBtn = compiled.querySelector(
      '[data-testid="status-output-language-btn"]',
    ) as HTMLButtonElement;
    const editorModeBtn = compiled.querySelector(
      '[data-testid="status-editor-mode-btn"]',
    ) as HTMLButtonElement;

    expect(inputLangBtn.textContent?.trim()).toBe('⚡ JSON');
    expect(outputLangBtn.textContent?.trim()).toBe('YAML');
    expect(editorModeBtn.textContent?.trim()).toBe('Monaco');

    inputLangBtn.click();
    outputLangBtn.click();
    editorModeBtn.click();
    expect(host.languageClicked).toBe(true);
    expect(host.outputLanguageClicked).toBe(true);
    expect(host.editorModeToggled).toBe(true);

    const pill = compiled.querySelector('[data-testid="status-network-pill"]') as HTMLElement;
    expect(pill).toBeTruthy();
    expect(pill.textContent).toContain('Online');
    expect(pill.classList.contains('offline')).toBe(false);

    networkService.setIsOnline(false);
    fixture.detectChanges();
    expect(pill.textContent).toContain('Offline');
    expect(pill.classList.contains('offline')).toBe(true);
  });

  it('should render single-mode language button with ⚡ prefix only when auto-detected', () => {
    const compiled = fixture.nativeElement as HTMLElement;

    host.languageState.set({
      mode: 'single',
      selected: 'auto',
      resolved: 'typescript',
      isAutoDetected: true,
    });
    fixture.detectChanges();
    expect(compiled.querySelector('[data-testid="status-language-btn"]')?.textContent?.trim()).toBe(
      '⚡ TypeScript',
    );

    host.languageState.set({
      mode: 'single',
      selected: 'rust',
      resolved: 'rust',
      isAutoDetected: false,
    });
    fixture.detectChanges();
    expect(compiled.querySelector('[data-testid="status-language-btn"]')?.textContent?.trim()).toBe(
      'Rust',
    );
  });

  it('should hide language and editor mode controls when mode is none or activeTool is null', () => {
    const compiled = fixture.nativeElement as HTMLElement;

    host.languageState.set({ mode: 'none' });
    fixture.detectChanges();
    expect(compiled.querySelector('[data-testid="status-language-btn"]')).toBeNull();
    expect(compiled.querySelector('[data-testid="status-input-language-btn"]')).toBeNull();
    expect(compiled.querySelector('[data-testid="status-editor-mode-btn"]')).toBeTruthy();

    host.activeTool.set(null);
    fixture.detectChanges();
    expect(compiled.querySelector('[data-testid="status-editor-mode-btn"]')).toBeNull();
    expect(compiled.querySelector('[data-testid="status-active-tool"]')).toBeNull();
  });

  it('should display Plain Text on editor mode toggle when editorMode is plain', () => {
    host.editorMode.set('plain');
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(
      compiled.querySelector('[data-testid="status-editor-mode-btn"]')?.textContent?.trim(),
    ).toBe('Plain Text');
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
    const buttons = compiled.querySelectorAll('.status-left .status-btn');
    expect(buttons[0].textContent).toContain('2');
    expect(buttons[1].textContent).toContain('1.5ms • 42ch');
  });
});
