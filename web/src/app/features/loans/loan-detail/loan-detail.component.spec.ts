import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { LoanDetailComponent } from './loan-detail.component';
import {
  LoanAccountDetail,
  LoanDirection,
  LoanInterestType,
  LoanPriority,
  LoanStatus,
  LoanTransactionKind
} from '../models/loan.model';

const MOCK_LOAN_DETAIL: LoanAccountDetail = {
  account: {
    id: 'loan-1',
    name: 'BC - Bushra/Aadil',
    counterparty: 'BC - Baji-2',
    direction: LoanDirection.Given,
    directionName: 'Given',
    principal: 200000,
    formattedPrincipal: '₹2,00,000.00',
    interestRate: 12,
    interestType: LoanInterestType.Simple,
    interestTypeName: 'Simple',
    startDate: '2026-08-10T00:00:00Z',
    dueDate: '2028-04-10T00:00:00Z',
    status: LoanStatus.Active,
    statusName: 'Active',
    priority: LoanPriority.Urgent,
    priorityName: 'Urgent',
    note: '5k + 5k = 10k',
    totalDisbursed: 220000,
    totalRepaid: 50000,
    totalInterest: 8000,
    totalPenalty: 2000,
    outstandingBalance: 180000,
    formattedOutstandingBalance: '₹1,80,000.00',
    accruedInterest: 3500,
    formattedAccruedInterest: '₹3,500.00',
    createdAtUtc: '2026-08-10T00:00:00Z',
    transactionCount: 4
  },
  transactions: [
    {
      id: 'tx-4',
      loanAccountId: 'loan-1',
      kind: LoanTransactionKind.Penalty,
      kindName: 'Penalty',
      amount: 2000,
      formattedAmount: '₹2,000.00',
      transactionDate: '2026-12-10T00:00:00Z',
      note: 'Late fee charge',
      attachmentId: null,
      runningBalance: 180000,
      formattedRunningBalance: '₹1,80,000.00'
    },
    {
      id: 'tx-3',
      loanAccountId: 'loan-1',
      kind: LoanTransactionKind.Interest,
      kindName: 'Interest',
      amount: 8000,
      formattedAmount: '₹8,000.00',
      transactionDate: '2026-11-15T00:00:00Z',
      note: 'Quarterly interest',
      attachmentId: null,
      runningBalance: 178000,
      formattedRunningBalance: '₹1,78,000.00'
    },
    {
      id: 'tx-2',
      loanAccountId: 'loan-1',
      kind: LoanTransactionKind.Repayment,
      kindName: 'Repayment',
      amount: 50000,
      formattedAmount: '₹50,000.00',
      transactionDate: '2026-10-15T00:00:00Z',
      note: 'Partial payment',
      attachmentId: null,
      runningBalance: 170000,
      formattedRunningBalance: '₹1,70,000.00'
    },
    {
      id: 'tx-1',
      loanAccountId: 'loan-1',
      kind: LoanTransactionKind.Disburse,
      kindName: 'Disburse',
      amount: 220000,
      formattedAmount: '₹2,20,000.00',
      transactionDate: '2026-08-10T00:00:00Z',
      note: 'Initial + top-up',
      attachmentId: null,
      runningBalance: 220000,
      formattedRunningBalance: '₹2,20,000.00'
    }
  ],
  projectedPayoffAmount: 183500,
  formattedProjectedPayoffAmount: '₹1,83,500.00',
  dailyInterest: 59.18,
  formattedDailyInterest: '₹59.18',
  daysElapsed: 128
};

describe('LoanDetailComponent', () => {
  let component: LoanDetailComponent;
  let fixture: ComponentFixture<LoanDetailComponent>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LoanDetailComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({ id: 'loan-1' }),
              queryParamMap: convertToParamMap({})
            }
          }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(LoanDetailComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();

    const req = httpMock.expectOne('/api/v1/loans/loan-1');
    req.flush(MOCK_LOAN_DETAIL);
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should compute full interest, extra penalty, top-up disbursed, and repayment breakdown', () => {
    const b = component.breakdown()!;
    expect(b.originalPrincipal).toBe(200000);
    expect(b.additionalDisbursed).toBe(20000);
    expect(b.interestCharged).toBe(8000);
    expect(b.penaltyExtra).toBe(2000);
    expect(b.totalBilled).toBe(230000);
    expect(b.totalRepaid).toBe(50000);
    expect(b.repaidPercent).toBeCloseTo(21.7, 1);
  });

  it('should filter ledger transactions by kind and aggregate kind totals', () => {
    expect(component.ledgerKindStats().interestTotal).toBe(8000);
    expect(component.ledgerKindStats().penaltyTotal).toBe(2000);
    expect(component.filteredTransactions().length).toBe(4);

    component.setLedgerFilter(LoanTransactionKind.Penalty);
    expect(component.filteredTransactions().length).toBe(1);
    expect(component.filteredTransactions()[0].id).toBe('tx-4');
  });

  it('should preview live projected balance in Record Transaction modal', () => {
    component.openAddTxnModal();
    component.setTxnKind(LoanTransactionKind.Repayment);
    component.applyQuickTxnAmount(30000);
    expect(component.projectedBalancePreview()).toBe(150000);

    component.setTxnKind(LoanTransactionKind.Interest);
    component.applyQuickTxnAmount(5000);
    expect(component.projectedBalancePreview()).toBe(185000);
  });
});
