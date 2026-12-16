import type { SerializedImportBatch } from '@/features/reconciliation/components/statement-reconciliation-workbench';
import type { SerializedAiReport } from '@/features/ai-copilot/components/ai-financial-hub';
import type {
  SerializedBalanceTargetCheck,
  SerializedValueForecastItem,
} from '@/features/planning/domain/value-forecast-calculator';
import type { HolidayRecord } from '@/features/planning/domain/business-days';
import type { GlobalAiState } from '@/features/ai-copilot/domain/ai-provider-types';
import type {
  AccountWithBalance,
  CreditCardWithSummary,
  PortfolioGoalProgress,
  StaticBaselineSummary,
  MonthSummaryData,
  MoMComparisonReport,
} from '@/features/analytics';

export interface SerializedTransaction {
  forecastId?:string|null;
  recurrenceRuleId?:string|null;
  id: string;
  type: string;
  nature: string;
  amountInCents: number;
  date: string;
  description: string;
  status: string;
  tags: string;
  sourceAccountId: string | null;
  sourceAccountName: string | null;
  destinationAccountId: string | null;
  destinationAccountName: string | null;
  creditCardId: string | null;
  creditCardName: string | null;
  categoryId: string | null;
  categoryName: string | null;
  categoryColor: string | null;
  categoryIcon?: string | null;
  installmentGroupId: string | null;
  installmentNumber: number | null;
  totalInstallments: number | null;
  importBatchId?: string | null;
  rawBankDescription?: string | null;
  financialAction?: string | null;
  counterparty?: string | null;
  paymentMethod?: string | null;
  purpose?: string | null;
  aiConfidenceScore?: number | null;
  aiConfidenceLevel?: string | null;
  isAiClassified?: boolean;
  isUserConfirmed?: boolean;
  attachments: Array<{
    id: string;
    fileName: string;
    mimeType: string;
    sizeInBytes: number;
    fileDataUrl: string;
  }>;
}

export interface WorkbenchProps {
  user: {
    id: string;
    name: string;
    email: string;
  };
  settings: {
    theme: string;
    density: string;
    hideValuesByDefault: boolean;
    fiscalMonthStartDay: number;
    defaultAccountId: string | null;
    holidayState?: string | null;
    holidayCity?: string | null;
  };
  initialAiState: GlobalAiState;
  aiReports: SerializedAiReport[];
  selectedMonth: number;
  selectedYear: number;
  compareMonthA: number;
  compareYearA: number;
  compareMonthB: number;
  compareYearB: number;
  accounts: AccountWithBalance[];
  creditCards: CreditCardWithSummary[];
  categories: Array<{
    parentId?:string|null;rawName?:string;
    id: string;
    name: string;
    type: string;
    defaultNature: string;
    color: string;
    icon?: string;
  }>;
  portfolioGoals: PortfolioGoalProgress[];
  staticBaseline: StaticBaselineSummary;
  monthSummary: MonthSummaryData;
  momComparison: MoMComparisonReport;
  sixMonthsHistory: Array<{
    label: string;
    month: number;
    year: number;
    receitas: number;
    despesas: number;
    estaticos: number;
    variaveis: number;
    saldo: number;
  }>;
  budgets: Array<{
    id: string;
    categoryId: string;
    categoryName: string;
    categoryColor: string;
    categoryIcon?: string;
    maxAmountInCents: number;
    spentInCents: number;
    percent: number;
  }>;
  recurrenceRules: Array<{
    frequency?:string;anchorDate?:string|null;
    id: string;
    description: string;
    type: string;
    nature: string;
    amountInCents: number;
    dayOfMonth: number;
    dayType?: string;
    includeSaturday?: boolean;
    skippedMonths?: string[];
    monthlyOverrides?: Record<string, number>;
    categoryId: string | null;
    categoryName: string | null;
    categoryColor?: string | null;
    categoryIcon?: string | null;
    accountId: string | null;
    accountName: string | null;
    creditCardId?: string | null;
    creditCardName?: string | null;
  }>;
  commitments?:Array<{date:string;description:string;value:number;ruleId:string|null;pending:boolean}>;
  transactions: SerializedTransaction[];
  importBatches?: SerializedImportBatch[];
  renewals?: import('@/features/planning/renewals/model').Version;
  valueForecastItems?: SerializedValueForecastItem[];
  balanceTargetChecks?: SerializedBalanceTargetCheck[];
  holidays?: HolidayRecord[];
}


export const WORKBENCH_TABS = [
  'overview', 'ai', 'comparison', 'goals', 'renewals', 'forecast', 'accounts', 'transactions',
  'import', 'cards', 'categories', 'fixed', 'budgets', 'targets', 'reports', 'providers', 'audit',
] as const;
export type ActiveTab = (typeof WORKBENCH_TABS)[number];
