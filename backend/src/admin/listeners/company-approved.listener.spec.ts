import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { Logger } from '@nestjs/common';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { CompanyApprovedListener } from './company-approved.listener.js';
import { CompanyApprovedEvent } from '../events/company-approved.event.js';

describe('CompanyApprovedListener', () => {
  let listener: CompanyApprovedListener;

  const mockConfigService = {
    get: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    const moduleRef = await Test.createTestingModule({
      providers: [
        CompanyApprovedListener,
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
      ],
    }).compile();

    listener = moduleRef.get(CompanyApprovedListener);
  });

  const sampleEvent = new CompanyApprovedEvent(
    'comp-1',
    'Acme Corp',
    'boss@acme.com',
    'user-1',
    'SuperSecretTempPass123',
  );

  it('In dev-mode, logs email and temp password', () => {
    mockConfigService.get.mockReturnValue('development');

    const debugSpy = vi
      .spyOn(Logger.prototype, 'debug')
      .mockImplementation(() => {});

    listener.handleCompanyApprovedEvent(sampleEvent);

    expect(debugSpy).toHaveBeenCalledTimes(1);
    expect(debugSpy).toHaveBeenCalledWith(
      expect.stringContaining('boss@acme.com'),
    );
    expect(debugSpy).toHaveBeenCalledWith(
      expect.stringContaining('SuperSecretTempPass123'),
    );
  });

  it('In production-mode, does not log temporary password', () => {
    mockConfigService.get.mockReturnValue('production');

    const debugSpy = vi
      .spyOn(Logger.prototype, 'debug')
      .mockImplementation(() => {});
    const logSpy = vi
      .spyOn(Logger.prototype, 'log')
      .mockImplementation(() => {});

    listener.handleCompanyApprovedEvent(sampleEvent);

    expect(debugSpy).not.toHaveBeenCalled();

    expect(logSpy).toHaveBeenCalledTimes(1);
    expect(logSpy).not.toHaveBeenCalledWith(
      expect.stringContaining('SuperSecretTempPass123'),
    );
  });
});
