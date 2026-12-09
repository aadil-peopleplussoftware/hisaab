import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { TransactionKpiFilterParams, TransactionKpiResponse } from '../models/transaction-kpi.model';

@Injectable({
  providedIn: 'root'
})
export class TransactionKpiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api/v1/transactions/kpi';

  getTransactionKpi(filter: TransactionKpiFilterParams): Observable<TransactionKpiResponse> {
    let params = new HttpParams().set('periodType', filter.periodType);

    if (filter.date) params = params.set('date', filter.date);
    if (filter.month) params = params.set('month', filter.month);
    if (filter.year != null) params = params.set('year', filter.year.toString());
    if (filter.startDate) params = params.set('startDate', filter.startDate);
    if (filter.endDate) params = params.set('endDate', filter.endDate);
    if (filter.days != null) params = params.set('days', filter.days.toString());

    return this.http.get<TransactionKpiResponse>(this.baseUrl, { params });
  }
}
