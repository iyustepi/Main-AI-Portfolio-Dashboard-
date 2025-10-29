/**
 * Yodlee API Type Definitions
 */

export interface YodleeHolding {
  id: number;
  accountId: number;
  providerAccountId: number;
  costBasis?: number;
  cusipNumber?: string;
  description: string;
  enrichedDescription?: string;
  holdingType: 'stock' | 'mutualFund' | 'bond' | 'option' | 'other';
  isin?: string;
  matchStatus?: string;
  price?: {
    amount: number;
    currency: string;
  };
  quantity: number;
  securityStyle?: string;
  securityType?: string;
  sedol?: string;
  spread?: number;
  symbol?: string;
  unvestedQuantity?: number;
  unvestedValue?: {
    amount: number;
    currency: string;
  };
  value: {
    amount: number;
    currency: string;
  };
  vestedQuantity?: number;
  vestedValue?: {
    amount: number;
    currency: string;
  };
  assetClassification?: YodleeAssetClassification[];
  createdDate?: string;
  lastUpdated?: string;
}

export interface YodleeAssetClassification {
  allocationType?: string;
  classificationValue?: string;
}

export interface YodleeAccount {
  id: number;
  providerAccountId: number;
  accountName: string;
  accountNumber?: string;
  accountType: string;
  aggregationSource: string;
  balance?: {
    amount: number;
    currency: string;
  };
  availableBalance?: {
    amount: number;
    currency: string;
  };
  currentBalance?: {
    amount: number;
    currency: string;
  };
  accountStatus: string;
  isManual: boolean;
  createdDate: string;
  lastUpdated: string;
  dataset?: Array<{
    name: string;
    lastUpdated: string;
    updateEligibility: string;
  }>;
}

export interface YodleeProviderAccount {
  id: number;
  aggregationSource: string;
  createdDate: string;
  dataset?: Array<{
    name: string;
    lastUpdated: string;
    updateEligibility: string;
  }>;
  isManual: boolean;
  lastUpdated: string;
  providerId: number;
  requestId?: string;
  status: string;
}

export interface YodleeHistoricalBalance {
  accountId: number;
  date: string;
  isAsset: boolean;
  balance: {
    amount: number;
    currency: string;
  };
  asOfDate: string;
  dataSourceType: string;
}

export interface YodleeProvider {
  id: number;
  name: string;
  loginUrl: string;
  baseUrl: string;
  favicon?: string;
  logo?: string;
  status: string;
  languageISOCode?: string;
  lastModified: string;
  authType: string;
  isAddedByUser: boolean;
  capability: Array<{
    name: string;
    container?: string[];
  }>;
  dataset?: Array<{
    name: string;
    attribute?: Array<{
      name: string;
      container?: string[];
    }>;
  }>;
}

export interface YodleeHoldingsResponse {
  holding?: YodleeHolding[];
}

export interface YodleeAccountsResponse {
  account?: YodleeAccount[];
}

export interface YodleeHistoricalBalancesResponse {
  historicalBalance?: YodleeHistoricalBalance[];
}

export interface YodleeProvidersResponse {
  provider?: YodleeProvider[];
}

export interface YodleeProviderAccountsResponse {
  providerAccount?: YodleeProviderAccount[];
}

export interface YodleeUserData {
  userId: number;
  loginName: string;
  accessToken: string;
  tokenIssuedAt: string;
  tokenExpiresIn: number;
}

export interface YodleeError {
  errorCode: string;
  errorMessage: string;
  referenceCode?: string;
}

export interface YodleeErrorResponse {
  errorCode: string;
  errorMessage: string;
  referenceCode?: string;
}

export interface YodleeTransaction {
  id: number;
  accountId: number;
  amount: {
    amount: number;
    currency: string;
  };
  baseType: 'DEBIT' | 'CREDIT';
  categoryId?: number;
  categorySource?: string;
  categoryType?: string;
  category?: string;
  checkNumber?: string;
  date: string;
  description: {
    original: string;
    simple?: string;
    consumer?: string;
  };
  highLevelCategoryId?: number;
  isManual?: boolean;
  merchant?: {
    id: string;
    name: string;
    source: string;
  };
  postDate?: string;
  runningBalance?: {
    amount: number;
    currency: string;
  };
  status: string;
  subType?: 'DIVIDEND' | 'BUY' | 'SELL' | 'DEPOSIT' | 'WITHDRAWAL' | 'TRANSFER' | 'FEE' | 'OTHER';
  transactionDate: string;
  type: string;
  CUSIP?: string;
  holdingDescription?: string;
  price?: {
    amount: number;
    currency: string;
  };
  quantity?: number;
  settleDate?: string;
  symbol?: string;
}

export interface YodleeTransactionsResponse {
  transaction?: YodleeTransaction[];
}
