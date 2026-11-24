import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import { ToolExecutionService } from '@microtools/core';
import { MicrotoolExecutionResult } from '@microtools/plugin-sdk';
import { TreeView } from '@microtools/ui';
import { dataFormatStudio } from './data-format-studio';
import { DataFormatBadge, dataFormatStudioUi } from './data-format-badge';

describe('DataFormatBadge', () => {
  let fixture: ComponentFixture<DataFormatBadge>;
  let execution: ToolExecutionService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DataFormatBadge],
    }).compileComponents();

    execution = TestBed.inject(ToolExecutionService);
    fixture = TestBed.createComponent(DataFormatBadge);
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
  it('should bind to dataFormatStudio.id and register DataFormatBadge inline after sourceFormat', () => {
    expect(dataFormatStudioUi.toolId).toBe(dataFormatStudio.id);
    expect(dataFormatStudioUi.optionsExtraComponent).toBe(DataFormatBadge);
    expect(dataFormatStudioUi.optionsExtraAfterParamId).toBe('sourceFormat');
  });

  it('should resolve TreeView with result.data when targetFormat is tree (or legacy operation is tree)', () => {
    const parsed = { name: 'Microtools', version: 1 };
    const result: MicrotoolExecutionResult = {
      output: '{"name":"Microtools","version":1}',
      isValid: true,
      data: parsed,
    };

    expect(
      dataFormatStudioUi.resolveOutputComponent?.({ targetFormat: 'tree' }, result)
    ).toEqual({
      component: TreeView,
      inputs: { data: parsed },
    });

    expect(
      dataFormatStudioUi.resolveOutputComponent?.({ operation: 'tree' }, result)
    ).toEqual({
      component: TreeView,
      inputs: { data: parsed },
    });
  });

  it('should return null from resolveOutputComponent when targetFormat is not tree', () => {
    const result: MicrotoolExecutionResult = {
      output: '{}',
      isValid: true,
      data: {},
    };

    expect(
      dataFormatStudioUi.resolveOutputComponent?.({ targetFormat: 'same', operation: 'format' }, result)
    ).toBeNull();
    expect(
      dataFormatStudioUi.resolveOutputComponent?.({ targetFormat: 'json', operation: 'minify' }, result)
    ).toBeNull();
    expect(
      dataFormatStudioUi.resolveOutputComponent?.({ targetFormat: 'yaml', operation: 'convert' }, result)
    ).toBeNull();
    expect(dataFormatStudioUi.resolveOutputComponent?.({}, result)).toBeNull();
  });
});
