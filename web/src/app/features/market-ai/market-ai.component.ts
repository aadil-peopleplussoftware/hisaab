import { Component, OnInit, OnDestroy, inject, signal, computed } from '@angular/core';
import { CommonModule, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MarketAiService } from './services/market-ai.service';
import {
  MarketAiPortfolioOverview,
  StockHoldingWithAnalysis,
  MarketScreenerStock,
  CreateStockHoldingRequest,
  UpdateStockHoldingRequest,
  AskMarketAiResponse,
  MarketQuote,
  StockSearchResult,
  PreMarketStockItem,
  PreMarketDailyReport,
  PortfolioTargetHitAlert,
  MarketAgentUserSetting,
  MarketAgentAlertLog,
  MarketAgentStatus
} from './models/market-ai.model';
import { ThemeService } from '../../core/services/theme.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmDialogService } from '../../core/services/confirm-dialog.service';

@Component({
  selector: 'app-market-ai',
  standalone: true,
  imports: [CommonModule, FormsModule, DecimalPipe],
  templateUrl: './market-ai.component.html',
  styleUrl: './market-ai.component.scss'
})
export class MarketAiComponent implements OnInit, OnDestroy {
  // Zerodha Kite View Switcher & Accordion Signals
  readonly portfolioViewMode = signal<'table' | 'cards'>('table');
  readonly expandedHoldingId = signal<string | null>(null);

  setPortfolioViewMode(mode: 'table' | 'cards'): void {
    this.portfolioViewMode.set(mode);
  }

  toggleHoldingExpansion(id: string): void {
    this.expandedHoldingId.update(curr => curr === id ? null : id);
  }

  private readonly marketService = inject(MarketAiService);
  private readonly toast = inject(ToastService);
  private readonly confirmDialog = inject(ConfirmDialogService);
  readonly themeService = inject(ThemeService);

  readonly Math = Math;

  // State Signals
  readonly overview = signal<MarketAiPortfolioOverview | null>(null);
  readonly activeTab = signal<'portfolio' | 'screener' | 'copilot' | 'agents'>('portfolio');
  readonly isRefreshing = signal<boolean>(false);
  readonly isAutoRefreshOn = signal<boolean>(true);
  readonly isSaving = signal<boolean>(false);
  readonly isAiThinking = signal<boolean>(false);

  // Tab 4: Agent & Alert Signals
  readonly agentStatus = signal<MarketAgentStatus | null>(null);
  readonly preMarketReport = signal<PreMarketDailyReport | null>(null);
  readonly agentAlertLogs = signal<MarketAgentAlertLog[]>([]);
  readonly agentSettings = signal<MarketAgentUserSetting>({
    whatsAppPhoneNumber: '+91 98765 43210',
    emailAddress: 'investor@example.com',
    enablePreMarketScan: true,
    enableTargetHitAlerts: true,
    enableStopLossAlerts: true,
    enableEmailDispatch: true,
    enableWhatsAppDispatch: true,
    preMarketScanTime: '08:45 AM'
  });
  readonly isRunningPreMarket = signal<boolean>(false);
  readonly isCheckingSentinel = signal<boolean>(false);
  readonly isSendingTestAlert = signal<boolean>(false);
  readonly isSavingSettings = signal<boolean>(false);
  readonly sentinelResultSummary = signal<string | null>(null);
  readonly testNotificationResult = signal<MarketAgentAlertLog | null>(null);

