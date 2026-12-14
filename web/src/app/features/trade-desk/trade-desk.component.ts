import { Component, ElementRef, HostListener, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { TradeDeskService } from './services/trade-desk.service';
import {
  CloseTradePayload,
  CreateIpoPayload,
  CreateTradePayload,
  IpoApplication,
  IpoApplicationStatus,
  IpoIssueType,
  LiveIpo,
  StockSearchResult,
  TradeDeskDashboard,
  TradeDeskOverview,
  TradeOrder,
  TradeStatus,
  TradeType,
  UpdateIpoStatusPayload
} from './models/trade-desk.model';
import { InrCurrencyPipe } from '../../shared/pipes/inr-currency.pipe';
import { ThemeService } from '../../core/services/theme.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmDialogService } from '../../core/services/confirm-dialog.service';

@Component({
  selector: 'app-trade-desk',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, InrCurrencyPipe],
  templateUrl: './trade-desk.component.html',
  styleUrl: './trade-desk.component.scss'
})
export class TradeDeskComponent implements OnInit, OnDestroy {
  private readonly tradeDeskService = inject(TradeDeskService);
  private readonly fb = inject(FormBuilder);
  private readonly toast = inject(ToastService);
  private readonly confirmDialog = inject(ConfirmDialogService);
  readonly themeService = inject(ThemeService);

  readonly overview = signal<TradeDeskOverview | null>(null);
  readonly dashboard = signal<TradeDeskDashboard | null>(null);
  readonly loading = signal<boolean>(false);
  readonly submitting = signal<boolean>(false);
  private autoRefreshTimer: any = null;

  readonly activeTab = signal<'dashboard' | 'trades' | 'ipos'>('dashboard');
  readonly tradeSubFilter = signal<'open' | 'closed'>('open');

  // Modals
  readonly showCreateTradeModal = signal<boolean>(false);
  readonly selectedTradeToClose = signal<TradeOrder | null>(null);
  readonly isEditingClosedTrade = signal<boolean>(false);
  readonly showCreateIpoModal = signal<boolean>(false);
  readonly selectedIpoToUpdate = signal<IpoApplication | null>(null);

  // Live Search States
  readonly stockSearchQuery = signal<string>('');
  readonly stockSuggestions = signal<StockSearchResult[]>([]);
  readonly searchingStocks = signal<boolean>(false);
  readonly showStockSuggestions = signal<boolean>(false);
  private stockSearchDebounceTimer: any = null;

  readonly ipoSearchQuery = signal<string>('');
  readonly ipoSuggestions = signal<LiveIpo[]>([]);
  readonly searchingIpos = signal<boolean>(false);
  readonly showIpoSuggestions = signal<boolean>(false);
  private ipoSearchDebounceTimer: any = null;

  @HostListener('document:click')
  onDocumentClick(): void {
    this.showStockSuggestions.set(false);
    this.showIpoSuggestions.set(false);
  }

  // Forms
  readonly tradeForm = this.fb.group({
    ticker: ['', [Validators.required]],
    companyName: [''],
    exchange: ['NSE'],
    tradeType: [1, [Validators.required]],
    buyPrice: [null as number | null, [Validators.required, Validators.min(0.01)]],
    quantity: [null as number | null, [Validators.required, Validators.min(1)]],
    buyDate: [new Date().toISOString().substring(0, 10), [Validators.required]],
    plannedHoldingDays: [10, [Validators.required, Validators.min(1)]],
    targetPrice: [null as number | null],
    stopLossPrice: [null as number | null],
    notes: ['']
  });

  readonly closeTradeForm = this.fb.group({
    sellPrice: [null as number | null, [Validators.required, Validators.min(0.01)]],
    sellDate: [new Date().toISOString().substring(0, 10), [Validators.required]],
    totalCharges: [0 as number, [Validators.min(0)]],
    notes: ['']
  });

  readonly ipoForm = this.fb.group({
    companyName: ['', [Validators.required]],
    symbol: [''],
    issueType: [1, [Validators.required]],
    applicationDate: [new Date().toISOString().substring(0, 10), [Validators.required]],
    lotSize: [1, [Validators.required, Validators.min(1)]],
    lotsApplied: [1, [Validators.required, Validators.min(1)]],
    bidPrice: [null as number | null, [Validators.required, Validators.min(0.01)]],
    applicationNumber: [''],
    upiId: [''],
    notes: ['']
  });

