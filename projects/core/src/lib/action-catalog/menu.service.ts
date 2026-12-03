import { Injectable, Signal, computed, inject, signal } from '@angular/core';
import { ActionCatalogService } from './action-catalog.service';
import { HotkeyRegistryService } from './hotkey-registry.service';
import { MenuGroup, MenuItem } from './menu-models';

export interface MenuItemDescriptor {
  id: string;
  commandId?: string;
  label?: string;
  icon?: string;
  isDivider?: boolean;
}

export interface MenuGroupContribution {
  id: string;
  label: string;
  items: MenuItemDescriptor[] | (() => MenuItem[]);
}

@Injectable({
  providedIn: 'root',
})
export class MenuService {
  private readonly actionCatalog = inject(ActionCatalogService);
  private readonly hotkeyRegistry = inject(HotkeyRegistryService);

  private readonly _groups = signal<MenuGroupContribution[]>([]);

  readonly menus: Signal<MenuGroup[]> = computed<MenuGroup[]>(() =>
    this._groups().map((group) => ({
      id: group.id,
      label: group.label,
      items:
        typeof group.items === 'function'
          ? group.items()
          : group.items.map((descriptor) => this.resolveDescriptor(descriptor)),
    })),
  );

  registerGroup(group: MenuGroupContribution): void {
    this._groups.update((current) => {
      const idx = current.findIndex((g) => g.id === group.id);
      if (idx === -1) {
        return [...current, group];
      }
      const next = [...current];
      next[idx] = group;
      return next;
    });
  }

  registerGroups(groups: MenuGroupContribution[]): void {
    for (const group of groups) {
      this.registerGroup(group);
    }
  }

  clear(): void {
    this._groups.set([]);
  }

  private resolveDescriptor(descriptor: MenuItemDescriptor): MenuItem {
    if (descriptor.isDivider) {
      return {
        id: descriptor.id,
        label: descriptor.label ?? '',
        isDivider: true,
      };
    }

    if (descriptor.commandId) {
      const commandId = descriptor.commandId;
      const command = this.actionCatalog.getCommand(commandId);
      const hotkey = this.hotkeyRegistry.getHotkeyForCommand(commandId);

      return {
        id: descriptor.id,
        commandId,
        label: descriptor.label ?? command?.title ?? descriptor.id,
        icon: descriptor.icon,
        hotkey,
        isEnabled: command?.isEnabled,
        handler: command
          ? () => this.actionCatalog.executeCommand(commandId).then(() => undefined)
          : undefined,
      };
    }

    return {
      id: descriptor.id,
      label: descriptor.label ?? descriptor.id,
      icon: descriptor.icon,
    };
  }
}