  // Mission Control Live Telemetry & Simulation Signals
  readonly activeAgentFilter = signal<'ALL' | 'AGENT_1' | 'AGENT_2' | 'AGENT_3'>('ALL');
  readonly isSimulatingPipeline = signal<boolean>(false);
  readonly simulationStep = signal<number>(0);
  readonly liveAgentTerminalLogs = signal<Array<{
    id: string;
    timestamp: string;
    agent: 'AGENT_1' | 'AGENT_2' | 'AGENT_3' | 'SYSTEM';
    agentName: string;
    level: 'INFO' | 'SUCCESS' | 'WARN' | 'ALERT';
    message: string;
  }>>([
    {
      id: 'init-1',
      timestamp: '08:45:00 AM IST',
      agent: 'AGENT_1',
      agentName: 'Pre-Market Intelligence',
      level: 'INFO',
      message: '🌅 Initialized Indian market pre-open engine. Scanning Gift Nifty (+0.42%) and NSE 500 breakout setups.'
    },
    {
      id: 'init-2',
      timestamp: '08:45:02 AM IST',
      agent: 'AGENT_1',
      agentName: 'Pre-Market Intelligence',
      level: 'SUCCESS',
      message: '🚀 Breakout detected in Dixon Technologies (DIXON.NS): Target Profit setup +₹1,000/share (7.8%) with R:R 1:3.4.'
    },
    {
      id: 'init-3',
      timestamp: '08:45:04 AM IST',
      agent: 'AGENT_1',
      agentName: 'Pre-Market Intelligence',
      level: 'WARN',
      message: '⚠️ High breakdown risk detected in Vodafone Idea (IDEA): Continuous selling pressure, marked as AVOID.'
    },
    {
      id: 'init-4',
      timestamp: '08:45:05 AM IST',
      agent: 'AGENT_1',
      agentName: 'Pre-Market Intelligence',
      level: 'SUCCESS',
      message: '📋 Pre-market daily brief ready: 4 Profit gainers & 3 Loss risks handed over to Alert Dispatcher.'
    },
    {
      id: 'init-5',
      timestamp: '09:15:00 AM IST',
      agent: 'AGENT_2',
      agentName: 'Portfolio Sentinel',
      level: 'INFO',
      message: '🛡️ NSE/BSE Trading session active. Sentinel monitoring loop initiated at 60s tick interval.'
    },
    {
      id: 'init-6',
      timestamp: '09:15:30 AM IST',
      agent: 'AGENT_2',
      agentName: 'Portfolio Sentinel',
      level: 'ALERT',
      message: '🎯 TARGET PROFIT HIT! Dixon Technologies crossed CMP ₹12,845 (+₹1,000 profit/share achieved!). Sentinel trigger dispatches alert.'
    },
    {
      id: 'init-7',
      timestamp: '09:15:31 AM IST',
      agent: 'AGENT_3',
      agentName: 'Alert Dispatcher',
      level: 'INFO',
      message: '📨 Formatting WhatsApp message with emojis and direct 1-click WhatsApp web link.'
    },
    {
      id: 'init-8',
      timestamp: '09:15:32 AM IST',
      agent: 'AGENT_3',
      agentName: 'Alert Dispatcher',
      level: 'SUCCESS',
      message: '✅ Dispatched to WhatsApp (+91 98765 43210) & Email. 4-hour cooldown deduplication engaged.'
    }
  ]);

  readonly filteredAgentLogs = computed(() => {
    const f = this.activeAgentFilter();
    const logs = this.liveAgentTerminalLogs();
    if (f === 'ALL') return logs;
    return logs.filter(l => l.agent === f);
  });

  // Modal State
  readonly showStockModal = signal<boolean>(false);
  readonly editingHoldingId = signal<string | null>(null);

  // Groww-Style AI Modal & Active Stock State
  readonly showGrowwAiModal = signal<boolean>(false);
  readonly activeAiTicker = signal<string>('DIXON.NS');
  readonly activeAiCompanyName = signal<string>('Dixon Technologies (India) Ltd');
  readonly activeAiPrice = signal<number>(12841.00);
  readonly activeAiChangePercent = signal<number>(0.52);

  // Form State
  stockForm = {
    ticker: 'RELIANCE.NS',
    companyName: 'Reliance Industries Ltd',
    exchange: 'NSE',
    buyPrice: 2800,
    quantity: 10,
    targetProfitPerShare: 1000,
    targetPrice: 3800,
    stopLossPrice: 2650,
    notes: ''
  };

  // Copilot State
  userQuery = '';
  readonly aiResponse = signal<AskMarketAiResponse | null>(null);

  // Search & Live Market Auto-Discovery State
  stockSearchQuery = '';
  readonly isSearchingLiveStocks = signal<boolean>(false);
  readonly liveSearchResults = signal<StockSearchResult[]>([]);
  readonly isFetchingLivePrice = signal<boolean>(false);
  readonly fetchedLiveQuote = signal<MarketQuote | null>(null);
  private searchDebounceTimer: any = null;

