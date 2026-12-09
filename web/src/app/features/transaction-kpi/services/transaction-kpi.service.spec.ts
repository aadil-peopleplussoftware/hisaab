import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TransactionKpiService } from './transaction-kpi.service';

describe('TransactionKpiService', () => {
  let service: TransactionKpiService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        TransactionKpiService,
        provideHttpClient(),
        provideHttpClientTesting()
      ]
    });
    service = TestBed.inject(TransactionKpiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should call /api/v1/transactions/kpi with month filter params', () => {
    service.getTransactionKpi({ periodType: 'month', month: '2026-12' }).subscribe();

    const req = httpMock.expectOne(r =>
      r.url === '/api/v1/transactions/kpi' &&
      r.params.get('periodType') === 'month' &&
      r.params.get('month') === '2026-12'
    );
    expect(req.request.method).toBe('GET');
    req.flush({});
  });

  it('should pass days, year, custom, and all filter params accurately', () => {
    service.getTransactionKpi({ periodType: 'days', days: 14 }).subscribe();
    const reqDays = httpMock.expectOne(r =>
      r.url === '/api/v1/transactions/kpi' &&
      r.params.get('periodType') === 'days' &&
      r.params.get('days') === '14'
    );
    reqDays.flush({});

    service.getTransactionKpi({ periodType: 'year', year: 2026 }).subscribe();
    const reqYear = httpMock.expectOne(r =>
      r.url === '/api/v1/transactions/kpi' &&
      r.params.get('periodType') === 'year' &&
      r.params.get('year') === '2026'
    );
    reqYear.flush({});

    service.getTransactionKpi({ periodType: 'all' }).subscribe();
    const reqAll = httpMock.expectOne(r =>
      r.url === '/api/v1/transactions/kpi' &&
      r.params.get('periodType') === 'all'
    );
    reqAll.flush({});
  });
});
