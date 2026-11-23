import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ToolExecutionService } from '@microtools/core';
import { diffStudio } from './diff-studio';
import { DiffStudioToolbarComponent, diffStudioUi } from './diff-studio-ui';

describe('DiffStudioToolbarComponent', () => {
  let fixture: ComponentFixture<DiffStudioToolbarComponent>;
  let execution: ToolExecutionService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DiffStudioToolbarComponent],
    }).compileComponents();

    execution = TestBed.inject(ToolExecutionService);
    fixture = TestBed.createComponent(DiffStudioToolbarComponent);
  });

  it('should render swap button and omit stats bar when no diff data is available', async () => {
    await fixture.whenStable();

    const el = fixture.nativeElement as HTMLElement;
    const swapBtn = el.querySelector('button.swap-btn') as HTMLButtonElement | null;
    expect(swapBtn).toBeTruthy();
    expect(swapBtn?.getAttribute('aria-label')).toBe('Swap original and modified inputs');
    expect(swapBtn?.textContent?.trim()).toBe('⇄ Swap');
    expect(el.querySelector('.diff-stats-bar')).toBeNull();
  });

  it('should display diff statistics badges from active execution result', async () => {
    execution.loadTool(diffStudio, {
      originalText: 'line 1\nline 2',
      modifiedText: 'line 1\nline 2 modified\nline 3',
    });
    await fixture.whenStable();

    const el = fixture.nativeElement as HTMLElement;
    const statsBar = el.querySelector('.diff-stats-bar');
    expect(statsBar).toBeTruthy();
    expect(statsBar?.getAttribute('aria-label')).toBe('Diff Statistics');
    expect(el.querySelector('.stat-badge.added')?.textContent?.trim()).toBe('+2 Added');
    expect(el.querySelector('.stat-badge.removed')?.textContent?.trim()).toBe('-1 Removed');
    expect(el.querySelector('.stat-badge.similarity')?.textContent?.trim()).toBe('40% Match');
  });

  it('should swap primary and secondary inputs and update stats when swap button is clicked', async () => {
    const swapSpy = vi.spyOn(execution, 'swapPrimarySecondaryInputs');
    execution.loadTool(diffStudio, {
      originalText: 'alpha',
      modifiedText: 'alpha\nbeta',
    });
    await fixture.whenStable();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.stat-badge.added')?.textContent?.trim()).toBe('+1 Added');
    expect(el.querySelector('.stat-badge.removed')?.textContent?.trim()).toBe('-0 Removed');

    const swapBtn = el.querySelector('button.swap-btn') as HTMLButtonElement;
    swapBtn.click();
    await fixture.whenStable();

    expect(swapSpy).toHaveBeenCalledTimes(1);
    expect(execution.values()['originalText']).toBe('alpha\nbeta');
    expect(execution.values()['modifiedText']).toBe('alpha');
    expect(el.querySelector('.stat-badge.added')?.textContent?.trim()).toBe('+0 Added');
    expect(el.querySelector('.stat-badge.removed')?.textContent?.trim()).toBe('-1 Removed');
  });
});

describe('diffStudioUi contribution', () => {
  it('should bind to diffStudio.id and register DiffStudioToolbarComponent as optionsExtraComponent', () => {
    expect(diffStudioUi.toolId).toBe(diffStudio.id);
    expect(diffStudioUi.optionsExtraComponent).toBe(DiffStudioToolbarComponent);
  });
});