  readonly indianStockDirectory = [
    { ticker: 'DIXON.NS', name: 'Dixon Technologies (India) Ltd', sector: 'Consumer Electronics & Durables', samplePrice: 12820.00 },
    { ticker: 'IREDA.NS', name: 'IREDA Ltd', sector: 'Green Energy & NBFC', samplePrice: 215.50 },
    { ticker: 'RVNL.NS', name: 'Rail Vikas Nigam Ltd (RVNL)', sector: 'Railways & Infrastructure', samplePrice: 465.00 },
    { ticker: 'MAZDOCK.NS', name: 'Mazagon Dock Shipbuilders', sector: 'Defence & Shipyard', samplePrice: 4350.00 },
    { ticker: 'CDSL.NS', name: 'Central Depository Services (CDSL)', sector: 'Financial Infrastructure', samplePrice: 1520.00 },
    { ticker: 'BSE.NS', name: 'BSE Ltd', sector: 'Exchange & Capital Markets', samplePrice: 3950.00 },
    { ticker: 'KAYNES.NS', name: 'Kaynes Technology India', sector: 'EMS & Electronics', samplePrice: 5400.00 },
    { ticker: 'RELIANCE.NS', name: 'Reliance Industries Ltd', sector: 'Energy & Retail', samplePrice: 2985.50 },
    { ticker: 'TATAMOTORS.NS', name: 'Tata Motors Ltd', sector: 'Automobile & EV', samplePrice: 948.30 },
    { ticker: 'TATASTEEL.NS', name: 'Tata Steel Ltd', sector: 'Metals & Mining', samplePrice: 164.50 },
    { ticker: 'TATAPOWER.NS', name: 'Tata Power Co Ltd', sector: 'Power & Energy', samplePrice: 438.20 },
    { ticker: 'TATACONSUM.NS', name: 'Tata Consumer Products', sector: 'FMCG', samplePrice: 1120.00 },
    { ticker: 'TCS.NS', name: 'Tata Consultancy Services', sector: 'Information Technology', samplePrice: 4125.75 },
    { ticker: 'HDFCBANK.NS', name: 'HDFC Bank Ltd', sector: 'Private Banking', samplePrice: 1682.20 },
    { ticker: 'ICICIBANK.NS', name: 'ICICI Bank Ltd', sector: 'Private Banking', samplePrice: 1242.15 },
    { ticker: 'SBIN.NS', name: 'State Bank of India (SBI)', sector: 'Public Banking', samplePrice: 796.80 },
    { ticker: 'INFY.NS', name: 'Infosys Ltd', sector: 'Information Technology', samplePrice: 1892.40 },
    { ticker: 'WIPRO.NS', name: 'Wipro Ltd', sector: 'Information Technology', samplePrice: 538.50 },
    { ticker: 'HCLTECH.NS', name: 'HCL Technologies Ltd', sector: 'Information Technology', samplePrice: 1820.00 },
    { ticker: 'ITC.NS', name: 'ITC Ltd', sector: 'FMCG & Cigarettes', samplePrice: 488.65 },
    { ticker: 'HINDUNILVR.NS', name: 'Hindustan Unilever (HUL)', sector: 'FMCG', samplePrice: 2690.00 },
    { ticker: 'BHARTIARTL.NS', name: 'Bharti Airtel Ltd', sector: 'Telecommunications', samplePrice: 1665.40 },
    { ticker: 'LT.NS', name: 'Larsen & Toubro (L&T)', sector: 'Infrastructure', samplePrice: 3540.00 },
    { ticker: 'BAJFINANCE.NS', name: 'Bajaj Finance Ltd', sector: 'NBFC & Lending', samplePrice: 7150.00 },
    { ticker: 'BAJAJFINSV.NS', name: 'Bajaj Finserv Ltd', sector: 'Financial Services', samplePrice: 1860.00 },
    { ticker: 'MARUTI.NS', name: 'Maruti Suzuki India', sector: 'Automobile', samplePrice: 12350.00 },
    { ticker: 'SUNPHARMA.NS', name: 'Sun Pharmaceutical', sector: 'Pharma & Healthcare', samplePrice: 1885.00 },
    { ticker: 'CIPLA.NS', name: 'Cipla Ltd', sector: 'Pharma & Healthcare', samplePrice: 1620.00 },
    { ticker: 'DRREDDY.NS', name: 'Dr. Reddy\'s Laboratories', sector: 'Pharma & Healthcare', samplePrice: 6580.00 },
    { ticker: 'TITAN.NS', name: 'Titan Company Ltd', sector: 'Jewellery & Watches', samplePrice: 3420.00 },
    { ticker: 'ASIANPAINT.NS', name: 'Asian Paints Ltd', sector: 'Paints & Coatings', samplePrice: 2980.00 },
    { ticker: 'ULTRACEMCO.NS', name: 'UltraTech Cement', sector: 'Cement & Building', samplePrice: 11450.00 },
    { ticker: 'ADANIENT.NS', name: 'Adani Enterprises Ltd', sector: 'Conglomerate', samplePrice: 3120.00 },
    { ticker: 'ADANIPORTS.NS', name: 'Adani Ports & SEZ', sector: 'Ports & Logistics', samplePrice: 1420.00 },
    { ticker: 'ADANIPOWER.NS', name: 'Adani Power Ltd', sector: 'Power Generation', samplePrice: 645.00 },
    { ticker: 'NTPC.NS', name: 'NTPC Ltd', sector: 'Power & Utilities', samplePrice: 418.00 },
    { ticker: 'POWERGRID.NS', name: 'Power Grid Corporation', sector: 'Power Transmission', samplePrice: 335.00 },
    { ticker: 'COALINDIA.NS', name: 'Coal India Ltd', sector: 'Mining & Energy', samplePrice: 488.00 },
    { ticker: 'ONGC.NS', name: 'Oil & Natural Gas Corp', sector: 'Oil & Gas', samplePrice: 288.00 },
    { ticker: 'VEDL.NS', name: 'Vedanta Ltd', sector: 'Metals & Mining', samplePrice: 485.00 },
    { ticker: 'ZOMATO.NS', name: 'Zomato Ltd (Blinkit)', sector: 'Internet & Food Delivery', samplePrice: 276.40 },
    { ticker: 'JIOFIN.NS', name: 'Jio Financial Services', sector: 'Fintech & NBFC', samplePrice: 345.80 },
    { ticker: 'SUZLON.NS', name: 'Suzlon Energy Ltd', sector: 'Green Energy & Wind', samplePrice: 81.90 },
    { ticker: 'IRFC.NS', name: 'Indian Railway Finance (IRFC)', sector: 'Railways & NBFC', samplePrice: 158.40 },
    { ticker: 'IRCTC.NS', name: 'IRCTC Ltd', sector: 'Railways & Tourism', samplePrice: 885.00 },
    { ticker: 'HAL.NS', name: 'Hindustan Aeronautics (HAL)', sector: 'Defence & Aerospace', samplePrice: 4480.00 },
    { ticker: 'BEL.NS', name: 'Bharat Electronics (BEL)', sector: 'Defence Electronics', samplePrice: 294.50 },
    { ticker: 'TRENT.NS', name: 'Trent Ltd (Westside & Zudio)', sector: 'Retail & Fashion', samplePrice: 7850.00 },
    { ticker: 'VBL.NS', name: 'Varun Beverages (Pepsi Bottler)', sector: 'FMCG & Beverages', samplePrice: 590.00 },
    { ticker: 'DLF.NS', name: 'DLF Ltd', sector: 'Real Estate', samplePrice: 860.00 },
    { ticker: 'INDIGO.NS', name: 'InterGlobe Aviation (IndiGo)', sector: 'Aviation', samplePrice: 4780.00 },
    { ticker: 'POLYCAB.NS', name: 'Polycab India Ltd', sector: 'Cables & Electricals', samplePrice: 6850.00 }
  ];

