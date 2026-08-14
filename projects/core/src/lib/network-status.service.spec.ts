import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import { NetworkStatusService } from './network-status.service';

describe('NetworkStatusService', () => {
  let service: NetworkStatusService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [NetworkStatusService],
    });
    service = TestBed.inject(NetworkStatusService);
  });

  it('should initialize with online status true by default in browser', () => {
    expect(service.isOnline()).toBe(true);
  });

  it('should update online status reactively', () => {
    service.setIsOnline(false);
    expect(service.isOnline()).toBe(false);
    expect(service.hasOfflineBeenSeen()).toBe(true);

    service.setIsOnline(true);
    expect(service.isOnline()).toBe(true);
  });
});