  readonly updateIpoForm = this.fb.group({
    status: [2 as number, [Validators.required]],
    sharesAllotted: [null as number | null],
    listingPrice: [null as number | null],
    sellPrice: [null as number | null],
    sellDate: [new Date().toISOString().substring(0, 10)],
    notes: ['']
  });

  ngOnInit(): void {
    this.loadOverview();
    // Auto-refresh live market quotes every 30 seconds
    this.autoRefreshTimer = setInterval(() => {
      this.loadOverview(true);
    }, 30000);
  }

  ngOnDestroy(): void {
    if (this.autoRefreshTimer) {
      clearInterval(this.autoRefreshTimer);
    }
  }

  loadOverview(silent = false): void {
    if (!silent) this.loading.set(true);
    this.tradeDeskService.getOverview().subscribe({
      next: (data) => {
        this.overview.set(data);
        if (!silent) this.loading.set(false);
      },
      error: (err) => {
        console.error('Failed to load trade desk overview:', err);
        if (!silent) this.loading.set(false);
      }
    });

    this.tradeDeskService.getDashboard().subscribe({
      next: (dash) => {
        this.dashboard.set(dash);
      },
      error: (err) => {
        console.error('Failed to load trade desk dashboard:', err);
      }
    });
  }

  setActiveTab(tab: 'dashboard' | 'trades' | 'ipos'): void {
    this.activeTab.set(tab);
  }

  onStockSearchInput(event: Event): void {
    const query = (event.target as HTMLInputElement).value || '';
    this.stockSearchQuery.set(query);
    clearTimeout(this.stockSearchDebounceTimer);

    if (!query.trim()) {
      this.loadDefaultStockSuggestions();
      return;
    }

    this.searchingStocks.set(true);
    this.stockSearchDebounceTimer = setTimeout(() => {
      this.tradeDeskService.searchStocks(query.trim()).subscribe({
        next: (results) => {
          this.stockSuggestions.set(results || []);
          this.searchingStocks.set(false);
          this.showStockSuggestions.set(true);
        },
        error: () => {
          this.searchingStocks.set(false);
        }
      });
    }, 200);
  }

  onStockSearchFocus(): void {
    const query = this.tradeForm.get('ticker')?.value || '';
    if (!query.trim()) {
      this.loadDefaultStockSuggestions();
    } else {
      this.showStockSuggestions.set(true);
    }
  }

  loadDefaultStockSuggestions(): void {
    this.searchingStocks.set(true);
    this.tradeDeskService.searchStocks('').subscribe({
      next: (results) => {
        this.stockSuggestions.set(results || []);
        this.searchingStocks.set(false);
        this.showStockSuggestions.set(true);
      },
      error: () => {
        this.searchingStocks.set(false);
      }
    });
  }

  selectStock(stock: StockSearchResult): void {
    const cleanTicker = stock.ticker;
    const cmp = Number(stock.currentPrice || 0);

    this.tradeForm.patchValue({
      ticker: cleanTicker,
      companyName: stock.companyName,
      exchange: stock.exchange || 'NSE'
    });

    if (cmp > 0) {
      const buyPrice = cmp;
      const targetPrice = Math.round(buyPrice * 1.08 * 100) / 100;
      const stopLossPrice = Math.round(buyPrice * 0.97 * 100) / 100;
      this.tradeForm.patchValue({
        buyPrice,
        targetPrice,
        stopLossPrice
      });
    } else {
      this.tradeDeskService.getQuote(cleanTicker).subscribe({
        next: (q) => {
          if (q && q.currentPrice > 0) {
            const buyPrice = q.currentPrice;
            const targetPrice = Math.round(buyPrice * 1.08 * 100) / 100;
            const stopLossPrice = Math.round(buyPrice * 0.97 * 100) / 100;
            this.tradeForm.patchValue({
              buyPrice,
              targetPrice,
              stopLossPrice
            });
          }
        }
      });
    }

    this.showStockSuggestions.set(false);
  }