  onStockSearchInput(): void {
    const q = this.stockSearchQuery.trim();
    if (this.searchDebounceTimer) {
      clearTimeout(this.searchDebounceTimer);
    }

    if (!q) {
      this.liveSearchResults.set([]);
      this.isSearchingLiveStocks.set(false);
      return;
    }

    this.isSearchingLiveStocks.set(true);
    this.searchDebounceTimer = setTimeout(() => {
      this.marketService.searchStocks(q).subscribe({
        next: results => {
          this.liveSearchResults.set(results || []);
          this.isSearchingLiveStocks.set(false);
        },
        error: () => {
          this.isSearchingLiveStocks.set(false);
        }
      });
    }, 280);
  }

  clearStockSearch(): void {
    this.stockSearchQuery = '';
    this.liveSearchResults.set([]);
    this.isSearchingLiveStocks.set(false);
  }

  readonly displayedSearchStocks = computed(() => {
    const live = this.liveSearchResults();
    if (live.length > 0) return live;

    const q = this.stockSearchQuery.trim().toLowerCase();
    if (!q) {
      return this.indianStockDirectory.slice(0, 10).map(s => ({
        ticker: s.ticker,
        companyName: s.name,
        exchange: 'NSE',
        sector: s.sector,
        currentPrice: s.samplePrice,
        dayChangePercent: 0
      }));
    }

    return this.indianStockDirectory
      .filter(s =>
        s.name.toLowerCase().includes(q) ||
        s.ticker.toLowerCase().includes(q) ||
        s.sector.toLowerCase().includes(q)
      )
      .map(s => ({
        ticker: s.ticker,
        companyName: s.name,
        exchange: 'NSE',
        sector: s.sector,
        currentPrice: s.samplePrice,
        dayChangePercent: 0
      }));
  });

  selectSearchResultStock(stock: StockSearchResult): void {
    this.stockForm.ticker = stock.ticker;
    this.stockForm.companyName = stock.companyName;
    this.stockForm.exchange = stock.exchange?.toUpperCase().includes('BSE') ? 'BSE' : 'NSE';
    if (stock.currentPrice > 0) {
      this.stockForm.buyPrice = stock.currentPrice;
      this.onTargetProfitChange();
    }
    this.themeService.playClickSound();

    this.fetchLiveQuoteForTicker(stock.ticker);
  }

  fetchLiveQuoteForCurrentTicker(): void {
    const t = this.stockForm.ticker.trim();
    if (!t) return;
    this.fetchLiveQuoteForTicker(t);
  }

