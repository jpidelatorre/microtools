import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import { NetworkStatusService } from '@microtools/core';
import { OfflineIndicator } from './offline-indicator';

describe('OfflineIndicator Component', () => {
  let fixture: ComponentFixture<OfflineIndicator>;
  let component: OfflineIndicator;
  let networkService: NetworkStatusService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OfflineIndicator],
      providers: [NetworkStatusService],
    }).compileComponents();

    networkService = TestBed.inject(NetworkStatusService);
    fixture = TestBed.createComponent(OfflineIndicator);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should not show offline alert when online', () => {
    networkService.setIsOnline(true);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.offline-badge')).toBeNull();
  });

  it('should show offline badge when offline', () => {
    networkService.setIsOnline(false);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const badge = compiled.querySelector('.offline-badge');
    expect(badge).toBeTruthy();
    expect(badge?.textContent).toContain('Offline Mode');
  });

  it('should allow dismissing the notification', () => {
    networkService.setIsOnline(false);
    fixture.detectChanges();

    component.dismiss();
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.offline-badge')).toBeNull();
  });
});
