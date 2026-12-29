export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type AccountType = 'bank' | 'cash' | 'wallet' | 'card' | 'investment'
export type CategoryKind = 'income' | 'expense'
export type TxnDirection = 'inflow' | 'outflow'
export type SplitMode = 'none' | 'equal' | 'exact' | 'percent' | 'itemwise'
export type AllocationType = 'myShare' | 'receivable' | 'payable'
export type SettlementDirection = 'received' | 'paid'
export type SettlementKind = 'cash' | 'writeOff'

export interface Database {
  public: {
    Tables: {
      accounts: {
        Row: { id: number; user_id: string; name: string; type: string; opening_balance: number; opening_date: string; archived: boolean; created_at: string }
        Insert: { user_id: string; name: string; type: string; opening_balance?: number; opening_date: string; archived?: boolean }
        Update: { name?: string; type?: string; opening_balance?: number; opening_date?: string; archived?: boolean }
        Relationships: []
      }
      categories: {
        Row: { id: number; user_id: string; name: string; kind: string; parent_id: number | null; archived: boolean; created_at: string }
        Insert: { user_id: string; name: string; kind: string; parent_id?: number | null; archived?: boolean }
        Update: { name?: string; kind?: string; parent_id?: number | null; archived?: boolean }
        Relationships: []
      }
      people: {
        Row: { id: number; user_id: string; name: string; phone: string | null; archived: boolean; created_at: string }
        Insert: { user_id: string; name: string; phone?: string | null; archived?: boolean }
        Update: { name?: string; phone?: string | null; archived?: boolean }
        Relationships: []
      }
      transactions: {
        Row: { id: number; user_id: string; date: string; account_id: number | null; paid_by_person_id: number | null; total_amount: number; bill_amount: number | null; direction: string; note: string; split_mode: string; created_at: string }
        Insert: { user_id: string; date: string; account_id?: number | null; paid_by_person_id?: number | null; total_amount: number; bill_amount?: number | null; direction: string; note?: string; split_mode?: string }
        Update: { date?: string; account_id?: number | null; total_amount?: number; direction?: string; note?: string; split_mode?: string }
        Relationships: []
      }
      allocations: {
        Row: { id: number; user_id: string; transaction_id: number; type: string; person_id: number | null; category_id: number | null; amount: number }
        Insert: { user_id: string; transaction_id: number; type: string; person_id?: number | null; category_id?: number | null; amount: number }
        Update: { type?: string; person_id?: number | null; category_id?: number | null; amount?: number }
        Relationships: []
      }
      settlements: {
        Row: { id: number; user_id: string; date: string; person_id: number; account_id: number | null; amount: number; direction: string; kind: string; write_off_category_id: number | null; note: string; created_at: string }
        Insert: { user_id: string; date: string; person_id: number; account_id?: number | null; amount: number; direction: string; kind?: string; write_off_category_id?: number | null; note?: string }
        Update: { date?: string; person_id?: number; account_id?: number | null; amount?: number; direction?: string; note?: string }
        Relationships: []
      }
      transfers: {
        Row: { id: number; user_id: string; date: string; from_account_id: number; to_account_id: number; amount: number; note: string; created_at: string }
        Insert: { user_id: string; date: string; from_account_id: number; to_account_id: number; amount: number; note?: string }
        Update: { date?: string; from_account_id?: number; to_account_id?: number; amount?: number; note?: string }
        Relationships: []
      }
      adjustments: {
        Row: { id: number; user_id: string; date: string; account_id: number; amount: number; note: string; created_at: string }
        Insert: { user_id: string; date: string; account_id: number; amount: number; note?: string }
        Update: { date?: string; account_id?: number; amount?: number; note?: string }
        Relationships: []
      }
      budgets: {
        Row: { id: number; user_id: string; category_id: number; effective_month: string; monthly_limit: number; include_subcategories: boolean }
        Insert: { user_id: string; category_id: number; effective_month: string; monthly_limit: number; include_subcategories?: boolean }
        Update: { monthly_limit?: number; include_subcategories?: boolean }
        Relationships: []
      }
      recurring_rules: {
        Row: { id: number; user_id: string; name: string; kind: string; unit: string; interval: number; start_date: string; end_date: string | null; account_id: number; to_account_id: number | null; direction: string | null; amount: number; split_mode: string; note: string; auto_confirm: boolean; active: boolean; created_at: string }
        Insert: { user_id: string; name: string; kind: string; unit: string; interval?: number; start_date: string; end_date?: string | null; account_id: number; to_account_id?: number | null; direction?: string | null; amount: number; split_mode?: string; note?: string; auto_confirm?: boolean; active?: boolean }
        Update: { name?: string; active?: boolean; end_date?: string | null }
        Relationships: []
      }
      broker_trades: {
        Row: { user_id: string; broker: string; trade_key: string; traded_at: string; symbol: string; isin: string | null; segment: string; product: string; side: string; quantity: number; price_paise: number; charges_paise: number }
        Insert: { user_id: string; broker: string; trade_key: string; traded_at: string; symbol: string; isin?: string | null; segment: string; product: string; side: string; quantity: number; price_paise: number; charges_paise?: number }
        Update: { symbol?: string; charges_paise?: number }
        Relationships: []
      }
      reminders: {
        Row: { id: number; user_id: string; kind: string; title: string; amount: number; category_id: number | null; person_id: number | null; period: string | null; start_date: string | null; end_date: string | null; due_date: string | null; repeat: string; alert_percent: number; active: boolean; created_at: string }
        Insert: { user_id: string; kind: string; title?: string; amount: number; category_id?: number | null; person_id?: number | null; period?: string | null; start_date?: string | null; end_date?: string | null; due_date?: string | null; repeat?: string; alert_percent?: number; active?: boolean }
        Update: { kind?: string; title?: string; amount?: number; category_id?: number | null; person_id?: number | null; period?: string | null; start_date?: string | null; end_date?: string | null; due_date?: string | null; repeat?: string; alert_percent?: number; active?: boolean }
        Relationships: []
      }
      user_settings: {
        Row: { user_id: string; theme: string; reminder_enabled: boolean; reminder_threshold_days: number; reminder_hour: number; upi_id: string | null; monthly_budget: number | null; emojis: Json | null; updated_at: string }
        Insert: { user_id: string; theme?: string; reminder_enabled?: boolean; reminder_threshold_days?: number; reminder_hour?: number; upi_id?: string | null; monthly_budget?: number | null; emojis?: Json | null; updated_at?: string }
        Update: { theme?: string; reminder_enabled?: boolean; reminder_threshold_days?: number; reminder_hour?: number; upi_id?: string | null; monthly_budget?: number | null; emojis?: Json | null; updated_at?: string }
        Relationships: []
      }
    }
    Views: { [_ in never]: never }
    Functions: { [_ in never]: never }
    Enums: { [_ in never]: never }
  }
}

export type Account = Database['public']['Tables']['accounts']['Row']
export type Category = Database['public']['Tables']['categories']['Row']
export type Person = Database['public']['Tables']['people']['Row']
export type Transaction = Database['public']['Tables']['transactions']['Row']
export type Allocation = Database['public']['Tables']['allocations']['Row']
export type Settlement = Database['public']['Tables']['settlements']['Row']
export type Transfer = Database['public']['Tables']['transfers']['Row']
export type Adjustment = Database['public']['Tables']['adjustments']['Row']
export type Reminder = Database['public']['Tables']['reminders']['Row']
export type Budget = Database['public']['Tables']['budgets']['Row']
