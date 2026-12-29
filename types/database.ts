export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      chore_entries: {
        Row: {
          created_at: string
          created_by: string
          done_by: string
          done_on: string
          id: string
          name: string
        }
        Insert: {
          created_at?: string
          created_by: string
          done_by: string
          done_on?: string
          id?: string
          name: string
        }
        Update: {
          created_at?: string
          created_by?: string
          done_by?: string
          done_on?: string
          id?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "chore_entries_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chore_entries_done_by_fkey"
            columns: ["done_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      chore_recent_dismissals: {
        Row: {
          dismissed_at: string
          dismissed_by: string
          name_key: string
        }
        Insert: {
          dismissed_at?: string
          dismissed_by: string
          name_key: string
        }
        Update: {
          dismissed_at?: string
          dismissed_by?: string
          name_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "chore_recent_dismissals_dismissed_by_fkey"
            columns: ["dismissed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      chore_hints: {
        Row: {
          created_at: string
          for_user: string
          from_user: string
          hint_on: string
          id: string
          name: string
        }
        Insert: {
          created_at?: string
          for_user: string
          from_user: string
          hint_on?: string
          id?: string
          name: string
        }
        Update: {
          created_at?: string
          for_user?: string
          from_user?: string
          hint_on?: string
          id?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "chore_hints_for_user_fkey"
            columns: ["for_user"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chore_hints_from_user_fkey"
            columns: ["from_user"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      chore_presets: {
        Row: {
          created_at: string
          created_by: string
          group_id: string
          id: string
          name: string
        }
        Insert: {
          created_at?: string
          created_by: string
          group_id: string
          id?: string
          name: string
        }
        Update: {
          created_at?: string
          created_by?: string
          group_id?: string
          id?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "chore_presets_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      energy_fastweb_state: {
        Row: {
          blocked_for: string | null
          blocked_reason: string | null
          blocked_until: string | null
          details: Json | null
          details_at: string | null
          history: Json | null
          history_at: string | null
          id: number
          logged_in_at: string | null
          login_attempt_at: string | null
          realtime: Json | null
          realtime_at: string | null
          session_enc: string | null
          updated_at: string
        }
        Insert: {
          blocked_for?: string | null
          blocked_reason?: string | null
          blocked_until?: string | null
          details?: Json | null
          details_at?: string | null
          history?: Json | null
          history_at?: string | null
          id?: number
          logged_in_at?: string | null
          login_attempt_at?: string | null
          realtime?: Json | null
          realtime_at?: string | null
          session_enc?: string | null
          updated_at?: string
        }
        Update: {
          blocked_for?: string | null
          blocked_reason?: string | null
          blocked_until?: string | null
          details?: Json | null
          details_at?: string | null
          history?: Json | null
          history_at?: string | null
          id?: number
          logged_in_at?: string | null
          login_attempt_at?: string | null
          realtime?: Json | null
          realtime_at?: string | null
          session_enc?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      expense_attachments: {
        Row: {
          created_at: string
          expense_id: string
          file_name: string
          id: string
          mime_type: string
          size_bytes: number
          storage_path: string
          uploaded_by: string
        }
        Insert: {
          created_at?: string
          expense_id: string
          file_name: string
          id?: string
          mime_type: string
          size_bytes: number
          storage_path: string
          uploaded_by: string
        }
        Update: {
          created_at?: string
          expense_id?: string
          file_name?: string
          id?: string
          mime_type?: string
          size_bytes?: number
          storage_path?: string
          uploaded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "expense_attachments_expense_id_fkey"
            columns: ["expense_id"]
            isOneToOne: false
            referencedRelation: "expenses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expense_attachments_expense_id_fkey"
            columns: ["expense_id"]
            isOneToOne: false
            referencedRelation: "v_expense_shares"
            referencedColumns: ["expense_id"]
          },
          {
            foreignKeyName: "expense_attachments_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expense_attachments_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "v_expense_shares"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "expense_attachments_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "v_user_open_balance"
            referencedColumns: ["user_id"]
          },
        ]
      }
      expenses: {
        Row: {
          amount: number
          category: Database["public"]["Enums"]["expense_category"]
          count_early: boolean
          created_at: string
          created_by: string
          custom_other_share: number | null
          description: string
          expense_date: string
          id: string
          paid_by: string
          settlement_id: string | null
          split_rule: Database["public"]["Enums"]["split_rule"]
          updated_at: string
        }
        Insert: {
          amount: number
          category: Database["public"]["Enums"]["expense_category"]
          count_early?: boolean
          created_at?: string
          created_by: string
          custom_other_share?: number | null
          description: string
          expense_date?: string
          id?: string
          paid_by: string
          settlement_id?: string | null
          split_rule: Database["public"]["Enums"]["split_rule"]
          updated_at?: string
        }
        Update: {
          amount?: number
          category?: Database["public"]["Enums"]["expense_category"]
          count_early?: boolean
          created_at?: string
          created_by?: string
          custom_other_share?: number | null
          description?: string
          expense_date?: string
          id?: string
          paid_by?: string
          settlement_id?: string | null
          split_rule?: Database["public"]["Enums"]["split_rule"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "expenses_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_expense_shares"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "expenses_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_user_open_balance"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "expenses_paid_by_fkey"
            columns: ["paid_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_paid_by_fkey"
            columns: ["paid_by"]
            isOneToOne: false
            referencedRelation: "v_expense_shares"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "expenses_paid_by_fkey"
            columns: ["paid_by"]
            isOneToOne: false
            referencedRelation: "v_user_open_balance"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "expenses_settlement_id_fkey"
            columns: ["settlement_id"]
            isOneToOne: false
            referencedRelation: "settlements"
            referencedColumns: ["id"]
          },
        ]
      }
      mcp_api_keys: {
        Row: {
          can_write: boolean
          created_at: string
          id: string
          key_hash: string
          key_hint: string
          last_used_at: string | null
          name: string
          user_id: string
        }
        Insert: {
          can_write?: boolean
          created_at?: string
          id?: string
          key_hash: string
          key_hint: string
          last_used_at?: string | null
          name: string
          user_id: string
        }
        Update: {
          can_write?: boolean
          created_at?: string
          id?: string
          key_hash?: string
          key_hint?: string
          last_used_at?: string | null
          name?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mcp_api_keys_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          color: string | null
          created_at: string
          display_name: string
          higher_income: boolean
          id: string
          telegram_user_id: number | null
          updated_at: string
          works_from_home: boolean
        }
        Insert: {
          color?: string | null
          created_at?: string
          display_name: string
          higher_income?: boolean
          id: string
          telegram_user_id?: number | null
          updated_at?: string
          works_from_home?: boolean
        }
        Update: {
          color?: string | null
          created_at?: string
          display_name?: string
          higher_income?: boolean
          id?: string
          telegram_user_id?: number | null
          updated_at?: string
          works_from_home?: boolean
        }
        Relationships: []
      }
      settlements: {
        Row: {
          amount: number
          created_at: string
          created_by: string
          from_user_id: string
          id: string
          notes: string | null
          settled_at: string
          to_user_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          created_by: string
          from_user_id: string
          id?: string
          notes?: string | null
          settled_at?: string
          to_user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string
          from_user_id?: string
          id?: string
          notes?: string | null
          settled_at?: string
          to_user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "settlements_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "settlements_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_expense_shares"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "settlements_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_user_open_balance"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "settlements_from_user_id_fkey"
            columns: ["from_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "settlements_from_user_id_fkey"
            columns: ["from_user_id"]
            isOneToOne: false
            referencedRelation: "v_expense_shares"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "settlements_from_user_id_fkey"
            columns: ["from_user_id"]
            isOneToOne: false
            referencedRelation: "v_user_open_balance"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "settlements_to_user_id_fkey"
            columns: ["to_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "settlements_to_user_id_fkey"
            columns: ["to_user_id"]
            isOneToOne: false
            referencedRelation: "v_expense_shares"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "settlements_to_user_id_fkey"
            columns: ["to_user_id"]
            isOneToOne: false
            referencedRelation: "v_user_open_balance"
            referencedColumns: ["user_id"]
          },
        ]
      }
      shopping_items: {
        Row: {
          added_by: string
          bought_at: string | null
          bought_by: string | null
          bought_via: string | null
          category: Database["public"]["Enums"]["shopping_category"]
          created_at: string
          id: string
          name: string
          note: string | null
          quantity: string | null
          receipt_check_id: string | null
          receipt_line: string | null
          updated_at: string
          urgency: Database["public"]["Enums"]["shopping_urgency"]
        }
        Insert: {
          added_by: string
          bought_at?: string | null
          bought_by?: string | null
          bought_via?: string | null
          category?: Database["public"]["Enums"]["shopping_category"]
          created_at?: string
          id?: string
          name: string
          note?: string | null
          quantity?: string | null
          receipt_check_id?: string | null
          receipt_line?: string | null
          updated_at?: string
          urgency?: Database["public"]["Enums"]["shopping_urgency"]
        }
        Update: {
          added_by?: string
          bought_at?: string | null
          bought_by?: string | null
          bought_via?: string | null
          category?: Database["public"]["Enums"]["shopping_category"]
          created_at?: string
          id?: string
          name?: string
          note?: string | null
          quantity?: string | null
          receipt_check_id?: string | null
          receipt_line?: string | null
          updated_at?: string
          urgency?: Database["public"]["Enums"]["shopping_urgency"]
        }
        Relationships: [
          {
            foreignKeyName: "shopping_items_added_by_fkey"
            columns: ["added_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shopping_items_added_by_fkey"
            columns: ["added_by"]
            isOneToOne: false
            referencedRelation: "v_expense_shares"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "shopping_items_added_by_fkey"
            columns: ["added_by"]
            isOneToOne: false
            referencedRelation: "v_user_open_balance"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "shopping_items_bought_by_fkey"
            columns: ["bought_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shopping_items_bought_by_fkey"
            columns: ["bought_by"]
            isOneToOne: false
            referencedRelation: "v_expense_shares"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "shopping_items_bought_by_fkey"
            columns: ["bought_by"]
            isOneToOne: false
            referencedRelation: "v_user_open_balance"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "shopping_items_receipt_check_id_fkey"
            columns: ["receipt_check_id"]
            isOneToOne: false
            referencedRelation: "shopping_receipt_checks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shopping_items_receipt_check_id_fkey"
            columns: ["receipt_check_id"]
            isOneToOne: false
            referencedRelation: "v_shopping_last_check"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shopping_items_receipt_check_id_fkey"
            columns: ["receipt_check_id"]
            isOneToOne: false
            referencedRelation: "v_shopping_missing_since_last_check"
            referencedColumns: ["check_id"]
          },
        ]
      }
      shopping_receipt_checks: {
        Row: {
          checked_at: string
          checked_by: string
          file_name: string
          id: string
          lines: Json
          matched_count: number
          mime_type: string
          receipt_date: string | null
          receipt_total: number | null
          size_bytes: number
          source: string
          storage_path: string
          store_name: string | null
        }
        Insert: {
          checked_at?: string
          checked_by: string
          file_name: string
          id?: string
          lines?: Json
          matched_count?: number
          mime_type: string
          receipt_date?: string | null
          receipt_total?: number | null
          size_bytes: number
          source: string
          storage_path: string
          store_name?: string | null
        }
        Update: {
          checked_at?: string
          checked_by?: string
          file_name?: string
          id?: string
          lines?: Json
          matched_count?: number
          mime_type?: string
          receipt_date?: string | null
          receipt_total?: number | null
          size_bytes?: number
          source?: string
          storage_path?: string
          store_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "shopping_receipt_checks_checked_by_fkey"
            columns: ["checked_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shopping_receipt_checks_checked_by_fkey"
            columns: ["checked_by"]
            isOneToOne: false
            referencedRelation: "v_expense_shares"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "shopping_receipt_checks_checked_by_fkey"
            columns: ["checked_by"]
            isOneToOne: false
            referencedRelation: "v_user_open_balance"
            referencedColumns: ["user_id"]
          },
        ]
      }
      subscription_charges: {
        Row: {
          charged_at: string | null
          created_at: string
          due_on: string
          expense_id: string | null
          id: string
          reminded_at: string | null
          subscription_id: string
        }
        Insert: {
          charged_at?: string | null
          created_at?: string
          due_on: string
          expense_id?: string | null
          id?: string
          reminded_at?: string | null
          subscription_id: string
        }
        Update: {
          charged_at?: string | null
          created_at?: string
          due_on?: string
          expense_id?: string | null
          id?: string
          reminded_at?: string | null
          subscription_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscription_charges_expense_id_fkey"
            columns: ["expense_id"]
            isOneToOne: false
            referencedRelation: "expenses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscription_charges_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_settings: {
        Row: {
          id: number
          notify_hour: number
          updated_at: string
        }
        Insert: {
          id?: number
          notify_hour?: number
          updated_at?: string
        }
        Update: {
          id?: number
          notify_hour?: number
          updated_at?: string
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          active: boolean
          amount: number
          category: Database["public"]["Enums"]["expense_category"]
          charge_day: number
          created_at: string
          created_by: string
          custom_other_share: number | null
          description: string
          id: string
          interval_months: number
          paid_by: string
          split_rule: Database["public"]["Enums"]["split_rule"]
          start_month: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          amount: number
          category?: Database["public"]["Enums"]["expense_category"]
          charge_day: number
          created_at?: string
          created_by: string
          custom_other_share?: number | null
          description: string
          id?: string
          interval_months?: number
          paid_by: string
          split_rule: Database["public"]["Enums"]["split_rule"]
          start_month: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          amount?: number
          category?: Database["public"]["Enums"]["expense_category"]
          charge_day?: number
          created_at?: string
          created_by?: string
          custom_other_share?: number | null
          description?: string
          id?: string
          interval_months?: number
          paid_by?: string
          split_rule?: Database["public"]["Enums"]["split_rule"]
          start_month?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscriptions_paid_by_fkey"
            columns: ["paid_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      telegram_messages: {
        Row: {
          chat_id: number
          content: string
          created_at: string
          id: number
          role: string
          sender_name: string | null
          update_id: number | null
        }
        Insert: {
          chat_id: number
          content: string
          created_at?: string
          id?: never
          role: string
          sender_name?: string | null
          update_id?: number | null
        }
        Update: {
          chat_id?: number
          content?: string
          created_at?: string
          id?: never
          role?: string
          sender_name?: string | null
          update_id?: number | null
        }
        Relationships: []
      }
    }
    Views: {
      v_chore_balance: {
        Row: {
          display_name: string | null
          net_before_today: number | null
          net_position: number | null
          net_today: number | null
          tasks_to_parity: number | null
          today_bonus: number | null
          today_capacity: number | null
          today_count: number | null
          user_id: string | null
          works_from_home: boolean | null
        }
        Relationships: []
      }
      v_expense_shares: {
        Row: {
          expense_amount: number | null
          expense_date: string | null
          expense_id: string | null
          in_balance: boolean | null
          paid_by: string | null
          settlement_id: string | null
          user_id: string | null
          user_share: number | null
        }
        Relationships: [
          {
            foreignKeyName: "expenses_paid_by_fkey"
            columns: ["paid_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_paid_by_fkey"
            columns: ["paid_by"]
            isOneToOne: false
            referencedRelation: "v_expense_shares"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "expenses_paid_by_fkey"
            columns: ["paid_by"]
            isOneToOne: false
            referencedRelation: "v_user_open_balance"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "expenses_settlement_id_fkey"
            columns: ["settlement_id"]
            isOneToOne: false
            referencedRelation: "settlements"
            referencedColumns: ["id"]
          },
        ]
      }
      v_shopping_last_check: {
        Row: {
          checked_at: string | null
          checked_by: string | null
          checked_by_name: string | null
          file_name: string | null
          id: string | null
          matched_count: number | null
          receipt_date: string | null
          receipt_total: number | null
          source: string | null
          storage_path: string | null
          store_name: string | null
        }
        Relationships: [
          {
            foreignKeyName: "shopping_receipt_checks_checked_by_fkey"
            columns: ["checked_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shopping_receipt_checks_checked_by_fkey"
            columns: ["checked_by"]
            isOneToOne: false
            referencedRelation: "v_expense_shares"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "shopping_receipt_checks_checked_by_fkey"
            columns: ["checked_by"]
            isOneToOne: false
            referencedRelation: "v_user_open_balance"
            referencedColumns: ["user_id"]
          },
        ]
      }
      v_shopping_missing_since_last_check: {
        Row: {
          category: Database["public"]["Enums"]["shopping_category"] | null
          check_checked_at: string | null
          check_id: string | null
          check_store_name: string | null
          created_at: string | null
          id: string | null
          name: string | null
          note: string | null
          quantity: string | null
          urgency: Database["public"]["Enums"]["shopping_urgency"] | null
        }
        Relationships: []
      }
      v_user_open_balance: {
        Row: {
          display_name: string | null
          higher_income: boolean | null
          net_position: number | null
          total_anticipated: number | null
          total_owed: number | null
          user_id: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      accept_chore_hint: { Args: { p_hint_id: string }; Returns: string }
      anticipate_subscription_charge: {
        Args: {
          p_due_on: string
          p_expense_date: string
          p_subscription_id: string
        }
        Returns: string
      }
      chore_bonus: {
        Args: { p_day: string; p_works_from_home: boolean }
        Returns: number
      }
      chore_today: { Args: never; Returns: string }
      is_authorized_user: { Args: never; Returns: boolean }
      register_receipt_check: {
        Args: {
          p_checked_by?: string
          p_file_name: string
          p_item_ids?: string[]
          p_lines?: Json
          p_mime_type: string
          p_receipt_date?: string
          p_receipt_total?: number
          p_size_bytes: number
          p_source: string
          p_storage_path: string
          p_store_name?: string
        }
        Returns: string
      }
      register_settlement: {
        Args: { p_expense_ids?: string[]; p_notes?: string }
        Returns: string
      }
    }
    Enums: {
      expense_category:
        | "affitto"
        | "bolletta"
        | "spesa_alimentare"
        | "ristorazione"
        | "abbonamento"
        | "casa_arredo"
        | "trasporti"
        | "viaggi"
        | "altro"
      split_rule: "fifty_fifty" | "sixty_forty" | "custom" | "full_other"
      shopping_category:
        | "cibo"
        | "bevande"
        | "cura_casa"
        | "igiene_persona"
        | "farmacia"
        | "casalinghi"
        | "altro"
      shopping_urgency: "bassa" | "media" | "alta"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      expense_category: [
        "affitto",
        "bolletta",
        "spesa_alimentare",
        "ristorazione",
        "abbonamento",
        "casa_arredo",
        "trasporti",
        "viaggi",
        "altro",
      ],
      split_rule: ["fifty_fifty", "sixty_forty", "custom", "full_other"],
      shopping_category: [
        "cibo",
        "bevande",
        "cura_casa",
        "igiene_persona",
        "farmacia",
        "casalinghi",
        "altro",
      ],
      shopping_urgency: ["bassa", "media", "alta"],
    },
  },
} as const