  onIpoSearchInput(event: Event): void {
    const query = (event.target as HTMLInputElement).value || '';
    this.ipoSearchQuery.set(query);
    clearTimeout(this.ipoSearchDebounceTimer);

    this.searchingIpos.set(true);
    this.ipoSearchDebounceTimer = setTimeout(() => {
      this.tradeDeskService.getLiveIpos(query.trim()).subscribe({
        next: (results) => {
          this.ipoSuggestions.set(results || []);
          this.searchingIpos.set(false);
          this.showIpoSuggestions.set(true);
        },
        error: () => {
          this.searchingIpos.set(false);
        }
      });
    }, 150);
  }

  onIpoSearchFocus(): void {
    const query = this.ipoForm.get('companyName')?.value || '';
    this.searchingIpos.set(true);
    this.tradeDeskService.getLiveIpos(query.trim()).subscribe({
      next: (results) => {
        this.ipoSuggestions.set(results || []);
        this.searchingIpos.set(false);
        this.showIpoSuggestions.set(true);
      },
      error: () => {
        this.searchingIpos.set(false);
      }
    });
  }

  selectIpo(ipo: LiveIpo): void {
    const isSme = !!ipo.issueType?.toLowerCase()?.includes('sme');
    const issueTypeVal = isSme ? 2 : 1;
    this.ipoForm.patchValue({
      companyName: ipo.companyName,
      symbol: ipo.symbol,
      issueType: issueTypeVal,
      lotSize: ipo.lotSize > 0 ? ipo.lotSize : (isSme ? 1000 : 50),
      lotsApplied: 1,
      bidPrice: ipo.maxPrice > 0 ? ipo.maxPrice : (ipo.minPrice > 0 ? ipo.minPrice : 100),
      notes: `Issue: ${ipo.issueType} | Price Band: ₹${ipo.minPrice}-₹${ipo.maxPrice} | Dates: ${ipo.openDate} - ${ipo.closeDate}`
    });
    this.showIpoSuggestions.set(false);
  }

  openCreateTradeModal(): void {
    this.showStockSuggestions.set(false);
    this.tradeForm.reset({
      ticker: '',
      companyName: '',
      exchange: 'NSE',
      tradeType: 1,
      buyPrice: null,
      quantity: null,
      buyDate: new Date().toISOString().substring(0, 10),
      plannedHoldingDays: 10,
      targetPrice: null,
      stopLossPrice: null,
      notes: ''
    });
    this.loadDefaultStockSuggestions();
    this.showCreateTradeModal.set(true);
  }

  closeCreateTradeModal(): void {
    this.showCreateTradeModal.set(false);
  }

  submitCreateTrade(): void {
    if (this.tradeForm.invalid) return;

    this.submitting.set(true);
    const formVal = this.tradeForm.value;

    const payload: CreateTradePayload = {
      ticker: formVal.ticker!,
      companyName: formVal.companyName || formVal.ticker!,
      exchange: formVal.exchange || 'NSE',
      tradeType: Number(formVal.tradeType) as TradeType,
      buyPrice: Number(formVal.buyPrice),
      quantity: Number(formVal.quantity),
      buyDate: formVal.buyDate!,
      plannedHoldingDays: Number(formVal.plannedHoldingDays || 10),
      targetPrice: formVal.targetPrice ? Number(formVal.targetPrice) : null,
      stopLossPrice: formVal.stopLossPrice ? Number(formVal.stopLossPrice) : null,
      notes: formVal.notes || null
    };

    this.tradeDeskService.createTrade(payload).subscribe({
      next: () => {
        this.submitting.set(false);
        this.closeCreateTradeModal();
        this.loadOverview();
      },
      error: (err) => {
        console.error('Failed to create trade:', err);
        this.submitting.set(false);
      }
    });
  }

