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
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      bug_reports: {
        Row: {
          created_at: string
          error_content: string
          error_explanation: string
          id: string
          report_code: string
          reporter_email: string
          reporter_name: string
          resolved_at: string | null
          screenshot_url: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_content: string
          error_explanation: string
          id?: string
          report_code: string
          reporter_email: string
          reporter_name: string
          resolved_at?: string | null
          screenshot_url?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          error_content?: string
          error_explanation?: string
          id?: string
          report_code?: string
          reporter_email?: string
          reporter_name?: string
          resolved_at?: string | null
          screenshot_url?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      club_funds: {
        Row: {
          amount: number
          created_at: string
          created_by: string | null
          description: string | null
          email_notifications_enabled: boolean
          id: string
          is_active: boolean
          last_reminder_sent_at: string | null
          name: string
          notify_all_on_create: boolean
          send_payment_reminders: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          created_by?: string | null
          description?: string | null
          email_notifications_enabled?: boolean
          id?: string
          is_active?: boolean
          last_reminder_sent_at?: string | null
          name: string
          notify_all_on_create?: boolean
          send_payment_reminders?: boolean
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string | null
          description?: string | null
          email_notifications_enabled?: boolean
          id?: string
          is_active?: boolean
          last_reminder_sent_at?: string | null
          name?: string
          notify_all_on_create?: boolean
          send_payment_reminders?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "club_funds_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      discord_bot_data: {
        Row: {
          created_at: string
          data: NonNullable<Json>
          data_type: string
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data?: NonNullable<Json>
          data_type: string
          id?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          data?: NonNullable<Json>
          data_type?: string
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      discord_links: {
        Row: {
          created_at: string
          discord_user_id: string
          discord_username: string | null
          id: string
          linked_at: string | null
          login_state: string | null
          login_state_expires_at: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          discord_user_id: string
          discord_username?: string | null
          id?: string
          linked_at?: string | null
          login_state?: string | null
          login_state_expires_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          discord_user_id?: string
          discord_username?: string | null
          id?: string
          linked_at?: string | null
          login_state?: string | null
          login_state_expires_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      donations: {
        Row: {
          amount: number
          created_at: string
          expires_at: string
          id: string
          paid_at: string | null
          status: string
          transaction_code: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          expires_at: string
          id?: string
          paid_at?: string | null
          status?: string
          transaction_code?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          expires_at?: string
          id?: string
          paid_at?: string | null
          status?: string
          transaction_code?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      email_send_log: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          message_id: string | null
          metadata: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email?: string
          status?: string
          template_name?: string
        }
        Relationships: []
      }
      email_send_state: {
        Row: {
          auth_email_ttl_minutes: number
          batch_size: number
          id: number
          retry_after_until: string | null
          send_delay_ms: number
          transactional_email_ttl_minutes: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Update: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Relationships: []
      }
      email_unsubscribe_tokens: {
        Row: {
          created_at: string
          email: string
          id: string
          token: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          token: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          token?: string
          used_at?: string | null
        }
        Relationships: []
      }
      event_registrations: {
        Row: {
          created_at: string
          event_id: string
          id: string
          kiosk_device_id: string | null
          payment_method: string | null
          payment_status: string
          quantity: number
          tenant_id: string | null
          total_amount: number
          transaction_code: string | null
          updated_at: string
          user_email: string
          user_id: string | null
          user_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_id: string
          id?: string
          kiosk_device_id?: string | null
          payment_method?: string | null
          payment_status?: string
          quantity?: number
          tenant_id?: string | null
          total_amount: number
          transaction_code?: string | null
          updated_at?: string
          user_email: string
          user_id?: string | null
          user_name: string
        }
        Update: {
          created_at?: string
          event_id?: string
          id?: string
          kiosk_device_id?: string | null
          payment_method?: string | null
          payment_status?: string
          quantity?: number
          tenant_id?: string | null
          total_amount?: number
          transaction_code?: string | null
          updated_at?: string
          user_email?: string
          user_id?: string | null
          user_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_registrations_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_registrations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      event_ticket_tiers: {
        Row: {
          background_color: string | null
          created_at: string
          event_id: string
          id: string
          name: string
          sort_order: number
          tenant_id: string | null
          ticket_template_url: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          background_color?: string | null
          created_at?: string
          event_id: string
          id?: string
          name: string
          sort_order?: number
          tenant_id?: string | null
          ticket_template_url?: string | null
          updated_at?: string
        }
        Update: {
          background_color?: string | null
          created_at?: string
          event_id?: string
          id?: string
          name?: string
          sort_order?: number
          tenant_id?: string | null
          ticket_template_url?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_ticket_tiers_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_ticket_tiers_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          code_position: Json | null
          created_at: string
          created_by: string | null
          description: string | null
          event_date: string
          fpt_paid_ticket_price: number | null
          fpt_paid_ticket_quota: number | null
          fpt_ticket_quota: number | null
          id: string
          is_unlimited_tickets: boolean
          kiosk_allow_cash: boolean
          kiosk_allow_sepay: boolean
          kiosk_enabled: boolean
          kiosk_password_hash: string | null
          kiosk_price: number | null
          kiosk_ticket_background_color: string | null
          kiosk_ticket_template_url: string | null
          location: string | null
          max_participants: number | null
          online_payment_enabled: boolean
          qr_position: Json | null
          status: string
          template_setup_mode: string | null
          template_styles: Json | null
          tenant_id: string | null
          thumbnail_url: string | null
          ticket_code_marker_color: string | null
          ticket_price: number | null
          ticket_qr_marker_color: string | null
          ticket_sale_end: string | null
          ticket_sale_start: string | null
          ticket_template_url: string | null
          ticket_type: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code_position?: Json | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          event_date: string
          fpt_paid_ticket_price?: number | null
          fpt_paid_ticket_quota?: number | null
          fpt_ticket_quota?: number | null
          id?: string
          is_unlimited_tickets?: boolean
          kiosk_allow_cash?: boolean
          kiosk_allow_sepay?: boolean
          kiosk_enabled?: boolean
          kiosk_password_hash?: string | null
          kiosk_price?: number | null
          kiosk_ticket_background_color?: string | null
          kiosk_ticket_template_url?: string | null
          location?: string | null
          max_participants?: number | null
          online_payment_enabled?: boolean
          qr_position?: Json | null
          status?: string
          template_setup_mode?: string | null
          template_styles?: Json | null
          tenant_id?: string | null
          thumbnail_url?: string | null
          ticket_code_marker_color?: string | null
          ticket_price?: number | null
          ticket_qr_marker_color?: string | null
          ticket_sale_end?: string | null
          ticket_sale_start?: string | null
          ticket_template_url?: string | null
          ticket_type?: string
          title: string
          updated_at?: string
        }
        Update: {
          code_position?: Json | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          event_date?: string
          fpt_paid_ticket_price?: number | null
          fpt_paid_ticket_quota?: number | null
          fpt_ticket_quota?: number | null
          id?: string
          is_unlimited_tickets?: boolean
          kiosk_allow_cash?: boolean
          kiosk_allow_sepay?: boolean
          kiosk_enabled?: boolean
          kiosk_password_hash?: string | null
          kiosk_price?: number | null
          kiosk_ticket_background_color?: string | null
          kiosk_ticket_template_url?: string | null
          location?: string | null
          max_participants?: number | null
          online_payment_enabled?: boolean
          qr_position?: Json | null
          status?: string
          template_setup_mode?: string | null
          template_styles?: Json | null
          tenant_id?: string | null
          thumbnail_url?: string | null
          ticket_code_marker_color?: string | null
          ticket_price?: number | null
          ticket_qr_marker_color?: string | null
          ticket_sale_end?: string | null
          ticket_sale_start?: string | null
          ticket_template_url?: string | null
          ticket_type?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "events_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      fpt_student_registrations: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          class_name: string
          created_at: string
          email: string
          event_id: string
          event_registration_id: string | null
          id: string
          khoa: string
          mssv: string
          payment_link_last_sent_at: string | null
          payment_link_sent_count: number
          payment_token: string | null
          reject_reason: string | null
          status: string
          student_doc_url: string | null
          student_name: string
          tenant_id: string | null
          ticket_type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          class_name: string
          created_at?: string
          email: string
          event_id: string
          event_registration_id?: string | null
          id?: string
          khoa: string
          mssv: string
          payment_link_last_sent_at?: string | null
          payment_link_sent_count?: number
          payment_token?: string | null
          reject_reason?: string | null
          status?: string
          student_doc_url?: string | null
          student_name: string
          tenant_id?: string | null
          ticket_type?: string
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          class_name?: string
          created_at?: string
          email?: string
          event_id?: string
          event_registration_id?: string | null
          id?: string
          khoa?: string
          mssv?: string
          payment_link_last_sent_at?: string | null
          payment_link_sent_count?: number
          payment_token?: string | null
          reject_reason?: string | null
          status?: string
          student_doc_url?: string | null
          student_name?: string
          tenant_id?: string | null
          ticket_type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fpt_student_registrations_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fpt_student_registrations_event_registration_id_fkey"
            columns: ["event_registration_id"]
            isOneToOne: false
            referencedRelation: "event_registrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fpt_student_registrations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      friendships: {
        Row: {
          addressee_id: string
          created_at: string
          id: string
          requester_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          addressee_id: string
          created_at?: string
          id?: string
          requester_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          addressee_id?: string
          created_at?: string
          id?: string
          requester_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      fund_payments: {
        Row: {
          amount: number
          created_at: string
          expires_at: string
          fund_id: string
          id: string
          status: string
          transaction_code: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          expires_at: string
          fund_id: string
          id?: string
          status?: string
          transaction_code: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          expires_at?: string
          fund_id?: string
          id?: string
          status?: string
          transaction_code?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fund_payments_fund_id_fkey"
            columns: ["fund_id"]
            isOneToOne: false
            referencedRelation: "club_funds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fund_payments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      google_sheets: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          name: string
          sheet_id: string
          shopping_mode_config: Json | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          sheet_id: string
          shopping_mode_config?: Json | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          sheet_id?: string
          shopping_mode_config?: Json | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "google_sheets_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      kiosk_sessions: {
        Row: {
          created_at: string
          device_id: string
          device_info: string | null
          event_id: string
          id: string
          ip_address: string | null
          is_active: boolean
          last_heartbeat: string
          tenant_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          device_id: string
          device_info?: string | null
          event_id: string
          id?: string
          ip_address?: string | null
          is_active?: boolean
          last_heartbeat?: string
          tenant_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          device_id?: string
          device_info?: string | null
          event_id?: string
          id?: string
          ip_address?: string | null
          is_active?: boolean
          last_heartbeat?: string
          tenant_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "kiosk_sessions_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kiosk_sessions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      members: {
        Row: {
          created_at: string
          department: Database["public"]["Enums"]["department_type"]
          email: string | null
          id: string
          khoa: string | null
          mssv: string
          name: string
          phone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          department: Database["public"]["Enums"]["department_type"]
          email?: string | null
          id?: string
          khoa?: string | null
          mssv: string
          name: string
          phone?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          department?: Database["public"]["Enums"]["department_type"]
          email?: string | null
          id?: string
          khoa?: string | null
          mssv?: string
          name?: string
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          content: string
          created_at: string
          created_by: string | null
          id: string
          read: boolean
          read_at: string | null
          recipient_department:
            | Database["public"]["Enums"]["department_type"]
            | null
          recipient_type: Database["public"]["Enums"]["recipient_type"]
          recipient_user_id: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          created_by?: string | null
          id?: string
          read?: boolean
          read_at?: string | null
          recipient_department?:
            | Database["public"]["Enums"]["department_type"]
            | null
          recipient_type: Database["public"]["Enums"]["recipient_type"]
          recipient_user_id?: string | null
          title: string
        }
        Update: {
          content?: string
          created_at?: string
          created_by?: string | null
          id?: string
          read?: boolean
          read_at?: string | null
          recipient_department?:
            | Database["public"]["Enums"]["department_type"]
            | null
          recipient_type?: Database["public"]["Enums"]["recipient_type"]
          recipient_user_id?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_recipient_user_id_fkey"
            columns: ["recipient_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      password_reset_requests: {
        Row: {
          created_at: string
          handled_at: string | null
          handled_by: string | null
          id: string
          status: string
          updated_at: string
          user_email: string
          user_id: string
          user_name: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          handled_at?: string | null
          handled_by?: string | null
          id?: string
          status?: string
          updated_at?: string
          user_email: string
          user_id: string
          user_name?: string | null
        }
        Update: {
          created_at?: string
          handled_at?: string | null
          handled_by?: string | null
          id?: string
          status?: string
          updated_at?: string
          user_email?: string
          user_id?: string
          user_name?: string | null
        }
        Relationships: []
      }
      playlist_tracks: {
        Row: {
          added_at: string
          artist: string | null
          duration: string | null
          id: string
          playlist_id: string
          sort_order: number
          thumbnail_url: string | null
          title: string
          user_id: string
          video_id: string
        }
        ComputedFields: never
        Insert: {
          added_at?: string
          artist?: string | null
          duration?: string | null
          id?: string
          playlist_id: string
          sort_order?: number
          thumbnail_url?: string | null
          title: string
          user_id: string
          video_id: string
        }
        Update: {
          added_at?: string
          artist?: string | null
          duration?: string | null
          id?: string
          playlist_id?: string
          sort_order?: number
          thumbnail_url?: string | null
          title?: string
          user_id?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "playlist_tracks_playlist_id_fkey"
            columns: ["playlist_id"]
            isOneToOne: false
            referencedRelation: "user_playlists"
            referencedColumns: ["id"]
          },
        ]
      }
      polaroid_fraud_logs: {
        Row: {
          created_at: string
          details: Json | null
          device_id: string | null
          id: string
          ip_address: string | null
          item_id: string | null
          log_type: string
          post_id: string | null
          user_ids: string[]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: Json | null
          device_id?: string | null
          id?: string
          ip_address?: string | null
          item_id?: string | null
          log_type: string
          post_id?: string | null
          user_ids?: string[]
        }
        Update: {
          created_at?: string
          details?: Json | null
          device_id?: string | null
          id?: string
          ip_address?: string | null
          item_id?: string | null
          log_type?: string
          post_id?: string | null
          user_ids?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "polaroid_fraud_logs_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "polaroid_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "polaroid_fraud_logs_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "space_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      polaroid_item_comments: {
        Row: {
          content: string
          created_at: string
          device_id: string | null
          id: string
          ip_address: string | null
          item_id: string
          parent_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          device_id?: string | null
          id?: string
          ip_address?: string | null
          item_id: string
          parent_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          device_id?: string | null
          id?: string
          ip_address?: string | null
          item_id?: string
          parent_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "polaroid_item_comments_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "polaroid_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "polaroid_item_comments_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "polaroid_item_comments"
            referencedColumns: ["id"]
          },
        ]
      }
      polaroid_item_likes: {
        Row: {
          created_at: string
          device_id: string | null
          fake_name: string | null
          id: string
          ip_address: string | null
          item_id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          device_id?: string | null
          fake_name?: string | null
          id?: string
          ip_address?: string | null
          item_id: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          device_id?: string | null
          fake_name?: string | null
          id?: string
          ip_address?: string | null
          item_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "polaroid_item_likes_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "polaroid_items"
            referencedColumns: ["id"]
          },
        ]
      }
      polaroid_item_reposts: {
        Row: {
          created_at: string
          device_id: string | null
          id: string
          ip_address: string | null
          item_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          device_id?: string | null
          id?: string
          ip_address?: string | null
          item_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          device_id?: string | null
          id?: string
          ip_address?: string | null
          item_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "polaroid_item_reposts_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "polaroid_items"
            referencedColumns: ["id"]
          },
        ]
      }
      polaroid_item_shares: {
        Row: {
          created_at: string
          device_id: string | null
          id: string
          ip_address: string | null
          item_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          device_id?: string | null
          id?: string
          ip_address?: string | null
          item_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          device_id?: string | null
          id?: string
          ip_address?: string | null
          item_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "polaroid_item_shares_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "polaroid_items"
            referencedColumns: ["id"]
          },
        ]
      }
      polaroid_items: {
        Row: {
          caption: string | null
          created_at: string
          display_order: number
          id: string
          image_url: string
          post_id: string
        }
        ComputedFields: never
        Insert: {
          caption?: string | null
          created_at?: string
          display_order?: number
          id?: string
          image_url: string
          post_id: string
        }
        Update: {
          caption?: string | null
          created_at?: string
          display_order?: number
          id?: string
          image_url?: string
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "polaroid_items_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "space_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_frame: string | null
          avatar_url: string | null
          bio: string | null
          created_at: string
          date_of_birth: string | null
          education: string | null
          email: string
          full_name: string | null
          gender: string | null
          hometown: string | null
          id: string
          relationship_status: string | null
          updated_at: string
          workplace: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_frame?: string | null
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          date_of_birth?: string | null
          education?: string | null
          email: string
          full_name?: string | null
          gender?: string | null
          hometown?: string | null
          id: string
          relationship_status?: string | null
          updated_at?: string
          workplace?: string | null
        }
        Update: {
          avatar_frame?: string | null
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          date_of_birth?: string | null
          education?: string | null
          email?: string
          full_name?: string | null
          gender?: string | null
          hometown?: string | null
          id?: string
          relationship_status?: string | null
          updated_at?: string
          workplace?: string | null
        }
        Relationships: []
      }
      quiz_attempt_answers: {
        Row: {
          answered_at: string
          attempt_id: string
          id: string
          is_correct: boolean
          points_awarded: number
          question_id: string
          selected_answer: Json | null
        }
        ComputedFields: never
        Insert: {
          answered_at?: string
          attempt_id: string
          id?: string
          is_correct?: boolean
          points_awarded?: number
          question_id: string
          selected_answer?: Json | null
        }
        Update: {
          answered_at?: string
          attempt_id?: string
          id?: string
          is_correct?: boolean
          points_awarded?: number
          question_id?: string
          selected_answer?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "quiz_attempt_answers_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: false
            referencedRelation: "quiz_attempts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quiz_attempt_answers_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "quiz_questions"
            referencedColumns: ["id"]
          },
        ]
      }
      quiz_attempts: {
        Row: {
          correct_count: number
          created_at: string
          duration_seconds: number | null
          id: string
          ip_address: string | null
          question_snapshot: NonNullable<Json>
          quiz_id: string
          reward_granted: boolean
          score: number
          started_at: string
          status: Database["public"]["Enums"]["quiz_attempt_status"]
          submitted_at: string | null
          total_count: number
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          correct_count?: number
          created_at?: string
          duration_seconds?: number | null
          id?: string
          ip_address?: string | null
          question_snapshot?: NonNullable<Json>
          quiz_id: string
          reward_granted?: boolean
          score?: number
          started_at?: string
          status?: Database["public"]["Enums"]["quiz_attempt_status"]
          submitted_at?: string | null
          total_count?: number
          user_agent?: string | null
          user_id: string
        }
        Update: {
          correct_count?: number
          created_at?: string
          duration_seconds?: number | null
          id?: string
          ip_address?: string | null
          question_snapshot?: NonNullable<Json>
          quiz_id?: string
          reward_granted?: boolean
          score?: number
          started_at?: string
          status?: Database["public"]["Enums"]["quiz_attempt_status"]
          submitted_at?: string | null
          total_count?: number
          user_agent?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quiz_attempts_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
        ]
      }
      quiz_questions: {
        Row: {
          category: string | null
          choices: NonNullable<Json>
          correct_answer: NonNullable<Json>
          created_at: string
          difficulty: Database["public"]["Enums"]["quiz_difficulty"]
          display_order: number
          explanation: string | null
          id: string
          is_active: boolean
          points: number
          question: string
          question_type: Database["public"]["Enums"]["quiz_question_type"]
          quiz_id: string
          source_note: string | null
          tags: Json | null
          time_limit: number
          topic: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          choices?: NonNullable<Json>
          correct_answer: NonNullable<Json>
          created_at?: string
          difficulty?: Database["public"]["Enums"]["quiz_difficulty"]
          display_order?: number
          explanation?: string | null
          id?: string
          is_active?: boolean
          points?: number
          question: string
          question_type?: Database["public"]["Enums"]["quiz_question_type"]
          quiz_id: string
          source_note?: string | null
          tags?: Json | null
          time_limit?: number
          topic?: string | null
          updated_at?: string
        }
        Update: {
          category?: string | null
          choices?: NonNullable<Json>
          correct_answer?: NonNullable<Json>
          created_at?: string
          difficulty?: Database["public"]["Enums"]["quiz_difficulty"]
          display_order?: number
          explanation?: string | null
          id?: string
          is_active?: boolean
          points?: number
          question?: string
          question_type?: Database["public"]["Enums"]["quiz_question_type"]
          quiz_id?: string
          source_note?: string | null
          tags?: Json | null
          time_limit?: number
          topic?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "quiz_questions_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
        ]
      }
      quiz_rewards: {
        Row: {
          created_at: string
          description: string | null
          display_order: number
          first_time_only: boolean
          granted_count: number
          icon_url: string | null
          id: string
          is_active: boolean
          metadata: Json | null
          min_score_required: number
          name: string
          quiz_id: string
          rank_position: number | null
          reward_type: Database["public"]["Enums"]["quiz_reward_type"]
          total_stock: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          display_order?: number
          first_time_only?: boolean
          granted_count?: number
          icon_url?: string | null
          id?: string
          is_active?: boolean
          metadata?: Json | null
          min_score_required?: number
          name: string
          quiz_id: string
          rank_position?: number | null
          reward_type: Database["public"]["Enums"]["quiz_reward_type"]
          total_stock?: number | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          display_order?: number
          first_time_only?: boolean
          granted_count?: number
          icon_url?: string | null
          id?: string
          is_active?: boolean
          metadata?: Json | null
          min_score_required?: number
          name?: string
          quiz_id?: string
          rank_position?: number | null
          reward_type?: Database["public"]["Enums"]["quiz_reward_type"]
          total_stock?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "quiz_rewards_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
        ]
      }
      quizzes: {
        Row: {
          cover_image: string | null
          created_at: string
          created_by: string | null
          description: string | null
          end_at: string | null
          id: string
          max_attempts_per_day: number
          passing_score: number
          show_review_after_submit: boolean
          shuffle_choices: boolean
          shuffle_questions: boolean
          slug: string
          start_at: string | null
          status: Database["public"]["Enums"]["quiz_status"]
          timer_mode: Database["public"]["Enums"]["quiz_timer_mode"]
          title: string
          total_questions: number
          updated_at: string
          whole_quiz_time_seconds: number | null
        }
        ComputedFields: never
        Insert: {
          cover_image?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          end_at?: string | null
          id?: string
          max_attempts_per_day?: number
          passing_score?: number
          show_review_after_submit?: boolean
          shuffle_choices?: boolean
          shuffle_questions?: boolean
          slug: string
          start_at?: string | null
          status?: Database["public"]["Enums"]["quiz_status"]
          timer_mode?: Database["public"]["Enums"]["quiz_timer_mode"]
          title: string
          total_questions?: number
          updated_at?: string
          whole_quiz_time_seconds?: number | null
        }
        Update: {
          cover_image?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          end_at?: string | null
          id?: string
          max_attempts_per_day?: number
          passing_score?: number
          show_review_after_submit?: boolean
          shuffle_choices?: boolean
          shuffle_questions?: boolean
          slug?: string
          start_at?: string | null
          status?: Database["public"]["Enums"]["quiz_status"]
          timer_mode?: Database["public"]["Enums"]["quiz_timer_mode"]
          title?: string
          total_questions?: number
          updated_at?: string
          whole_quiz_time_seconds?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "quizzes_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      registration_codes: {
        Row: {
          code: string
          code_hash: string
          created_at: string
          created_by: string | null
          expires_at: string
          id: string
          is_active: boolean
        }
        ComputedFields: never
        Insert: {
          code: string
          code_hash: string
          created_at?: string
          created_by?: string | null
          expires_at: string
          id?: string
          is_active?: boolean
        }
        Update: {
          code?: string
          code_hash?: string
          created_at?: string
          created_by?: string | null
          expires_at?: string
          id?: string
          is_active?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "registration_codes_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      registration_requests: {
        Row: {
          created_at: string
          department: Database["public"]["Enums"]["department_type"]
          email: string
          full_name: string
          handled_at: string | null
          handled_by: string | null
          id: string
          mssv: string
          password_hash: string
          phone: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          department: Database["public"]["Enums"]["department_type"]
          email: string
          full_name: string
          handled_at?: string | null
          handled_by?: string | null
          id?: string
          mssv: string
          password_hash: string
          phone?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          department?: Database["public"]["Enums"]["department_type"]
          email?: string
          full_name?: string
          handled_at?: string | null
          handled_by?: string | null
          id?: string
          mssv?: string
          password_hash?: string
          phone?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      saucenao_usage_log: {
        Row: {
          created_at: string
          id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          user_id?: string | null
        }
        Relationships: []
      }
      space_banned_users: {
        Row: {
          banned_by: string | null
          banned_until: string | null
          created_at: string
          id: string
          reason: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          banned_by?: string | null
          banned_until?: string | null
          created_at?: string
          id?: string
          reason?: string | null
          user_id: string
        }
        Update: {
          banned_by?: string | null
          banned_until?: string | null
          created_at?: string
          id?: string
          reason?: string | null
          user_id?: string
        }
        Relationships: []
      }
      space_chat_settings: {
        Row: {
          friend_id: string
          id: string
          nickname_for_friend: string | null
          nickname_for_user: string | null
          quick_emoji: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          friend_id: string
          id?: string
          nickname_for_friend?: string | null
          nickname_for_user?: string | null
          quick_emoji?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          friend_id?: string
          id?: string
          nickname_for_friend?: string | null
          nickname_for_user?: string | null
          quick_emoji?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      space_comment_likes: {
        Row: {
          comment_id: string
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comment_id: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          comment_id?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "space_comment_likes_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "space_comments"
            referencedColumns: ["id"]
          },
        ]
      }
      space_comment_reports: {
        Row: {
          comment_id: string
          created_at: string
          details: string | null
          handled_at: string | null
          handled_by: string | null
          id: string
          reason: string
          reporter_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          comment_id: string
          created_at?: string
          details?: string | null
          handled_at?: string | null
          handled_by?: string | null
          id?: string
          reason: string
          reporter_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          comment_id?: string
          created_at?: string
          details?: string | null
          handled_at?: string | null
          handled_by?: string | null
          id?: string
          reason?: string
          reporter_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "space_comment_reports_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "space_comments"
            referencedColumns: ["id"]
          },
        ]
      }
      space_comments: {
        Row: {
          content: string
          created_at: string
          id: string
          is_deleted: boolean
          is_edited: boolean
          parent_id: string | null
          post_id: string | null
          repost_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          is_deleted?: boolean
          is_edited?: boolean
          parent_id?: string | null
          post_id?: string | null
          repost_id?: string | null
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          is_deleted?: boolean
          is_edited?: boolean
          parent_id?: string | null
          post_id?: string | null
          repost_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "space_comments_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "space_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "space_comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "space_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "space_comments_repost_id_fkey"
            columns: ["repost_id"]
            isOneToOne: false
            referencedRelation: "space_reposts"
            referencedColumns: ["id"]
          },
        ]
      }
      space_likes: {
        Row: {
          created_at: string
          id: string
          post_id: string | null
          repost_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          post_id?: string | null
          repost_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          post_id?: string | null
          repost_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "space_likes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "space_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "space_likes_repost_id_fkey"
            columns: ["repost_id"]
            isOneToOne: false
            referencedRelation: "space_reposts"
            referencedColumns: ["id"]
          },
        ]
      }
      space_message_reactions: {
        Row: {
          created_at: string
          emoji: string
          id: string
          message_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          emoji: string
          id?: string
          message_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          emoji?: string
          id?: string
          message_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "space_message_reactions_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "space_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      space_messages: {
        Row: {
          content: string
          created_at: string
          id: string
          is_read: boolean
          media_urls: string[] | null
          receiver_id: string
          reply_to_id: string | null
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          is_read?: boolean
          media_urls?: string[] | null
          receiver_id: string
          reply_to_id?: string | null
          sender_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          is_read?: boolean
          media_urls?: string[] | null
          receiver_id?: string
          reply_to_id?: string | null
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "space_messages_reply_to_id_fkey"
            columns: ["reply_to_id"]
            isOneToOne: false
            referencedRelation: "space_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      space_moderators: {
        Row: {
          assigned_by: string | null
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_by?: string | null
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          assigned_by?: string | null
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "space_moderators_assigned_by_fkey"
            columns: ["assigned_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "space_moderators_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      space_notifications: {
        Row: {
          actor_id: string | null
          content: string
          created_at: string
          id: string
          is_read: boolean
          reference_id: string | null
          title: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          content: string
          created_at?: string
          id?: string
          is_read?: boolean
          reference_id?: string | null
          title: string
          type?: string
          user_id: string
        }
        Update: {
          actor_id?: string | null
          content?: string
          created_at?: string
          id?: string
          is_read?: boolean
          reference_id?: string | null
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      space_post_bans: {
        Row: {
          banned_by: string | null
          banned_until: string | null
          created_at: string
          id: string
          is_active: boolean
          reason: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          banned_by?: string | null
          banned_until?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          reason: string
          user_id: string
        }
        Update: {
          banned_by?: string | null
          banned_until?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          reason?: string
          user_id?: string
        }
        Relationships: []
      }
      space_post_tags: {
        Row: {
          created_at: string
          id: string
          post_id: string
          tagged_user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          post_id: string
          tagged_user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          post_id?: string
          tagged_user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "space_post_tags_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "space_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      space_posts: {
        Row: {
          content: string | null
          created_at: string
          id: string
          image_url: string | null
          is_ai_content: boolean
          is_pinned: boolean
          is_polaroid: boolean
          is_sensitive: boolean
          media_urls: string[] | null
          pinned_at: string | null
          tags: string[] | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content?: string | null
          created_at?: string
          id?: string
          image_url?: string | null
          is_ai_content?: boolean
          is_pinned?: boolean
          is_polaroid?: boolean
          is_sensitive?: boolean
          media_urls?: string[] | null
          pinned_at?: string | null
          tags?: string[] | null
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: string | null
          created_at?: string
          id?: string
          image_url?: string | null
          is_ai_content?: boolean
          is_pinned?: boolean
          is_polaroid?: boolean
          is_sensitive?: boolean
          media_urls?: string[] | null
          pinned_at?: string | null
          tags?: string[] | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      space_reports: {
        Row: {
          created_at: string
          details: string | null
          handled_at: string | null
          handled_by: string | null
          id: string
          post_id: string
          reason: string
          reporter_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: string | null
          handled_at?: string | null
          handled_by?: string | null
          id?: string
          post_id: string
          reason: string
          reporter_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          details?: string | null
          handled_at?: string | null
          handled_by?: string | null
          id?: string
          post_id?: string
          reason?: string
          reporter_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "space_reports_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "space_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      space_reposts: {
        Row: {
          caption: string | null
          created_at: string
          id: string
          original_post_id: string
          polaroid_item_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          caption?: string | null
          created_at?: string
          id?: string
          original_post_id: string
          polaroid_item_id?: string | null
          user_id: string
        }
        Update: {
          caption?: string | null
          created_at?: string
          id?: string
          original_post_id?: string
          polaroid_item_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "space_reposts_original_post_id_fkey"
            columns: ["original_post_id"]
            isOneToOne: false
            referencedRelation: "space_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "space_reposts_polaroid_item_id_fkey"
            columns: ["polaroid_item_id"]
            isOneToOne: false
            referencedRelation: "polaroid_items"
            referencedColumns: ["id"]
          },
        ]
      }
      space_vouchers: {
        Row: {
          code: string
          created_at: string
          discount_amount: number
          event_id: string
          expires_at: string | null
          id: string
          is_used: boolean
          used_at: string | null
          used_for_registration_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          discount_amount?: number
          event_id: string
          expires_at?: string | null
          id?: string
          is_used?: boolean
          used_at?: string | null
          used_for_registration_id?: string | null
          user_id: string
        }
        Update: {
          code?: string
          created_at?: string
          discount_amount?: number
          event_id?: string
          expires_at?: string | null
          id?: string
          is_used?: boolean
          used_at?: string | null
          used_for_registration_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      speaker_payments: {
        Row: {
          amount: number
          confirmed_at: string | null
          created_at: string
          expires_at: string
          id: string
          speaker_id: string
          status: string
          transaction_code: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          confirmed_at?: string | null
          created_at?: string
          expires_at: string
          id?: string
          speaker_id: string
          status?: string
          transaction_code: string
          updated_at?: string
        }
        Update: {
          amount?: number
          confirmed_at?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          speaker_id?: string
          status?: string
          transaction_code?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "speaker_payments_speaker_id_fkey"
            columns: ["speaker_id"]
            isOneToOne: false
            referencedRelation: "speakers"
            referencedColumns: ["id"]
          },
        ]
      }
      speakers: {
        Row: {
          banner_url: string | null
          created_at: string
          created_by: string | null
          id: string
          is_active: boolean
          name: string
          password_hash: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          banner_url?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          name: string
          password_hash: string
          updated_at?: string
        }
        Update: {
          banner_url?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          name?: string
          password_hash?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "speakers_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      stamp_campaigns: {
        Row: {
          completion_message: string
          cover_image_url: string | null
          created_at: string
          created_by: string | null
          description: string | null
          end_at: string | null
          id: string
          is_active: boolean
          name: string
          start_at: string | null
          total_stamps: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          completion_message?: string
          cover_image_url?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          end_at?: string | null
          id?: string
          is_active?: boolean
          name: string
          start_at?: string | null
          total_stamps?: number
          updated_at?: string
        }
        Update: {
          completion_message?: string
          cover_image_url?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          end_at?: string | null
          id?: string
          is_active?: boolean
          name?: string
          start_at?: string | null
          total_stamps?: number
          updated_at?: string
        }
        Relationships: []
      }
      stamp_claims: {
        Row: {
          campaign_id: string
          claimed_at: string
          id: string
          stamp_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          campaign_id: string
          claimed_at?: string
          id?: string
          stamp_id: string
          user_id: string
        }
        Update: {
          campaign_id?: string
          claimed_at?: string
          id?: string
          stamp_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stamp_claims_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "stamp_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stamp_claims_stamp_id_fkey"
            columns: ["stamp_id"]
            isOneToOne: false
            referencedRelation: "stamps"
            referencedColumns: ["id"]
          },
        ]
      }
      stamp_completions: {
        Row: {
          campaign_id: string
          completed_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          campaign_id: string
          completed_at?: string
          id?: string
          user_id: string
        }
        Update: {
          campaign_id?: string
          completed_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stamp_completions_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "stamp_campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      stamps: {
        Row: {
          campaign_id: string
          claim_token: string
          created_at: string
          description: string | null
          id: string
          image_url: string | null
          is_hidden: boolean
          name: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          campaign_id: string
          claim_token: string
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string | null
          is_hidden?: boolean
          name: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          campaign_id?: string
          claim_token?: string
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string | null
          is_hidden?: boolean
          name?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "stamps_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "stamp_campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      suppressed_emails: {
        Row: {
          created_at: string
          email: string
          id: string
          metadata: Json | null
          reason: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          metadata?: Json | null
          reason: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          metadata?: Json | null
          reason?: string
        }
        Relationships: []
      }
      system_settings: {
        Row: {
          id: string
          key: string
          updated_at: string | null
          updated_by: string | null
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          id?: string
          key: string
          updated_at?: string | null
          updated_by?: string | null
          value: NonNullable<Json>
        }
        Update: {
          id?: string
          key?: string
          updated_at?: string | null
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      tag_suggestions: {
        Row: {
          created_at: string
          handled_at: string | null
          handled_by: string | null
          id: string
          reason: string
          reject_reason: string | null
          status: string
          tag_name: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          handled_at?: string | null
          handled_by?: string | null
          id?: string
          reason: string
          reject_reason?: string | null
          status?: string
          tag_name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          handled_at?: string | null
          handled_by?: string | null
          id?: string
          reason?: string
          reject_reason?: string | null
          status?: string
          tag_name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      tasks: {
        Row: {
          assigned_to: string | null
          created_at: string
          created_by: string
          department: Database["public"]["Enums"]["department_type"]
          description: string | null
          due_date: string | null
          id: string
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          created_at?: string
          created_by: string
          department: Database["public"]["Enums"]["department_type"]
          description?: string | null
          due_date?: string | null
          id?: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          created_at?: string
          created_by?: string
          department?: Database["public"]["Enums"]["department_type"]
          description?: string | null
          due_date?: string | null
          id?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_audit_log: {
        Row: {
          action: string
          actor_email: string | null
          actor_user_id: string | null
          created_at: string
          details: NonNullable<Json>
          id: string
          tenant_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_email?: string | null
          actor_user_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          tenant_id?: string | null
        }
        Update: {
          action?: string
          actor_email?: string | null
          actor_user_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          tenant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tenant_audit_log_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenants: {
        Row: {
          brand_color: string | null
          contact_phone: string | null
          created_at: string
          expires_at: string
          id: string
          is_active: boolean
          logo_url: string | null
          max_events: number | null
          max_tickets_per_month: number | null
          name: string
          notes: string | null
          owner_email: string
          owner_user_id: string | null
          plan: string
          sender_email_name: string | null
          sepay_account_holder: string | null
          sepay_account_number: string | null
          sepay_api_token: string | null
          sepay_bank_code: string | null
          slug: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          brand_color?: string | null
          contact_phone?: string | null
          created_at?: string
          expires_at: string
          id?: string
          is_active?: boolean
          logo_url?: string | null
          max_events?: number | null
          max_tickets_per_month?: number | null
          name: string
          notes?: string | null
          owner_email: string
          owner_user_id?: string | null
          plan?: string
          sender_email_name?: string | null
          sepay_account_holder?: string | null
          sepay_account_number?: string | null
          sepay_api_token?: string | null
          sepay_bank_code?: string | null
          slug?: string | null
          updated_at?: string
        }
        Update: {
          brand_color?: string | null
          contact_phone?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          is_active?: boolean
          logo_url?: string | null
          max_events?: number | null
          max_tickets_per_month?: number | null
          name?: string
          notes?: string | null
          owner_email?: string
          owner_user_id?: string | null
          plan?: string
          sender_email_name?: string | null
          sepay_account_holder?: string | null
          sepay_account_number?: string | null
          sepay_api_token?: string | null
          sepay_bank_code?: string | null
          slug?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      ticket_sessions: {
        Row: {
          created_at: string
          id: string
          ip_address: string | null
          last_heartbeat: string
          session_token: string
          tenant_id: string | null
          ticket_id: string
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          ip_address?: string | null
          last_heartbeat?: string
          session_token: string
          tenant_id?: string | null
          ticket_id: string
          user_agent?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          ip_address?: string | null
          last_heartbeat?: string
          session_token?: string
          tenant_id?: string | null
          ticket_id?: string
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ticket_sessions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ticket_sessions_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      tickets: {
        Row: {
          checked_in_at: string | null
          checkin_photo_url: string | null
          created_at: string
          event_id: string
          id: string
          is_checked_in: boolean
          is_fpt_student: boolean
          is_kiosk: boolean
          qr_data: NonNullable<Json>
          registration_id: string
          tenant_id: string | null
          ticket_code: string
          ticket_image_url: string | null
          tier_id: string | null
          updated_at: string
          user_email: string
          user_id: string | null
          user_name: string
          view_token: string | null
        }
        ComputedFields: never
        Insert: {
          checked_in_at?: string | null
          checkin_photo_url?: string | null
          created_at?: string
          event_id: string
          id?: string
          is_checked_in?: boolean
          is_fpt_student?: boolean
          is_kiosk?: boolean
          qr_data: NonNullable<Json>
          registration_id: string
          tenant_id?: string | null
          ticket_code: string
          ticket_image_url?: string | null
          tier_id?: string | null
          updated_at?: string
          user_email: string
          user_id?: string | null
          user_name: string
          view_token?: string | null
        }
        Update: {
          checked_in_at?: string | null
          checkin_photo_url?: string | null
          created_at?: string
          event_id?: string
          id?: string
          is_checked_in?: boolean
          is_fpt_student?: boolean
          is_kiosk?: boolean
          qr_data?: NonNullable<Json>
          registration_id?: string
          tenant_id?: string | null
          ticket_code?: string
          ticket_image_url?: string | null
          tier_id?: string | null
          updated_at?: string
          user_email?: string
          user_id?: string | null
          user_name?: string
          view_token?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tickets_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tickets_registration_id_fkey"
            columns: ["registration_id"]
            isOneToOne: false
            referencedRelation: "event_registrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tickets_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tickets_tier_id_fkey"
            columns: ["tier_id"]
            isOneToOne: false
            referencedRelation: "event_ticket_tiers"
            referencedColumns: ["id"]
          },
        ]
      }
      user_playlists: {
        Row: {
          created_at: string
          id: string
          name: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_reward_claims: {
        Row: {
          attempt_id: string
          claim_status: Database["public"]["Enums"]["reward_claim_status"]
          claimed_at: string
          id: string
          metadata: Json | null
          quiz_id: string
          rank_achieved: number | null
          reward_id: string
          user_id: string
          voucher_id: string | null
        }
        ComputedFields: never
        Insert: {
          attempt_id: string
          claim_status?: Database["public"]["Enums"]["reward_claim_status"]
          claimed_at?: string
          id?: string
          metadata?: Json | null
          quiz_id: string
          rank_achieved?: number | null
          reward_id: string
          user_id: string
          voucher_id?: string | null
        }
        Update: {
          attempt_id?: string
          claim_status?: Database["public"]["Enums"]["reward_claim_status"]
          claimed_at?: string
          id?: string
          metadata?: Json | null
          quiz_id?: string
          rank_achieved?: number | null
          reward_id?: string
          user_id?: string
          voucher_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "user_reward_claims_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: false
            referencedRelation: "quiz_attempts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_reward_claims_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_reward_claims_reward_id_fkey"
            columns: ["reward_id"]
            isOneToOne: false
            referencedRelation: "quiz_rewards"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      can_access_tenant_row: { Args: { _tenant_id: string }; Returns: boolean }
      claim_stamp: { Args: { p_token: string }; Returns: Json }
      delete_email: {
        Args: { message_id: number; queue_name: string }
        Returns: boolean
      }
      department_leader_ids: {
        Args: { _user_ids: string[] }
        Returns: string[]
      }
      email_queue_dispatch: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      enqueue_email: {
        Args: { payload: Json; queue_name: string }
        Returns: number
      }
      generate_tickets_atomic: {
        Args: { p_registration_id: string }
        Returns: Json
      }
      get_quiz_attempt_review: { Args: { p_attempt_id: string }; Returns: Json }
      get_quiz_leaderboard: {
        Args: { p_limit?: number; p_quiz_id: string }
        Returns: {
          avatar_url: string
          duration_seconds: number
          full_name: string
          rank: number
          score: number
          submitted_at: string
          user_id: string
        }[]
      }
      get_user_department: {
        Args: { user_email: string }
        Returns: Database["public"]["Enums"]["department_type"]
      }
      get_user_tenant_id: { Args: { _user_id: string }; Returns: string }
      grant_quiz_rewards_by_leaderboard:
        | { Args: { p_quiz_id: string }; Returns: Json }
        | { Args: { p_quiz_id: string; p_top_n?: number }; Returns: Json }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_tenant_expired: { Args: { _tenant_id: string }; Returns: boolean }
      move_to_dlq: {
        Args: {
          dlq_name: string
          message_id: number
          payload: Json
          source_queue: string
        }
        Returns: number
      }
      read_email_batch: {
        Args: { batch_size: number; queue_name: string; vt: number }
        Returns: {
          message: Json
          msg_id: number
          read_ct: number
        }[]
      }
      start_quiz_attempt: { Args: { p_quiz_id: string }; Returns: Json }
      submit_quiz_attempt: {
        Args: { p_answers: Json; p_attempt_id: string }
        Returns: Json
      }
      tenant_usage_stats: { Args: { _tenant_id: string }; Returns: Json }
    }
    Enums: {
      app_role:
        | "superadmin"
        | "admin"
        | "user"
        | "department_leader"
        | "external"
        | "tenant_admin"
      department_type: "nhân sự" | "media" | "content" | "tài chính" | "design"
      quiz_attempt_status: "in_progress" | "submitted" | "expired" | "abandoned"
      quiz_difficulty: "easy" | "medium" | "hard" | "extreme"
      quiz_question_type:
        | "single_choice"
        | "multiple_select"
        | "image"
        | "audio"
        | "text_input"
      quiz_reward_type: "voucher" | "badge" | "custom"
      quiz_status: "draft" | "scheduled" | "active" | "archived"
      quiz_timer_mode: "per_question" | "whole_quiz" | "none"
      recipient_type: "all" | "department" | "individual"
      reward_claim_status: "granted" | "pending" | "failed" | "revoked"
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
      app_role: [
        "superadmin",
        "admin",
        "user",
        "department_leader",
        "external",
        "tenant_admin",
      ],
      department_type: ["nhân sự", "media", "content", "tài chính", "design"],
      quiz_attempt_status: ["in_progress", "submitted", "expired", "abandoned"],
      quiz_difficulty: ["easy", "medium", "hard", "extreme"],
      quiz_question_type: [
        "single_choice",
        "multiple_select",
        "image",
        "audio",
        "text_input",
      ],
      quiz_reward_type: ["voucher", "badge", "custom"],
      quiz_status: ["draft", "scheduled", "active", "archived"],
      quiz_timer_mode: ["per_question", "whole_quiz", "none"],
      recipient_type: ["all", "department", "individual"],
      reward_claim_status: ["granted", "pending", "failed", "revoked"],
    },
  },
} as const