  fetchLiveQuoteForTicker(ticker: string): void {
    this.isFetchingLivePrice.set(true);
    this.marketService.getQuote(ticker).subscribe({
      next: q => {
        this.stockForm.ticker = q.ticker;
        this.stockForm.companyName = q.companyName;
        this.stockForm.exchange = q.exchange || 'NSE';
        this.stockForm.buyPrice = q.currentPrice;
        this.onTargetProfitChange();
        this.fetchedLiveQuote.set(q);
        this.isFetchingLivePrice.set(false);
      },
      error: () => {
        this.isFetchingLivePrice.set(false);
      }
    });
  }

  // Computeds
  readonly isMarketActive = computed(() => {
    const list = this.overview()?.holdingsWithAnalysis || [];
    return list.length > 0 ? list[0].quote.isMarketOpen : true;
  });

  readonly targetHitHoldings = computed(() => {
    return (this.overview()?.holdingsWithAnalysis || []).filter(h => h.analysis.isTargetHit);
  });

  private refreshIntervalId: any = null;

  ngOnInit(): void {
    this.refreshData();
    this.loadAgentData();
    // Auto-refresh interval (every 15 seconds)
    this.refreshIntervalId = setInterval(() => {
      if (this.isAutoRefreshOn() && !this.showStockModal()) {
        this.silentRefreshData();
      }
    }, 15000);
  }

  ngOnDestroy(): void {
    if (this.refreshIntervalId) {
      clearInterval(this.refreshIntervalId);
    }
  }

  setActiveTab(tab: 'portfolio' | 'screener' | 'copilot' | 'agents'): void {
    this.activeTab.set(tab);
    this.themeService.playClickSound();
    if (tab === 'agents') {
      this.loadAgentData();
    }
  }

  toggleAutoRefresh(): void {
    this.isAutoRefreshOn.update(v => !v);
    this.themeService.playClickSound();
  }

  refreshData(): void {
    this.isRefreshing.set(true);
    this.themeService.playClickSound();

    this.marketService.getOverview().subscribe({
      next: data => {
        this.overview.set(data);
        this.isRefreshing.set(false);
      },
      error: err => {
        console.error('Failed to load Market AI overview:', err);
        this.isRefreshing.set(false);
      }
    });
  }

  private silentRefreshData(): void {
    this.marketService.getOverview().subscribe({
      next: data => this.overview.set(data),
      error: () => {}
    });
  }

  openAddStockModal(): void {
    this.editingHoldingId.set(null);
    this.stockSearchQuery = '';
    this.liveSearchResults.set([]);
    this.fetchedLiveQuote.set(null);
    this.isSearchingLiveStocks.set(false);
    this.isFetchingLivePrice.set(false);
    this.stockForm = {
      ticker: 'DIXON.NS',
      companyName: 'Dixon Technologies (India) Ltd',
      exchange: 'NSE',
      buyPrice: 12820,
      quantity: 1,
      targetProfitPerShare: 1000,
      targetPrice: 13820,
      stopLossPrice: 12200,
      notes: ''
    };
    this.showStockModal.set(true);
    this.themeService.playClickSound();

    this.fetchLiveQuoteForTicker('DIXON.NS');
  }

  openEditStockModal(item: StockHoldingWithAnalysis): void {
    this.editingHoldingId.set(item.holding.id);
    this.fetchedLiveQuote.set(item.quote);
    this.stockForm = {
      ticker: item.holding.ticker,
      companyName: item.holding.companyName,
      exchange: item.holding.exchange,
      buyPrice: item.holding.buyPrice,
      quantity: item.holding.quantity,
      targetProfitPerShare: item.holding.targetProfitPerShare || 1000,
      targetPrice: item.holding.targetPrice || (item.holding.buyPrice + 1000),
      stopLossPrice: item.holding.stopLossPrice || (item.holding.buyPrice * 0.95),
      notes: item.holding.notes || ''
    };
    this.showStockModal.set(true);
    this.themeService.playClickSound();
  }

  closeStockModal(): void {
    this.showStockModal.set(false);
    this.editingHoldingId.set(null);
    this.fetchedLiveQuote.set(null);
    this.liveSearchResults.set([]);
  }

  selectPresetTicker(ticker: string): void {
    this.stockForm.ticker = ticker;
    // Auto-fetch price for this ticker
    this.marketService.getQuote(ticker).subscribe({
      next: q => {
        this.stockForm.buyPrice = q.currentPrice;
        this.stockForm.companyName = q.companyName;
        this.onTargetProfitChange();
      }
    });
    this.themeService.playClickSound();
  }

  onTargetProfitChange(): void {
    if (this.stockForm.buyPrice > 0 && this.stockForm.targetProfitPerShare != null) {
      this.stockForm.targetPrice = Number(this.stockForm.buyPrice) + Number(this.stockForm.targetProfitPerShare);
    }
  }

