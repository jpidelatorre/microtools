import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import {
  AuxiliaryTab,
  DiagnosticProblem,
  ExecutionMetric,
  OutputLogEntry,
} from '@microtools/core';
import { AuxiliaryPanel } from './auxiliary-panel';

@Component({
  imports: [AuxiliaryPanel],
  template: `
    <microtools-auxiliary-panel
      [activeTab]="activeTab()"
      [problems]="problems()"
      [metrics]="metrics()"
      [logs]="logs()"
      (tabChange)="onTabChange($event)"
      (clearLogs)="onClearLogs()"
      (close)="onClose()"
    />
  `,
})
class TestHostComponent {
  readonly activeTab = signal<AuxiliaryTab>('problems');

  readonly problems = signal<DiagnosticProblem[]>([
    {
      id: 'err-1',
      severity: 'error',
      message: 'Unexpected token } in JSON at position 42',
      line: 3,
      column: 12,
      source: 'JSON Parser',
    },
  ]);

  readonly metrics = signal<ExecutionMetric | null>({
    durationMs: 0.85,
    inputChars: 120,
    inputLines: 8,
    inputBytes: 120,
    outputChars: 95,
    outputLines: 6,
    outputBytes: 95,
    changePercent: -20.8,
    timestamp: Date.now(),
  });

  readonly logs = signal<OutputLogEntry[]>([
    {
      id: 'log-1',
      timestamp: Date.now(),
      operation: 'Format: JSON -> YAML',
      toolId: 'text-data-studio',
      status: 'success',
      details: '120B -> 95B',
    },
  ]);

  currentTab: AuxiliaryTab = 'problems';
  logsCleared = false;
  closed = false;

  onTabChange(tab: AuxiliaryTab): void {
    this.currentTab = tab;
    this.activeTab.set(tab);
  }

  onClearLogs(): void {
    this.logsCleared = true;
    this.logs.set([]);
  }

  onClose(): void {
    this.closed = true;
  }
}

describe('AuxiliaryPanel Component', () => {
  let fixture: ComponentFixture<TestHostComponent>;
  let host: TestHostComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TestHostComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(TestHostComponent);
    host = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should render all 3 sub-tabs and display problem counts in badge', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const tabBtns = compiled.querySelectorAll('.aux-tab-btn');
    expect(tabBtns.length).toBe(3);

    expect(tabBtns[0].textContent).toContain('Problems');
    expect(tabBtns[0].textContent).toContain('1');
    expect(tabBtns[1].textContent).toContain('Metrics');
    expect(tabBtns[2].textContent).toContain('Output Log');
  });

  it('should render diagnostic problems with severity and line location', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const problem = compiled.querySelector('.problem-item');
    expect(problem).toBeTruthy();
    expect(problem?.textContent).toContain('Unexpected token }');
    expect(problem?.textContent).toContain('Ln 3, Col 12');
    expect(problem?.textContent).toContain('JSON Parser');
  });

  it('should switch to Metrics tab and display execution statistics', () => {
    host.activeTab.set('metrics');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const metricCards = compiled.querySelectorAll('.metric-card');
    expect(metricCards.length).toBe(4);
    expect(compiled.textContent).toContain('0.85 ms');
    expect(compiled.textContent).toContain('120 chars • 8 lines');
  });

  it('should switch to Output Log tab and allow clearing logs', () => {
    host.activeTab.set('output');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const logEntry = compiled.querySelector('.log-entry');
    expect(logEntry).toBeTruthy();
    expect(logEntry?.textContent).toContain('[SUCCESS]');
    expect(logEntry?.textContent).toContain('Format: JSON -> YAML');

    const clearBtn = compiled.querySelector('.aux-actions button') as HTMLElement;
    expect(clearBtn.textContent).toContain('Clear');
    clearBtn.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();

    expect(host.logsCleared).toBe(true);
    expect(compiled.textContent).toContain('Output log is empty');
  });

  it('should emit close event when close button is clicked', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const closeBtn = compiled.querySelector('.close-btn') as HTMLElement;
    closeBtn.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();

    expect(host.closed).toBe(true);
  });
});
