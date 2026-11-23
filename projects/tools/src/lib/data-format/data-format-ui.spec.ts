import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import { ToolExecutionService } from '@microtools/core';
import { MicrotoolExecutionResult } from '@microtools/plugin-sdk';
import { TreeView } from '@microtools/ui';
import { dataFormatStudio } from './data-format-studio';
import { DataFormatBadgeComponent, dataFormatStudioUi } from './data-format-ui';

describe('DataFormatBadgeComponent', () => {
  let fixture: ComponentFixture<DataFormatBadgeComponent>;
  let execution: ToolExecutionService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DataFormatBadgeComponent],
    }).compileComponents();

    execution = TestBed.inject(ToolExecutionService);
    fixture = TestBed.createComponent(DataFormatBadgeComponent);
  });

  it('should render detected format badge in uppercase when sourceFormat is auto', async () => {
    execution.loadTool(dataFormatStudio);
    await fixture.whenStable();

    const badge = (fixture.nativeElement as HTMLElement).querySelector('.detected-badge');
    expect(badge).toBeTruthy();
    expect(badge?.getAttribute('aria-label')).toBe('Detected Format');
    expect(badge?.textContent?.trim()).toBe('Detected: JSON');
  });

  it('should update detected format badge when input changes under auto-detection', async () => {
    execution.loadTool(dataFormatStudio);
    execution.setValue('sourceText', 'name: Microtools\nversion: 1\n');
    await fixture.whenStable();

    const badge = (fixture.nativeElement as HTMLElement).querySelector('.detected-badge');
    expect(badge?.textContent?.trim()).toBe('Detected: YAML');
  });

  it('should default detected format to JSON when metadata.detectedFormat is absent', async () => {
    execution.loadTool({
      ...dataFormatStudio,
      execute: () => ({ output: '', isValid: true }),
    });
    await fixture.whenStable();

    const badge = (fixture.nativeElement as HTMLElement).querySelector('.detected-badge');
    expect(badge?.textContent?.trim()).toBe('Detected: JSON');
  });

  it('should hide badge when sourceFormat is not auto and show it again when restored to auto', async () => {
    execution.loadTool(dataFormatStudio);
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).querySelector('.detected-badge')).toBeTruthy();

    execution.setValue('sourceFormat', 'json');
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).querySelector('.detected-badge')).toBeNull();

    execution.setValue('sourceFormat', 'auto');
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).querySelector('.detected-badge')).toBeTruthy();
  });
});

describe('dataFormatStudioUi contribution', () => {
  it('should bind to dataFormatStudio.id and register DataFormatBadgeComponent as optionsExtraComponent', () => {
    expect(dataFormatStudioUi.toolId).toBe(dataFormatStudio.id);
    expect(dataFormatStudioUi.optionsExtraComponent).toBe(DataFormatBadgeComponent);
  });

  it('should resolve TreeView with result.data when operation is tree', () => {
    const parsed = { name: 'Microtools', version: 1 };
    const result: MicrotoolExecutionResult = {
      output: '{"name":"Microtools","version":1}',
      isValid: true,
      data: parsed,
    };

    const resolved = dataFormatStudioUi.resolveOutputComponent?.(
      { operation: 'tree' },
      result
    );

    expect(resolved).toEqual({
      component: TreeView,
      inputs: { data: parsed },
    });
  });

  it('should return null from resolveOutputComponent when operation is not tree', () => {
    const result: MicrotoolExecutionResult = {
      output: '{}',
      isValid: true,
      data: {},
    };

    expect(
      dataFormatStudioUi.resolveOutputComponent?.({ operation: 'format' }, result)
    ).toBeNull();
    expect(
      dataFormatStudioUi.resolveOutputComponent?.({ operation: 'minify' }, result)
    ).toBeNull();
    expect(
      dataFormatStudioUi.resolveOutputComponent?.({ operation: 'convert' }, result)
    ).toBeNull();
    expect(dataFormatStudioUi.resolveOutputComponent?.({}, result)).toBeNull();
  });
});