  recalcLivePreview(): void {
    if (this.stockForm.targetProfitPerShare) {
      this.onTargetProfitChange();
    }
  }

  saveStockHolding(): void {
    if (!this.stockForm.ticker || this.stockForm.buyPrice <= 0 || this.stockForm.quantity <= 0) return;

    this.isSaving.set(true);
    const editingId = this.editingHoldingId();

    if (editingId) {
      const payload: UpdateStockHoldingRequest = {
        buyPrice: Number(this.stockForm.buyPrice),
        quantity: Number(this.stockForm.quantity),
        targetProfitPerShare: this.stockForm.targetProfitPerShare ? Number(this.stockForm.targetProfitPerShare) : null,
        targetPrice: this.stockForm.targetPrice ? Number(this.stockForm.targetPrice) : null,
        stopLossPrice: this.stockForm.stopLossPrice ? Number(this.stockForm.stopLossPrice) : null,
        notes: this.stockForm.notes
      };

      this.marketService.updateHolding(editingId, payload).subscribe({
        next: () => {
          this.isSaving.set(false);
          this.closeStockModal();
          this.themeService.playSuccessSound();
          this.refreshData();
        },
        error: err => {
          this.isSaving.set(false);
          this.toast.error('Failed to update stock holding: ' + (err.error?.message || err.message));
        }
      });
    } else {
      const payload: CreateStockHoldingRequest = {
        ticker: this.stockForm.ticker,
        companyName: this.stockForm.companyName,
        exchange: this.stockForm.exchange,
        buyPrice: Number(this.stockForm.buyPrice),
        quantity: Number(this.stockForm.quantity),
        targetProfitPerShare: this.stockForm.targetProfitPerShare ? Number(this.stockForm.targetProfitPerShare) : null,
        targetPrice: this.stockForm.targetPrice ? Number(this.stockForm.targetPrice) : null,
        stopLossPrice: this.stockForm.stopLossPrice ? Number(this.stockForm.stopLossPrice) : null,
        notes: this.stockForm.notes
      };

      this.marketService.createHolding(payload).subscribe({
        next: () => {
          this.isSaving.set(false);
          this.closeStockModal();
          this.themeService.playSuccessSound();
          this.refreshData();
        },
        error: err => {
          this.isSaving.set(false);
          this.toast.error('Failed to add stock holding: ' + (err.error?.message || err.message));
        }
      });
    }
  }

  async deleteStock(id: string): Promise<void> {
    const confirmed = await this.confirmDialog.confirm({
      title: 'Remove Stock Holding',
      message: 'Are you sure you want to remove this stock from your portfolio?',
      confirmLabel: 'Remove',
      variant: 'danger'
    });
    if (!confirmed) return;
    this.marketService.deleteHolding(id).subscribe({
      next: () => {
        this.themeService.playDeleteSound();
        this.toast.success('Stock removed from portfolio.');
        this.refreshData();
      },
      error: err => {
        this.toast.error('Failed to delete holding: ' + (err.error?.message || err.message));
      }
    });
  }

  addScreenerStockToPortfolio(pick: MarketScreenerStock): void {
    this.editingHoldingId.set(null);
    this.stockForm = {
      ticker: pick.ticker,
      companyName: pick.companyName,
      exchange: 'NSE',
      buyPrice: pick.entryPrice,
      quantity: 10,
      targetProfitPerShare: Math.round(pick.targetPrice1 - pick.entryPrice),
      targetPrice: pick.targetPrice1,
      stopLossPrice: pick.stopLossPrice,
      notes: pick.setupType
    };
    this.showStockModal.set(true);
    this.themeService.playClickSound();
  }

  askAboutStock(ticker: string): void {
    this.activeTab.set('copilot');
    this.userQuery = `Maine ${ticker} buy kiya he, mera target profit per share hit hone par mujhe kya karna chahiye?`;
    this.submitAiQuestion(ticker);
  }

  askPreset(q: string): void {
    this.userQuery = q;
    this.submitAiQuestion();
  }

  submitAiQuestion(ticker?: string): void {
    if (!this.userQuery.trim()) return;
    this.isAiThinking.set(true);
    this.themeService.playClickSound();

    this.marketService.askAi(this.userQuery, ticker).subscribe({
      next: res => {
        this.aiResponse.set(res);
        this.isAiThinking.set(false);
        this.themeService.playSuccessSound();
      },
      error: err => {
        console.error('AI question failed:', err);
        this.isAiThinking.set(false);
      }
    });
  }

  openGrowwAiForStock(item: StockHoldingWithAnalysis): void {
    this.activeAiTicker.set(item.holding.ticker);
    this.activeAiCompanyName.set(item.holding.companyName);
    this.activeAiPrice.set(item.quote.currentPrice);
    this.activeAiChangePercent.set(item.quote.dayChangePercent);
    this.userQuery = `Kya mujhe ${item.holding.ticker.replace('.NS', '').replace('.BO', '')} hold karna chahiye ya ₹1000 profit par exit karein?`;
    this.showGrowwAiModal.set(true);
    this.themeService.playClickSound();
    this.submitAiQuestion(item.holding.ticker);
  }