  openCloseTradeModal(trade: TradeOrder): void {
    this.isEditingClosedTrade.set(false);
    this.selectedTradeToClose.set(trade);
    const suggestedPrice = trade.currentMarketPrice > 0 ? trade.currentMarketPrice : trade.buyPrice;

    // Auto-calculate estimated standard Indian delivery charges
    const buyTurnover = trade.investedAmount;
    const sellTurnover = suggestedPrice * trade.quantity;
    const totalTurnover = buyTurnover + sellTurnover;
    const stt = totalTurnover * 0.001; // 0.1% STT
    const dpCharges = 15.34; // CDSL DP Charge
    const exchAndGovt = totalTurnover * 0.00025; // Exch + SEBI + Stamp + GST
    const estimatedCharges = Math.round((stt + dpCharges + exchAndGovt) * 100) / 100;

    this.closeTradeForm.reset({
      sellPrice: suggestedPrice,
      sellDate: new Date().toISOString().substring(0, 10),
      totalCharges: estimatedCharges,
      notes: ''
    });
  }

  openEditClosedTradeModal(trade: TradeOrder): void {
    this.isEditingClosedTrade.set(true);
    this.selectedTradeToClose.set(trade);
    const existingSellPrice = trade.sellPrice ?? trade.buyPrice;
    const existingDate = trade.sellDate ? trade.sellDate.substring(0, 10) : new Date().toISOString().substring(0, 10);
    const existingCharges = trade.totalCharges ?? 0;

    this.closeTradeForm.reset({
      sellPrice: existingSellPrice,
      sellDate: existingDate,
      totalCharges: existingCharges,
      notes: trade.notes ?? ''
    });
  }

  async confirmReopenTrade(trade: TradeOrder): Promise<void> {
    const ok = await this.confirmDialog.confirm({
      title: 'Reopen Trade',
      message: `Are you sure you want to reopen the trade for "${trade.ticker}"? This will move it back into Active Open Trades with live market tracking.`,
      confirmLabel: 'Reopen Trade'
    });
    if (!ok) return;

    this.tradeDeskService.reopenTrade(trade.id).subscribe({
      next: () => {
        this.themeService.playSuccessSound();
        this.toast.success(`Trade for ${trade.ticker} reopened.`);
        this.loadOverview();
      },
      error: (err) => {
        console.error('Failed to reopen trade:', err);
        this.toast.error('Failed to reopen trade. Please try again.');
      }
    });
  }

  autoEstimateCharges(trade: TradeOrder): void {
    const sp = Number(this.closeTradeForm.get('sellPrice')?.value) || trade.buyPrice;
    const qty = trade.quantity;
    const buyTurnover = trade.investedAmount;
    const sellTurnover = sp * qty;
    const totalTurnover = buyTurnover + sellTurnover;

    const stt = totalTurnover * 0.001;
    const dpCharges = 15.34;
    const exchAndGovt = totalTurnover * 0.00025;
    const estimatedTotal = Math.round((stt + dpCharges + exchAndGovt) * 100) / 100;
    this.closeTradeForm.patchValue({ totalCharges: estimatedTotal });
  }

  closeCloseTradeModal(): void {
    this.selectedTradeToClose.set(null);
  }

  submitCloseTrade(): void {
    const trade = this.selectedTradeToClose();
    if (!trade || this.closeTradeForm.invalid) return;

    this.submitting.set(true);
    const formVal = this.closeTradeForm.value;

    const payload: CloseTradePayload = {
      sellPrice: Number(formVal.sellPrice),
      sellDate: formVal.sellDate!,
      totalCharges: Number(formVal.totalCharges || 0),
      notes: formVal.notes || null
    };

    const action$ = this.isEditingClosedTrade()
      ? this.tradeDeskService.updateClosedTrade(trade.id, payload)
      : this.tradeDeskService.closeTrade(trade.id, payload);

    action$.subscribe({
      next: () => {
        this.themeService.playSuccessSound();
        this.submitting.set(false);
        this.closeCloseTradeModal();
        this.loadOverview();
      },
      error: (err) => {
        console.error('Failed to process trade close/update action:', err);
        this.submitting.set(false);
        this.toast.error('Failed to update trade. Please check inputs and try again.');
      }
    });
  }

