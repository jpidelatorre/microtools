import { Component, computed, ElementRef, inject, input, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';

export interface TreeNode {
  key: string;
  value: unknown;
  type: 'string' | 'number' | 'boolean' | 'null' | 'object' | 'array';
  isExpandable: boolean;
  children?: TreeNode[];
}

interface VisibleTreeNode {
  path: string;
  parentPath: string | null;
  isExpandable: boolean;
  firstChildPath: string | null;
}

@Component({
  selector: 'microtools-tree-view',
  imports: [NgTemplateOutlet],
  templateUrl: './tree-view.html',
  styleUrl: './tree-view.css',
})
export class TreeView {
  private readonly elementRef = inject(ElementRef<HTMLElement>);

  readonly data = input<unknown>(null);

  /** Set of collapsed node paths */
  protected readonly collapsedPaths = signal<Set<string>>(new Set());

  /** Currently focused treeitem path for WAI-ARIA roving tabindex */
  protected readonly focusedPath = signal<string | null>(null);

  readonly treeNodes = computed<TreeNode[]>(() => {
    const raw = this.data();
    if (raw === null || raw === undefined) return [];
    return this.buildTreeNodes(raw, 'root');
  });

  readonly visibleNodes = computed<VisibleTreeNode[]>(() => {
    const collapsed = this.collapsedPaths();
    const result: VisibleTreeNode[] = [];

    const visit = (nodes: TreeNode[], parentPath: string | null) => {
      for (const node of nodes) {
        const path = parentPath === null ? node.key : `${parentPath}.${node.key}`;
        const children = node.children ?? [];
        const firstChildPath =
          node.isExpandable && children.length > 0 ? `${path}.${children[0].key}` : null;

        result.push({
          path,
          parentPath,
          isExpandable: node.isExpandable,
          firstChildPath,
        });

        if (node.isExpandable && !collapsed.has(path) && children.length > 0) {
          visit(children, path);
        }
      }
    };

    visit(this.treeNodes(), null);
    return result;
  });

  readonly activePath = computed<string | null>(() => {
    const visible = this.visibleNodes();
    if (visible.length === 0) return null;
    const current = this.focusedPath();
    if (current && visible.some((n) => n.path === current)) {
      return current;
    }
    return visible[0].path;
  });

  private buildTreeNodes(obj: unknown, path: string): TreeNode[] {
    if (typeof obj !== 'object' || obj === null) {
      return [
        {
          key: path,
          value: obj,
          type: this.getType(obj),
          isExpandable: false,
        },
      ];
    }

    if (Array.isArray(obj)) {
      return obj.map((item, index) => {
        const itemPath = `${path}[${index}]`;
        const isExp = typeof item === 'object' && item !== null;
        return {
          key: `[${index}]`,
          value: item,
          type: 'array',
          isExpandable: isExp,
          children: isExp ? this.buildTreeNodes(item, itemPath) : undefined,
        };
      });
    }

    return Object.entries(obj).map(([key, val]) => {
      const itemPath = `${path}.${key}`;
      const isExp = typeof val === 'object' && val !== null;
      return {
        key,
        value: val,
        type: this.getType(val),
        isExpandable: isExp,
        children: isExp ? this.buildTreeNodes(val, itemPath) : undefined,
      };
    });
  }

  private getType(val: unknown): TreeNode['type'] {
    if (val === null) return 'null';
    if (Array.isArray(val)) return 'array';
    if (typeof val === 'object') return 'object';
    if (typeof val === 'number') return 'number';
    if (typeof val === 'boolean') return 'boolean';
    return 'string';
  }

  isCollapsed(key: string): boolean {
    return this.collapsedPaths().has(key);
  }

  toggleCollapse(key: string): void {
    this.focusedPath.set(key);
    this.collapsedPaths.update((set) => {
      const next = new Set(set);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  }

  onNodeFocus(path: string): void {
    this.focusedPath.set(path);
  }

  onNodeKeydown(event: KeyboardEvent, path: string): void {
    const visible = this.visibleNodes();
    const index = visible.findIndex((n) => n.path === path);
    if (index === -1) return;

    const current = visible[index];
    let targetPath: string | null = null;

    switch (event.key) {
      case 'ArrowDown':
        if (index + 1 < visible.length) {
          targetPath = visible[index + 1].path;
        }
        break;
      case 'ArrowUp':
        if (index - 1 >= 0) {
          targetPath = visible[index - 1].path;
        }
        break;
      case 'ArrowRight':
        if (current.isExpandable) {
          if (this.isCollapsed(path)) {
            this.toggleCollapse(path);
            targetPath = path;
          } else if (current.firstChildPath) {
            targetPath = current.firstChildPath;
          }
        }
        break;
      case 'ArrowLeft':
        if (current.isExpandable && !this.isCollapsed(path)) {
          this.toggleCollapse(path);
          targetPath = path;
        } else if (current.parentPath !== null) {
          targetPath = current.parentPath;
        }
        break;
      case 'Home':
        if (visible.length > 0) {
          targetPath = visible[0].path;
        }
        break;
      case 'End':
        if (visible.length > 0) {
          targetPath = visible[visible.length - 1].path;
        }
        break;
      case 'Enter':
      case ' ':
        if (current.isExpandable) {
          this.toggleCollapse(path);
          targetPath = path;
        }
        break;
      default:
        return;
    }

    event.preventDefault();
    event.stopPropagation();

    if (targetPath !== null) {
      this.focusedPath.set(targetPath);
      this.focusTreeItem(targetPath);
    }
  }

  private focusTreeItem(path: string): void {
    const root = this.elementRef.nativeElement as HTMLElement;
    const items = root.querySelectorAll('li[role="treeitem"]');
    for (const item of Array.from(items)) {
      if (item.getAttribute('data-tree-path') === path && item instanceof HTMLElement) {
        item.focus();
        break;
      }
    }
  }
}
