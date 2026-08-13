import { Component, computed, input, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';

export interface TreeNode {
  key: string;
  value: unknown;
  type: 'string' | 'number' | 'boolean' | 'null' | 'object' | 'array';
  isExpandable: boolean;
  children?: TreeNode[];
}

@Component({
  selector: 'microtools-tree-view',
  imports: [NgTemplateOutlet],
  templateUrl: './tree-view.html',
  styleUrl: './tree-view.css',
})
export class TreeView {
  readonly data = input<unknown>(null);

  /** Set of collapsed node paths */
  protected readonly collapsedPaths = signal<Set<string>>(new Set());

  readonly treeNodes = computed<TreeNode[]>(() => {
    const raw = this.data();
    if (raw === null || raw === undefined) return [];
    return this.buildTreeNodes(raw, 'root');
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
}