  async deleteTrade(id: string): Promise<void> {
    const confirmed = await this.confirmDialog.confirm({
      title: 'Delete Trade Record',
      message: 'Are you sure you want to delete this trade record?',
      confirmLabel: 'Delete',
      variant: 'danger'
    });
    if (!confirmed) return;

    this.tradeDeskService.deleteTrade(id).subscribe({
      next: () => {
        this.toast.success('Trade record deleted.');
        this.loadOverview();
      },
      error: (err) => console.error('Failed to delete trade:', err)
    });
  }

  openCreateIpoModal(): void {
    this.showIpoSuggestions.set(false);
    this.ipoForm.reset({
      companyName: '',
      symbol: '',
      issueType: 1,
      applicationDate: new Date().toISOString().substring(0, 10),
      lotSize: 1,
      lotsApplied: 1,
      bidPrice: null,
      applicationNumber: '',
      upiId: '',
      notes: ''
    });
    this.onIpoSearchFocus();
    this.showCreateIpoModal.set(true);
  }

  closeCreateIpoModal(): void {
    this.showCreateIpoModal.set(false);
  }

  submitCreateIpo(): void {
    if (this.ipoForm.invalid) return;

    this.submitting.set(true);
    const formVal = this.ipoForm.value;

    const payload: CreateIpoPayload = {
      companyName: formVal.companyName!,
      symbol: formVal.symbol || formVal.companyName!,
      issueType: Number(formVal.issueType) as IpoIssueType,
      applicationDate: formVal.applicationDate!,
      lotSize: Number(formVal.lotSize),
      lotsApplied: Number(formVal.lotsApplied),
      bidPrice: Number(formVal.bidPrice),
      applicationNumber: formVal.applicationNumber || null,
      upiId: formVal.upiId || null,
      notes: formVal.notes || null
    };

    this.tradeDeskService.createIpo(payload).subscribe({
      next: () => {
        this.submitting.set(false);
        this.closeCreateIpoModal();
        this.loadOverview();
      },
      error: (err) => {
        console.error('Failed to create IPO application:', err);
        this.submitting.set(false);
      }
    });
  }

  openUpdateIpoModal(ipo: IpoApplication): void {
    this.selectedIpoToUpdate.set(ipo);
    this.updateIpoForm.patchValue({
      status: ipo.status,
      sharesAllotted: ipo.sharesAllotted || ipo.totalShares,
      listingPrice: ipo.listingPrice || null,
      sellPrice: ipo.sellPrice || null,
      sellDate: ipo.sellDate ? ipo.sellDate.substring(0, 10) : new Date().toISOString().substring(0, 10),
      notes: ipo.notes || ''
    });
  }

  closeUpdateIpoModal(): void {
    this.selectedIpoToUpdate.set(null);
  }

  submitUpdateIpoStatus(): void {
    const ipo = this.selectedIpoToUpdate();
    if (!ipo || this.updateIpoForm.invalid) return;

    this.submitting.set(true);
    const formVal = this.updateIpoForm.value;

    const payload: UpdateIpoStatusPayload = {
      status: Number(formVal.status) as IpoApplicationStatus,
      sharesAllotted: formVal.sharesAllotted ? Number(formVal.sharesAllotted) : null,
      listingPrice: formVal.listingPrice ? Number(formVal.listingPrice) : null,
      sellPrice: formVal.sellPrice ? Number(formVal.sellPrice) : null,
      sellDate: formVal.sellDate || null,
      notes: formVal.notes || null
    };

    this.tradeDeskService.updateIpoStatus(ipo.id, payload).subscribe({
      next: () => {
        this.submitting.set(false);
        this.closeUpdateIpoModal();
        this.loadOverview();
      },
      error: (err) => {
        console.error('Failed to update IPO status:', err);
        this.submitting.set(false);
      }
    });
  }

  async deleteIpo(id: string): Promise<void> {
    const confirmed = await this.confirmDialog.confirm({
      title: 'Delete IPO Application',
      message: 'Are you sure you want to delete this IPO application record?',
      confirmLabel: 'Delete',
      variant: 'danger'
    });
    if (!confirmed) return;

    this.tradeDeskService.deleteIpo(id).subscribe({
      next: () => {
        this.toast.success('IPO application deleted.');
        this.loadOverview();
      },
      error: (err) => console.error('Failed to delete IPO:', err)
    });
  }
}

