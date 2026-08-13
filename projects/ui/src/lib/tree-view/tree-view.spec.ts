import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import { TreeView } from './tree-view';

describe('TreeView Component', () => {
  let fixture: ComponentFixture<TreeView>;
  let component: TreeView;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TreeView],
    }).compileComponents();

    fixture = TestBed.createComponent(TreeView);
    component = fixture.componentInstance;
  });

  it('should render empty state when data is null or undefined', () => {
    fixture.componentRef.setInput('data', null);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.tree-empty')).toBeTruthy();
  });

  it('should render structured object nodes with keys and types', () => {
    const sample = {
      name: 'Microtools',
      active: true,
      count: 42,
      tags: ['offline', 'privacy'],
    };

    fixture.componentRef.setInput('data', sample);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('name');
    expect(compiled.textContent).toContain('Microtools');
    expect(compiled.textContent).toContain('active');
    expect(compiled.textContent).toContain('count');
    expect(compiled.textContent).toContain('tags');
  });

  it('should toggle collapse state when clicking an expandable node header', () => {
    const sample = {
      nested: {
        item: 'value',
      },
    };

    fixture.componentRef.setInput('data', sample);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const toggleBtn = compiled.querySelector('.node-toggle-btn') as HTMLButtonElement;
    expect(toggleBtn).toBeTruthy();

    // Click to collapse
    toggleBtn.click();
    fixture.detectChanges();

    const nodeContainer = compiled.querySelector('.node-children');
    expect(nodeContainer?.classList.contains('collapsed')).toBe(true);
  });
});
