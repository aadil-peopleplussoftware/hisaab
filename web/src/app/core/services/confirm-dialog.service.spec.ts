import { TestBed } from '@angular/core/testing';
import { ConfirmDialogService } from './confirm-dialog.service';

describe('ConfirmDialogService', () => {
  let service: ConfirmDialogService;

  beforeEach(() => {
    TestBed.resetTestingModule();
    service = TestBed.inject(ConfirmDialogService);
  });

  it('should resolve true when respond(true) is called', async () => {
    const promise = service.confirm({
      title: 'Delete Entry',
      message: 'Move to Recycle Bin?',
      confirmLabel: 'Move',
      variant: 'danger'
    });

    expect(service.state()).not.toBeNull();
    expect(service.state()!.title).toBe('Delete Entry');
    expect(service.state()!.confirmLabel).toBe('Move');

    service.respond(true);
    expect(service.state()).toBeNull();
    expect(await promise).toBe(true);
  });

  it('should resolve false for previous dialog if superseded by a new confirm call', async () => {
    const first = service.confirm('First confirmation');
    const second = service.confirm('Second confirmation');

    expect(await first).toBe(false);
    service.respond(true);
    expect(await second).toBe(true);
  });
});
