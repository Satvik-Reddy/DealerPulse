const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000/api";

export type Kpis = {
  total_leads: number;
  delivered: number;
  lost: number;
  in_progress: number;
  conversion_rate: number;
  revenue: number;
  avg_delivery_delay_days: number;
  unit_target: number;
  revenue_target: number;
  unit_target_pct: number;
  revenue_target_pct: number;
};

export type FunnelStage = { stage: string; label: string; count: number };

export type BranchSummary = {
  branch_id: number;
  branch_name: string;
  city: string;
  total_leads: number;
  delivered: number;
  lost: number;
  conversion_rate: number;
  revenue: number;
  avg_delay_days: number;
  unit_target: number;
  pace_pct: number;
  stale_leads: number;
};

export type ModelSummary = {
  model: string;
  total_leads: number;
  delivered: number;
  lost: number;
  conversion_rate: number;
  est_revenue: number;
};

export type Overview = {
  kpis: Kpis;
  funnel: FunnelStage[];
  by_branch: BranchSummary[];
  models: ModelSummary[];
};

export type Finding = {
  type: string;
  severity: "warning" | "critical";
  branch_id?: number;
  branch_name?: string;
  message: string;
  action?: string;
};

export type BranchDetail = {
  branch: { id: number; external_id: string; name: string; city: string };
  kpis: {
    total_leads: number;
    delivered: number;
    lost: number;
    in_progress: number;
    conversion_rate: number;
    revenue: number;
    avg_delay_days: number;
    stale_leads: number;
  };
  reps: {
    id: number;
    external_id: string;
    name: string;
    role: string;
    joined_date: string | null;
    total_leads: number;
    delivered: number;
    lost: number;
    conversion_rate: number;
    stale_leads: number;
  }[];
  latest_target: { unit_target: number; revenue_target: number; month: string } | null;
  lost_reasons: { reason: string; count: number }[];
  delay_reasons: { reason: string; count: number; avg_days: number }[];
};

export type LeadItem = {
  id: number;
  external_id: string;
  customer_name?: string;
  phone?: string;
  branch?: number;
  branch_name?: string;
  rep?: number;
  rep_name?: string;
  source: string;
  model_interested: string;
  current_status: string;
  created_at: string;
  updated_at: string;
  expected_close_date?: string;
  lost_reason?: string;
  estimated_value?: number;
  status_history?: { status: string; timestamp: string; note?: string }[];
};

export type RepDetail = {
  rep: { id: number; name: string; role: string; branch_name: string; joined_date?: string };
  kpis: {
    total_leads: number;
    delivered: number;
    lost: number;
    in_progress: number;
    conversion_rate: number;
    revenue: number;
    avg_delay_days: number;
    stale_leads: number;
  };
  lost_reasons: { reason: string; count: number }[];
  leads: LeadItem[];
};

export type LeadAgingData = {
  aging_buckets: {
    "0_3_days": number;
    "4_7_days": number;
    "8_14_days": number;
    "15_plus_days": number;
    total_active: number;
  };
  watchlist: {
    id: number;
    external_id: string;
    customer_name: string;
    phone: string;
    branch_id: number | null;
    branch_name: string;
    rep_id: number | null;
    rep_name: string;
    model_interested: string;
    current_status: string;
    days_inactive: number;
    last_activity_at: string;
    estimated_value: number;
  }[];
};

export type FunnelAnalyticsData = {
  total_leads: number;
  total_lost: number;
  stages: {
    stage: string;
    label: string;
    active_in_stage: number;
    reached_stage: number;
    conversion_from_prev_pct: number;
    overall_conversion_pct: number;
    drop_off_count: number;
  }[];
  lost_reasons: {
    reason: string;
    count: number;
    pct_of_lost: number;
    revenue_lost: number;
  }[];
};

export type Anomaly = {
  id: string;
  category: "delivery_bottleneck" | "lost_reason_spike" | "rep_bottleneck" | "stale_lead_alert";
  severity: "critical" | "warning" | "info";
  title: string;
  metric_label: string;
  observed_value: string;
  baseline_value: string;
  deviation: string;
  impact_description: string;
  recommendation: string;
};

export type AiChatResponse = {
  query: string;
  answer: string;
  sources: string[];
  suggested_actions: string[];
};

export type DateRange = { start?: string; end?: string; branch?: string; month?: string };

function toQuery(params: Record<string, string | undefined>) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v) qs.set(k, v);
  });
  const s = qs.toString();
  return s ? `?${s}` : "";
}

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`Request failed: ${res.status} ${path}`);
  }
  return res.json();
}

async function postJson<T>(path: string, body: any): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw new Error(`Request failed: ${res.status} ${path}`);
  }
  return res.json();
}

export const api = {
  overview: (range: DateRange = {}) =>
    getJson<Overview>(`/overview/${toQuery(range)}`),
  insights: (branch?: string) =>
    getJson<{ findings: Finding[] }>(`/insights/${toQuery({ branch })}`),
  branchDetail: (id: string | number, range: DateRange = {}) =>
    getJson<BranchDetail>(`/branches/${id}/detail/${toQuery(range)}`),
  repDetail: (id: string | number) =>
    getJson<RepDetail>(`/reps/${id}/detail/`),
  branches: () =>
    getJson<any>(`/branches/`).then((res) => (Array.isArray(res) ? res : res?.results || [])),
  leadAging: (params: { branch?: string; rep?: string } = {}) =>
    getJson<LeadAgingData>(`/lead-aging/${toQuery(params)}`),
  funnelAnalytics: (range: DateRange = {}) =>
    getJson<FunnelAnalyticsData>(`/funnel-analytics/${toQuery(range)}`),
  anomalies: () =>
    getJson<{ anomalies: Anomaly[] }>(`/anomalies/`),
  aiChat: (query: string) =>
    postJson<AiChatResponse>(`/ai-chat/`, { query }),
};
