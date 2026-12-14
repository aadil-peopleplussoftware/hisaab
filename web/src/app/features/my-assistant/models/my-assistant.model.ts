import { MarketAgentUserSetting, MarketAgentAlertLog, StockSearchResult } from '../../../shared/models/common.model';
export type { MarketAgentUserSetting, MarketAgentAlertLog, StockSearchResult };

export interface MyAssistantStockItem {
  id: string;
  ticker: string;
  companyName: string;
  exchange: string;
  buyPrice: number;
  quantity: number;
  currentPrice: number;
  openPrice: number;
  previousClose: number;
  dayChange: number;
  dayChangePercent: number;
  dayHigh: number;
  dayLow: number;
  targetPrice?: number;
  targetProfitPerShare?: number;
  stopLossPrice?: number;
  currentProfitPerShare: number;
  totalProfitLoss: number;
  profitPercentage: number;
  distanceToTarget: number;
  distanceToTargetPct: number;
  distanceToStopLoss: number;
  distanceToStopLossPct: number;
  status: 'SAFE' | 'TARGET_HIT' | 'STOP_LOSS_BREACHED' | 'NEAR_TARGET' | 'NEAR_STOP_LOSS' | string;
  notes?: string;
  purchaseDate: string;
}

export interface MyAssistantOverview {
  currentTimeIst: string;
  isMarketOpen: boolean;
  marketStatusText: string;
  nextScheduledEventIst: string;
  totalInvested: number;
  totalCurrentValue: number;
  totalUnrealizedProfit: number;
  totalDayGainLoss: number;
  totalStocksTracked: number;
  targetsHitCount: number;
  stopLossHitCount: number;
  alertsDispatchedToday: number;
  holdings: MyAssistantStockItem[];
  settings: MarketAgentUserSetting;
  recentLogs: MarketAgentAlertLog[];
}

export interface AddStockPayload {
  ticker: string;
  companyName?: string;
  buyPrice: number;
  quantity: number;
  targetPrice?: number;
  targetProfitPerShare?: number;
  stopLossPrice?: number;
  notes?: string;
}

export interface UpdateStockPayload {
  buyPrice: number;
  quantity: number;
  targetPrice?: number;
  targetProfitPerShare?: number;
  stopLossPrice?: number;
  notes?: string;
}

export interface MarketOpenDailyReport {
  reportDate: string;
  scanTimeIst: string;
  totalHoldingsTracked: number;
  stocks: {
    ticker: string;
    companyName: string;
    buyPrice: number;
    quantity: number;
    openPrice: number;
    previousClose: number;
    gapPercentage: number;
    currentPrice: number;
    targetPrice?: number;
    stopLossPrice?: number;
    gapStatus: string;
  }[];
  actionableBriefHindi: string;
  formattedWhatsAppMessage: string;
  formattedHtmlEmail: string;
}

export interface MarketCloseDailyReport {
  reportDate: string;
  scanTimeIst: string;
  totalHoldingsTracked: number;
  dayTotalGainLoss: number;
  overallTotalGainLoss: number;
  stocks: {
    ticker: string;
    companyName: string;
    buyPrice: number;
    quantity: number;
    closePrice: number;
    dayChange: number;
    dayChangePercent: number;
    totalProfitLoss: number;
    totalProfitLossPct: number;
    dayGainLoss: number;
  }[];
  actionableBriefHindi: string;
  formattedWhatsAppMessage: string;
  formattedHtmlEmail: string;
}