  closeGrowwAiModal(): void {
    this.showGrowwAiModal.set(false);
  }

  switchAiStock(ticker: string, companyName: string, price: number, changePercent: number): void {
    this.activeAiTicker.set(ticker);
    this.activeAiCompanyName.set(companyName);
    this.activeAiPrice.set(price);
    this.activeAiChangePercent.set(changePercent);
    this.themeService.playClickSound();
    this.userQuery = `Kya mujhe abhi ${ticker.replace('.NS', '').replace('.BO', '')} lena chahiye ya dip ka wait karein?`;
    this.submitAiQuestion(ticker);
  }

  askForActiveStock(question: string): void {
    this.userQuery = question;
    this.submitAiQuestion(this.activeAiTicker());
  }

  // Multi-Agent Hub Actions
  loadAgentData(): void {
    this.marketService.getAgentStatus().subscribe({
      next: st => this.agentStatus.set(st),
      error: err => console.warn('Could not fetch agent status', err)
    });

    this.marketService.getTodayPreMarketReport().subscribe({
      next: rpt => this.preMarketReport.set(rpt),
      error: err => console.warn('Could not fetch pre-market report', err)
    });

    this.marketService.getAgentSettings().subscribe({
      next: set => {
        if (set) this.agentSettings.set(set);
      },
      error: err => console.warn('Could not fetch agent settings', err)
    });

    this.marketService.getAgentAlertLogs().subscribe({
      next: logs => this.agentAlertLogs.set(logs || []),
      error: err => console.warn('Could not fetch agent alert logs', err)
    });
  }

  runPreMarketScan(): void {
    this.isRunningPreMarket.set(true);
    this.themeService.playClickSound();
    this.marketService.runPreMarketScanNow().subscribe({
      next: rpt => {
        this.preMarketReport.set(rpt);
        this.isRunningPreMarket.set(false);
        this.themeService.playSuccessSound();
        this.loadAgentLogs();
      },
      error: err => {
        this.isRunningPreMarket.set(false);
        console.error('Failed to run pre-market scan', err);
      }
    });
  }

  runSentinelCheck(): void {
    this.isCheckingSentinel.set(true);
    this.themeService.playClickSound();
    this.marketService.checkPortfolioSentinelNow().subscribe({
      next: res => {
        this.isCheckingSentinel.set(false);
        this.themeService.playSuccessSound();
        if (res.triggeredCount > 0) {
          this.sentinelResultSummary.set(`Sentinel Alert: ${res.triggeredCount} share(s) hit Target Profit / Stop-Loss! Notifications dispatched via WhatsApp & Email.`);
        } else {
          this.sentinelResultSummary.set('Sentinel Scan Complete: All active holdings are currently safe within normal trading zones. No targets breached.');
        }
        this.loadAgentLogs();
      },
      error: err => {
        this.isCheckingSentinel.set(false);
        console.error('Failed to run sentinel check', err);
      }
    });
  }

  saveAgentSettings(): void {
    this.isSavingSettings.set(true);
    this.themeService.playClickSound();
    const current = this.agentSettings();
    this.marketService.updateAgentSettings({
      whatsAppPhoneNumber: current.whatsAppPhoneNumber,
      emailAddress: current.emailAddress,
      enablePreMarketScan: current.enablePreMarketScan,
      enableTargetHitAlerts: current.enableTargetHitAlerts,
      enableStopLossAlerts: current.enableStopLossAlerts,
      enableEmailDispatch: current.enableEmailDispatch,
      enableWhatsAppDispatch: current.enableWhatsAppDispatch,
      preMarketScanTime: current.preMarketScanTime
    }).subscribe({
      next: () => {
        this.isSavingSettings.set(false);
        this.themeService.playSuccessSound();
        this.toast.success('Notification settings saved successfully!');
      },
      error: err => {
        this.isSavingSettings.set(false);
        this.toast.error('Failed to save settings: ' + (err.error?.message || err.message));
      }
    });
  }

  sendTestAlert(): void {
    this.isSendingTestAlert.set(true);
    this.themeService.playClickSound();
    const cur = this.agentSettings();
    this.marketService.sendTestNotification(cur.whatsAppPhoneNumber || undefined, cur.emailAddress || undefined).subscribe({
      next: log => {
        this.isSendingTestAlert.set(false);
        this.testNotificationResult.set(log);
        this.themeService.playSuccessSound();
        this.loadAgentLogs();
      },
      error: err => {
        this.isSendingTestAlert.set(false);
        this.toast.error('Failed to send test alert: ' + (err.error?.message || err.message));
      }
    });
  }

