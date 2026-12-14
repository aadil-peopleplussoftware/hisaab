export type PeriodType = 'all' | 'year' | 'month' | 'day' | 'custom';

export interface PeriodFilterParams {
  periodType?: PeriodType;
  month?: string;
  year?: number;
  date?: string;
  startDate?: string;
  endDate?: string;
  trendMonths?: number;
}

export interface StockSearchResult {
  ticker: string;
  companyName: string;
  exchange: string;
  sector: string;
  currentPrice: number;
  dayChangePercent: number;
}

export interface MarketAgentUserSetting {
  whatsAppPhoneNumber?: string | null;
  emailAddress?: string | null;
  whatsAppProvider?: string;
  whatsAppApiKey?: string;
  whatsAppInstanceId?: string;
  whatsAppWebhookUrl?: string;
  enablePreMarketScan: boolean;
  enableMarketOpenAlerts?: boolean;
  enableMarketCloseAlerts?: boolean;
  enableTargetHitAlerts: boolean;
  enableStopLossAlerts: boolean;
  enableEmailDispatch: boolean;
  enableWhatsAppDispatch: boolean;
  preMarketScanTime: string;
  lastPreMarketReportDate?: string | null;
  lastMarketOpenReportDate?: string | null;
  lastMarketCloseReportDate?: string | null;
  enableTelegramDispatch?: boolean;
  telegramBotToken?: string;
  telegramChatId?: string;
  enableDiscordDispatch?: boolean;
  discordWebhookUrl?: string;
  enableNtfyDispatch?: boolean;
  ntfyTopic?: string;
  ntfyServerUrl?: string;
}

export interface MarketAgentAlertLog {
  id: string;
  ticker: string;
  companyName: string;
  alertType: string;
  title: string;
  message: string;
  triggerPrice: number;
  targetPrice?: number | null;
  profitOrLossAmount?: number | null;
  whatsAppStatus: string;
  emailStatus: string;
  telegramStatus?: string;
  discordStatus?: string;
  ntfyStatus?: string;
  whatsAppClickUrl?: string | null;
  createdAtUtc: string;
  createdAtIst: string;
}
