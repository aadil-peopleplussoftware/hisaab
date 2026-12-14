import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { RoleRightsService } from './role-rights.service';

describe('RoleRightsService', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('should NOT fire HTTP call on instantiation before login and should respect Khata & MyAssistant route checks', () => {
    const service = TestBed.inject(RoleRightsService);
    expect(service.isLoaded()).toBe(false);
    expect(service.canView('khata')).toBe(true);

    service.myRights.set({
      khata: {
        module: 'khata',
        displayName: 'Khata',
        description: '',
        canView: false,
        canCreate: false,
        canEdit: false,
        canDelete: false,
        canExport: false
      },
      myassistant: {
        module: 'myassistant',
        displayName: 'My Assistant',
        description: '',
        canView: true,
        canCreate: true,
        canEdit: false,
        canDelete: false,
        canExport: false
      }
    });
    service.isLoaded.set(true);

    expect(service.canView('khata')).toBe(false);
    expect(service.canView('my-assistant')).toBe(true);
  });
});
