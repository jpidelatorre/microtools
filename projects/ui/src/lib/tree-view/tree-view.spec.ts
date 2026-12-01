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

  describe('WAI-ARIA roving-tabindex keyboard navigation', () => {
    const nestedSample = {
      alpha: 'one',
      beta: {
        childA: 1,
        childB: 2,
      },
      gamma: 'three',
    };

    function getTreeItems(root: HTMLElement): HTMLElement[] {
      return Array.from(root.querySelectorAll('li[role="treeitem"]'));
    }

    function dispatchKey(el: HTMLElement, key: string): void {
      el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    }

    it('should set tabindex=0 on the first visible treeitem and tabindex=-1 on all others', () => {
      fixture.componentRef.setInput('data', nestedSample);
      fixture.detectChanges();

      const items = getTreeItems(fixture.nativeElement);
      expect(items.length).toBe(5);
      expect(items[0].getAttribute('tabindex')).toBe('0');
      for (let i = 1; i < items.length; i++) {
        expect(items[i].getAttribute('tabindex')).toBe('-1');
      }
    });

    it('should navigate across visible nodes with ArrowDown, ArrowUp, Home, and End', () => {
      fixture.componentRef.setInput('data', nestedSample);
      fixture.detectChanges();

      const root = fixture.nativeElement as HTMLElement;
      let items = getTreeItems(root);

      // ArrowDown from alpha -> beta
      dispatchKey(items[0], 'ArrowDown');
      fixture.detectChanges();
      items = getTreeItems(root);
      expect(items[1].getAttribute('tabindex')).toBe('0');
      expect(items[0].getAttribute('tabindex')).toBe('-1');

      // ArrowDown from beta -> childA
      dispatchKey(items[1], 'ArrowDown');
      fixture.detectChanges();
      expect(items[2].getAttribute('tabindex')).toBe('0');

      // End -> gamma (last visible)
      dispatchKey(items[2], 'End');
      fixture.detectChanges();
      expect(items[4].getAttribute('tabindex')).toBe('0');

      // ArrowUp from gamma -> childB
      dispatchKey(items[4], 'ArrowUp');
      fixture.detectChanges();
      expect(items[3].getAttribute('tabindex')).toBe('0');

      // Home -> alpha (first visible)
      dispatchKey(items[3], 'Home');
      fixture.detectChanges();
      expect(items[0].getAttribute('tabindex')).toBe('0');
    });

    it('should collapse/expand with ArrowLeft/ArrowRight and move to parent/first child', () => {
      fixture.componentRef.setInput('data', nestedSample);
      fixture.detectChanges();

      const root = fixture.nativeElement as HTMLElement;
      const items = getTreeItems(root);
      const betaItem = items[1]; // beta (expanded by default)
      const childAItem = items[2];

      // Focus childA, then ArrowLeft -> moves focus to parent (beta)
      dispatchKey(items[0], 'ArrowDown');
      fixture.detectChanges();
      dispatchKey(betaItem, 'ArrowDown');
      fixture.detectChanges();
      expect(childAItem.getAttribute('tabindex')).toBe('0');

      dispatchKey(childAItem, 'ArrowLeft');
      fixture.detectChanges();
      expect(betaItem.getAttribute('tabindex')).toBe('0');

      // ArrowLeft on expanded beta -> collapses beta, keeps focus on beta
      dispatchKey(betaItem, 'ArrowLeft');
      fixture.detectChanges();
      expect(betaItem.getAttribute('aria-expanded')).toBe('false');
      expect(betaItem.getAttribute('tabindex')).toBe('0');

      // ArrowDown from collapsed beta -> skips children and goes to gamma
      dispatchKey(betaItem, 'ArrowDown');
      fixture.detectChanges();
      expect(items[4].getAttribute('tabindex')).toBe('0');

      // ArrowUp from gamma -> goes back to collapsed beta
      dispatchKey(items[4], 'ArrowUp');
      fixture.detectChanges();
      expect(betaItem.getAttribute('tabindex')).toBe('0');

      // ArrowRight on collapsed beta -> expands beta, keeps focus on beta
      dispatchKey(betaItem, 'ArrowRight');
      fixture.detectChanges();
      expect(betaItem.getAttribute('aria-expanded')).toBe('true');
      expect(betaItem.getAttribute('tabindex')).toBe('0');

      // ArrowRight on expanded beta -> moves focus to first child (childA)
      dispatchKey(betaItem, 'ArrowRight');
      fixture.detectChanges();
      expect(childAItem.getAttribute('tabindex')).toBe('0');
    });
  });
});
