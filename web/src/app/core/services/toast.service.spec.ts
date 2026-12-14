import { TestBed } from '@angular/core/testing';
import { ToastService } from './toast.service';

describe('ToastService', () => {
  let service: ToastService;

  beforeEach(() => {
    TestBed.resetTestingModule();
    service = TestBed.inject(ToastService);
  });

  it('should enqueue typed toasts and dismiss cleanly', () => {
    service.success('Saved!');
    service.error('Failed!');
    service.warning('Disabled!');
    service.info('FYI');

    expect(service.toasts().length).toBe(4);
    expect(service.toasts().map(t => t.variant)).toEqual(['success', 'error', 'warning', 'info']);

    const firstId = service.toasts()[0].id;
    service.dismiss(firstId);
    expect(service.toasts().length).toBe(3);
    expect(service.toasts().some(t => t.id === firstId)).toBe(false);
  });
});