  loadAgentLogs(): void {
    this.marketService.getAgentAlertLogs().subscribe({
      next: logs => this.agentAlertLogs.set(logs || []),
      error: err => console.warn('Could not refresh alert logs', err)
    });
  }

  addPreMarketStockToPortfolio(stock: PreMarketStockItem): void {
    this.editingHoldingId.set(null);
    this.stockForm = {
      ticker: stock.ticker,
      companyName: stock.companyName,
      exchange: 'NSE',
      buyPrice: stock.entryPrice,
      quantity: 10,
      targetProfitPerShare: stock.expectedProfitPerShare,
      targetPrice: stock.targetPrice,
      stopLossPrice: stock.stopLossPrice,
      notes: `Pre-Market AI Breakout: ${stock.setupType}`
    };
    this.showStockModal.set(true);
    this.themeService.playClickSound();
  }

  // Mission Control Simulation & Live Terminal Actions
  runAgentPipelineSimulation(): void {
    if (this.isSimulatingPipeline()) return;
    this.isSimulatingPipeline.set(true);
    this.simulationStep.set(1);
    this.themeService.playClickSound();

    const nowStr = () => new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true }) + ' IST';

    this.addTerminalLog({
      timestamp: nowStr(),
      agent: 'AGENT_1',
      agentName: 'Pre-Market Intelligence',
      level: 'INFO',
      message: '🌅 [AGENT 1 START] Scanning Gift Nifty (+0.42%) & Indian large/mid-cap momentum stocks...'
    });

    setTimeout(() => {
      this.addTerminalLog({
        timestamp: nowStr(),
        agent: 'AGENT_1',
        agentName: 'Pre-Market Intelligence',
        level: 'SUCCESS',
        message: '🎯 [AGENT 1 OUTPUT] Breakout detected in Dixon Technologies (+₹1,000/share target profit setup) & Tata Motors. Loss risk flagged on Idea & Paytm.'
      });
      this.simulationStep.set(2);
      this.themeService.playClickSound();

      setTimeout(() => {
        this.addTerminalLog({
          timestamp: nowStr(),
          agent: 'AGENT_2',
          agentName: 'Portfolio Sentinel',
          level: 'INFO',
          message: '🛡️ [AGENT 2 ENGAGED] Monitoring live CMPs for active portfolio holdings at 60s frequency...'
        });

        setTimeout(() => {
          this.addTerminalLog({
            timestamp: nowStr(),
            agent: 'AGENT_2',
            agentName: 'Portfolio Sentinel',
            level: 'ALERT',
            message: '🚨 [AGENT 2 TRIGGER] TARGET HIT! Dixon Technologies crossed ₹12,845 (+₹1,000 profit/share hit!). Sentinel trigger handing payload to Agent 3.'
          });
          this.simulationStep.set(3);
          this.themeService.playSuccessSound();

          setTimeout(() => {
            this.addTerminalLog({
              timestamp: nowStr(),
              agent: 'AGENT_3',
              agentName: 'Alert Dispatcher',
              level: 'INFO',
              message: '📨 [AGENT 3 ACTIVE] Formatting emoji WhatsApp message with 1-click wa.me link & generating HTML email digest...'
            });

            setTimeout(() => {
              this.addTerminalLog({
                timestamp: nowStr(),
                agent: 'AGENT_3',
                agentName: 'Alert Dispatcher',
                level: 'SUCCESS',
                message: '✅ [AGENT 3 DISPATCHED] WhatsApp 1-click link generated (wa.me) & Email sent to investor! Multi-Agent cycle completed.'
              });
              this.simulationStep.set(4);
              this.isSimulatingPipeline.set(false);
              this.themeService.playSuccessSound();
            }, 850);
          }, 850);
        }, 850);
      }, 850);
    }, 850);
  }

  addTerminalLog(entry: {
    timestamp: string;
    agent: 'AGENT_1' | 'AGENT_2' | 'AGENT_3' | 'SYSTEM';
    agentName: string;
    level: 'INFO' | 'SUCCESS' | 'WARN' | 'ALERT';
    message: string;
  }): void {
    const newEntry = {
      id: Math.random().toString(36).substring(2, 9),
      ...entry
    };
    this.liveAgentTerminalLogs.update(logs => [newEntry, ...logs]);
  }

  clearTerminalLogs(): void {
    this.liveAgentTerminalLogs.set([]);
    this.themeService.playDeleteSound();
  }

  setAgentFilter(filter: 'ALL' | 'AGENT_1' | 'AGENT_2' | 'AGENT_3'): void {
    this.activeAgentFilter.set(filter);
    this.themeService.playClickSound();
  }
}

