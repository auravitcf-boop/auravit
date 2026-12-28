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
      app_settings: {
        Row: {
          fee_credit_10x: number | null
          fee_credit_11x: number | null
          fee_credit_12x: number | null
          fee_credit_1x: number | null
          fee_credit_2x: number | null
          fee_credit_3x: number | null
          fee_credit_4x: number | null
          fee_credit_5x: number | null
          fee_credit_6x: number | null
          fee_credit_7x: number | null
          fee_credit_8x: number | null
          fee_credit_9x: number | null
          fee_debit: number | null
          fee_message_footer: string | null
          fee_message_header: string | null
          id: number
          infinitepay_handle: string | null
          order_link_template: string | null
          pix_city: string | null
          pix_key: string | null
          pix_name: string | null
          show_low_stock: boolean
          updated_at: string | null
          whatsapp_template: string | null
        }
        ComputedFields: never
        Insert: {
          fee_credit_10x?: number | null
          fee_credit_11x?: number | null
          fee_credit_12x?: number | null
          fee_credit_1x?: number | null
          fee_credit_2x?: number | null
          fee_credit_3x?: number | null
          fee_credit_4x?: number | null
          fee_credit_5x?: number | null
          fee_credit_6x?: number | null
          fee_credit_7x?: number | null
          fee_credit_8x?: number | null
          fee_credit_9x?: number | null
          fee_debit?: number | null
          fee_message_footer?: string | null
          fee_message_header?: string | null
          id?: number
          infinitepay_handle?: string | null
          order_link_template?: string | null
          pix_city?: string | null
          pix_key?: string | null
          pix_name?: string | null
          show_low_stock?: boolean
          updated_at?: string | null
          whatsapp_template?: string | null
        }
        Update: {
          fee_credit_10x?: number | null
          fee_credit_11x?: number | null
          fee_credit_12x?: number | null
          fee_credit_1x?: number | null
          fee_credit_2x?: number | null
          fee_credit_3x?: number | null
          fee_credit_4x?: number | null
          fee_credit_5x?: number | null
          fee_credit_6x?: number | null
          fee_credit_7x?: number | null
          fee_credit_8x?: number | null
          fee_credit_9x?: number | null
          fee_debit?: number | null
          fee_message_footer?: string | null
          fee_message_header?: string | null
          id?: number
          infinitepay_handle?: string | null
          order_link_template?: string | null
          pix_city?: string | null
          pix_key?: string | null
          pix_name?: string | null
          show_low_stock?: boolean
          updated_at?: string | null
          whatsapp_template?: string | null
        }
        Relationships: []
      }
      brands: {
        Row: {
          created_at: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      braspay_webhook_events: {
        Row: {
          braspay_id: string | null
          id: string
          received_at: string
          type: string
        }
        ComputedFields: never
        Insert: {
          braspay_id?: string | null
          id: string
          received_at?: string
          type: string
        }
        Update: {
          braspay_id?: string | null
          id?: string
          received_at?: string
          type?: string
        }
        Relationships: []
      }
      carriers: {
        Row: {
          active: boolean
          created_at: string
          fee: number
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          fee?: number
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          fee?: number
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      categories: {
        Row: {
          created_at: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      client_duplicate_ignores: {
        Row: {
          created_at: string
          group_key: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          group_key: string
        }
        Update: {
          created_at?: string
          group_key?: string
        }
        Relationships: []
      }
      clients: {
        Row: {
          cep: string | null
          city: string | null
          complement: string | null
          cpf: string | null
          created_at: string
          email: string | null
          google_contact_id: string | null
          id: string
          last_google_sync_at: string | null
          name: string
          neighborhood: string | null
          number: string | null
          reference: string | null
          state: string | null
          street: string | null
          user_id: string | null
          whatsapp: string
        }
        ComputedFields: never
        Insert: {
          cep?: string | null
          city?: string | null
          complement?: string | null
          cpf?: string | null
          created_at?: string
          email?: string | null
          google_contact_id?: string | null
          id?: string
          last_google_sync_at?: string | null
          name: string
          neighborhood?: string | null
          number?: string | null
          reference?: string | null
          state?: string | null
          street?: string | null
          user_id?: string | null
          whatsapp?: string
        }
        Update: {
          cep?: string | null
          city?: string | null
          complement?: string | null
          cpf?: string | null
          created_at?: string
          email?: string | null
          google_contact_id?: string | null
          id?: string
          last_google_sync_at?: string | null
          name?: string
          neighborhood?: string | null
          number?: string | null
          reference?: string | null
          state?: string | null
          street?: string | null
          user_id?: string | null
          whatsapp?: string
        }
        Relationships: []
      }
      comp_cities: {
        Row: {
          created_at: string
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      comp_freighters: {
        Row: {
          active: boolean
          city_id: string
          created_at: string
          freight_type: Database["public"]["Enums"]["comp_freight_type"]
          freight_value: number
          id: string
          name: string
          notes: string | null
          updated_at: string
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          city_id: string
          created_at?: string
          freight_type?: Database["public"]["Enums"]["comp_freight_type"]
          freight_value?: number
          id?: string
          name: string
          notes?: string | null
          updated_at?: string
          whatsapp?: string | null
        }
        Update: {
          active?: boolean
          city_id?: string
          created_at?: string
          freight_type?: Database["public"]["Enums"]["comp_freight_type"]
          freight_value?: number
          id?: string
          name?: string
          notes?: string | null
          updated_at?: string
          whatsapp?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "comp_freighters_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "comp_cities"
            referencedColumns: ["id"]
          },
        ]
      }
      comp_prices: {
        Row: {
          created_at: string
          id: string
          price: number
          product_id: string
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          price: number
          product_id: string
          store_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          price?: number
          product_id?: string
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "comp_prices_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comp_prices_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comp_prices_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "comp_stores"
            referencedColumns: ["id"]
          },
        ]
      }
      comp_stores: {
        Row: {
          active: boolean
          city_id: string
          created_at: string
          id: string
          name: string
          notes: string | null
          updated_at: string
          website: string | null
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          city_id: string
          created_at?: string
          id?: string
          name: string
          notes?: string | null
          updated_at?: string
          website?: string | null
          whatsapp?: string | null
        }
        Update: {
          active?: boolean
          city_id?: string
          created_at?: string
          id?: string
          name?: string
          notes?: string | null
          updated_at?: string
          website?: string | null
          whatsapp?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "comp_stores_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "comp_cities"
            referencedColumns: ["id"]
          },
        ]
      }
      coupons: {
        Row: {
          active: boolean
          code: string
          created_at: string
          delivery_scope: string
          id: string
          max_uses: number | null
          min_subtotal: number | null
          type: string
          updated_at: string
          used_count: number
          value: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          code: string
          created_at?: string
          delivery_scope?: string
          id?: string
          max_uses?: number | null
          min_subtotal?: number | null
          type?: string
          updated_at?: string
          used_count?: number
          value?: number
        }
        Update: {
          active?: boolean
          code?: string
          created_at?: string
          delivery_scope?: string
          id?: string
          max_uses?: number | null
          min_subtotal?: number | null
          type?: string
          updated_at?: string
          used_count?: number
          value?: number
        }
        Relationships: []
      }
      custom_follow_ups: {
        Row: {
          client_id: string | null
          client_name: string
          client_phone: string
          created_at: string
          created_by: string
          done: boolean
          due_at: string
          id: string
          note: string | null
          template_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          client_id?: string | null
          client_name: string
          client_phone: string
          created_at?: string
          created_by?: string
          done?: boolean
          due_at: string
          id?: string
          note?: string | null
          template_id?: string | null
          updated_at?: string
        }
        Update: {
          client_id?: string | null
          client_name?: string
          client_phone?: string
          created_at?: string
          created_by?: string
          done?: boolean
          due_at?: string
          id?: string
          note?: string | null
          template_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "custom_follow_ups_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      deliverers: {
        Row: {
          active: boolean
          created_at: string
          id: string
          name: string
          phone: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          name: string
          phone?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          name?: string
          phone?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      delivery_base: {
        Row: {
          address: string | null
          base_fee: number | null
          cep: string | null
          city: string | null
          complement: string | null
          id: number
          km_rate: number | null
          latitude: number | null
          longitude: number | null
          min_fee: number | null
          number: string | null
          state: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          base_fee?: number | null
          cep?: string | null
          city?: string | null
          complement?: string | null
          id: number
          km_rate?: number | null
          latitude?: number | null
          longitude?: number | null
          min_fee?: number | null
          number?: string | null
          state?: string | null
          updated_at?: string | null
        }
        Update: {
          address?: string | null
          base_fee?: number | null
          cep?: string | null
          city?: string | null
          complement?: string | null
          id?: number
          km_rate?: number | null
          latitude?: number | null
          longitude?: number | null
          min_fee?: number | null
          number?: string | null
          state?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      delivery_configs: {
        Row: {
          city_name: string
          created_at: string
          fee: number
          id: string
          is_active: boolean
          is_free: boolean
          state: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          city_name: string
          created_at?: string
          fee?: number
          id?: string
          is_active?: boolean
          is_free?: boolean
          state?: string
          updated_at?: string
        }
        Update: {
          city_name?: string
          created_at?: string
          fee?: number
          id?: string
          is_active?: boolean
          is_free?: boolean
          state?: string
          updated_at?: string
        }
        Relationships: []
      }
      delivery_route_stops: {
        Row: {
          address: string
          amount: number
          amount_2: number | null
          client_name: string
          created_at: string
          done: boolean
          id: string
          installments: number | null
          installments_2: number | null
          notes: string | null
          order_id: string | null
          payment_method: string | null
          payment_method_2: string | null
          position: number
          prepaid: boolean
          route_id: string
          whatsapp: string
        }
        ComputedFields: never
        Insert: {
          address?: string
          amount?: number
          amount_2?: number | null
          client_name?: string
          created_at?: string
          done?: boolean
          id?: string
          installments?: number | null
          installments_2?: number | null
          notes?: string | null
          order_id?: string | null
          payment_method?: string | null
          payment_method_2?: string | null
          position?: number
          prepaid?: boolean
          route_id: string
          whatsapp?: string
        }
        Update: {
          address?: string
          amount?: number
          amount_2?: number | null
          client_name?: string
          created_at?: string
          done?: boolean
          id?: string
          installments?: number | null
          installments_2?: number | null
          notes?: string | null
          order_id?: string | null
          payment_method?: string | null
          payment_method_2?: string | null
          position?: number
          prepaid?: boolean
          route_id?: string
          whatsapp?: string
        }
        Relationships: [
          {
            foreignKeyName: "delivery_route_stops_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "delivery_route_stops_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "delivery_routes"
            referencedColumns: ["id"]
          },
        ]
      }
      delivery_routes: {
        Row: {
          created_at: string
          deliverer_id: string
          expires_at: string | null
          id: string
          name: string
          notes: string | null
          released: boolean
          route_date: string
          secure_token: string | null
          short_code: string | null
          started_at: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deliverer_id: string
          expires_at?: string | null
          id?: string
          name?: string
          notes?: string | null
          released?: boolean
          route_date?: string
          secure_token?: string | null
          short_code?: string | null
          started_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          deliverer_id?: string
          expires_at?: string | null
          id?: string
          name?: string
          notes?: string | null
          released?: boolean
          route_date?: string
          secure_token?: string | null
          short_code?: string | null
          started_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "delivery_routes_deliverer_id_fkey"
            columns: ["deliverer_id"]
            isOneToOne: false
            referencedRelation: "deliverers"
            referencedColumns: ["id"]
          },
        ]
      }
      delivery_rules: {
        Row: {
          carrier_fee: number | null
          city: string
          created_at: string | null
          fee: number
          id: string
          is_active: boolean
          max_distance_km: number | null
          priority: number
          region: string | null
          rule_type: Database["public"]["Enums"]["delivery_rule_type"]
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          carrier_fee?: number | null
          city: string
          created_at?: string | null
          fee?: number
          id?: string
          is_active?: boolean
          max_distance_km?: number | null
          priority?: number
          region?: string | null
          rule_type?: Database["public"]["Enums"]["delivery_rule_type"]
          updated_at?: string | null
        }
        Update: {
          carrier_fee?: number | null
          city?: string
          created_at?: string | null
          fee?: number
          id?: string
          is_active?: boolean
          max_distance_km?: number | null
          priority?: number
          region?: string | null
          rule_type?: Database["public"]["Enums"]["delivery_rule_type"]
          updated_at?: string | null
        }
        Relationships: []
      }
      expenses: {
        Row: {
          created_at: string
          id: string
          item: string
          notes: string | null
          payment_method: string
          purchased_at: string
          quantity: number
          supplier: string | null
          total_value: number
          unit_value: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          item: string
          notes?: string | null
          payment_method?: string
          purchased_at?: string
          quantity?: number
          supplier?: string | null
          total_value?: number
          unit_value?: number
        }
        Update: {
          created_at?: string
          id?: string
          item?: string
          notes?: string | null
          payment_method?: string
          purchased_at?: string
          quantity?: number
          supplier?: string | null
          total_value?: number
          unit_value?: number
        }
        Relationships: []
      }
      favorites: {
        Row: {
          created_at: string
          id: string
          product_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          product_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          product_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "favorites_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "favorites_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products_public"
            referencedColumns: ["id"]
          },
        ]
      }
      internal_notes: {
        Row: {
          body: string
          client_id: string | null
          client_name: string | null
          client_phone: string | null
          created_at: string
          done: boolean
          due_date: string | null
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body: string
          client_id?: string | null
          client_name?: string | null
          client_phone?: string | null
          created_at?: string
          done?: boolean
          due_date?: string | null
          id?: string
          updated_at?: string
        }
        Update: {
          body?: string
          client_id?: string | null
          client_name?: string | null
          client_phone?: string | null
          created_at?: string
          done?: boolean
          due_date?: string | null
          id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "internal_notes_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          created_at: string
          doses_per_unit: number
          id: string
          item_discount_type: Database["public"]["Enums"]["discount_type"]
          item_discount_value: number
          line_total: number
          list_price: number | null
          name: string
          order_id: string
          price: number
          product_id: string | null
          quantity: number
          unit_cost: number | null
          unit_shipping_cost: number | null
          variant: string
          weeks_per_dose: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          doses_per_unit?: number
          id?: string
          item_discount_type?: Database["public"]["Enums"]["discount_type"]
          item_discount_value?: number
          line_total?: number
          list_price?: number | null
          name: string
          order_id: string
          price?: number
          product_id?: string | null
          quantity?: number
          unit_cost?: number | null
          unit_shipping_cost?: number | null
          variant?: string
          weeks_per_dose?: number
        }
        Update: {
          created_at?: string
          doses_per_unit?: number
          id?: string
          item_discount_type?: Database["public"]["Enums"]["discount_type"]
          item_discount_value?: number
          line_total?: number
          list_price?: number | null
          name?: string
          order_id?: string
          price?: number
          product_id?: string | null
          quantity?: number
          unit_cost?: number | null
          unit_shipping_cost?: number | null
          variant?: string
          weeks_per_dose?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products_public"
            referencedColumns: ["id"]
          },
        ]
      }
      order_message_templates: {
        Row: {
          auto_status: string | null
          content: string
          created_at: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          auto_status?: string | null
          content: string
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          auto_status?: string | null
          content?: string
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      order_status_history: {
        Row: {
          changed_by: string | null
          changed_by_name: string | null
          created_at: string
          event_type: string
          id: string
          order_id: string
          previous_status: string | null
          source: string
          status: string
        }
        ComputedFields: never
        Insert: {
          changed_by?: string | null
          changed_by_name?: string | null
          created_at?: string
          event_type?: string
          id?: string
          order_id: string
          previous_status?: string | null
          source?: string
          status: string
        }
        Update: {
          changed_by?: string | null
          changed_by_name?: string | null
          created_at?: string
          event_type?: string
          id?: string
          order_id?: string
          previous_status?: string | null
          source?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_status_history_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          allow_pay_on_delivery: boolean
          amount_2: number | null
          client_cpf: string | null
          client_email: string | null
          client_id: string | null
          client_name: string
          client_phone: string
          coupon_code: string | null
          created_at: string
          deliverer_id: string | null
          delivery_cep: string | null
          delivery_city: string | null
          delivery_complement: string | null
          delivery_date: string | null
          delivery_fee: number
          delivery_neighborhood: string | null
          delivery_number: string | null
          delivery_reference: string | null
          delivery_state: string | null
          delivery_street: string | null
          delivery_type: string | null
          discount_amount: number
          discount_type: Database["public"]["Enums"]["discount_type"]
          discount_value: number
          follow_up_done: boolean
          freight_pending: boolean
          id: string
          installments: number | null
          installments_2: number | null
          notes: string | null
          origin: string | null
          paid_amount: number | null
          paid_at: string | null
          payment_link: string | null
          payment_method: string | null
          payment_method_2: string | null
          payment_mode: string | null
          payment_received: boolean
          payment_status: string
          picked_items: string | null
          pickup_point: Json | null
          receipt_url: string | null
          secure_token: string | null
          short_code: string | null
          status: Database["public"]["Enums"]["order_status"]
          stock_skip: boolean
          subtotal: number
          total: number
          tracking_code: string | null
          transaction_nsu: string | null
          updated_at: string
          whatsapp_rastreio: boolean
          whatsapp_rastreio_ultimo: string | null
          whatsapp_template: string | null
        }
        ComputedFields: never
        Insert: {
          allow_pay_on_delivery?: boolean
          amount_2?: number | null
          client_cpf?: string | null
          client_email?: string | null
          client_id?: string | null
          client_name: string
          client_phone?: string
          coupon_code?: string | null
          created_at?: string
          deliverer_id?: string | null
          delivery_cep?: string | null
          delivery_city?: string | null
          delivery_complement?: string | null
          delivery_date?: string | null
          delivery_fee?: number
          delivery_neighborhood?: string | null
          delivery_number?: string | null
          delivery_reference?: string | null
          delivery_state?: string | null
          delivery_street?: string | null
          delivery_type?: string | null
          discount_amount?: number
          discount_type?: Database["public"]["Enums"]["discount_type"]
          discount_value?: number
          follow_up_done?: boolean
          freight_pending?: boolean
          id?: string
          installments?: number | null
          installments_2?: number | null
          notes?: string | null
          origin?: string | null
          paid_amount?: number | null
          paid_at?: string | null
          payment_link?: string | null
          payment_method?: string | null
          payment_method_2?: string | null
          payment_mode?: string | null
          payment_received?: boolean
          payment_status?: string
          picked_items?: string | null
          pickup_point?: Json | null
          receipt_url?: string | null
          secure_token?: string | null
          short_code?: string | null
          status?: Database["public"]["Enums"]["order_status"]
          stock_skip?: boolean
          subtotal?: number
          total?: number
          tracking_code?: string | null
          transaction_nsu?: string | null
          updated_at?: string
          whatsapp_rastreio?: boolean
          whatsapp_rastreio_ultimo?: string | null
          whatsapp_template?: string | null
        }
        Update: {
          allow_pay_on_delivery?: boolean
          amount_2?: number | null
          client_cpf?: string | null
          client_email?: string | null
          client_id?: string | null
          client_name?: string
          client_phone?: string
          coupon_code?: string | null
          created_at?: string
          deliverer_id?: string | null
          delivery_cep?: string | null
          delivery_city?: string | null
          delivery_complement?: string | null
          delivery_date?: string | null
          delivery_fee?: number
          delivery_neighborhood?: string | null
          delivery_number?: string | null
          delivery_reference?: string | null
          delivery_state?: string | null
          delivery_street?: string | null
          delivery_type?: string | null
          discount_amount?: number
          discount_type?: Database["public"]["Enums"]["discount_type"]
          discount_value?: number
          follow_up_done?: boolean
          freight_pending?: boolean
          id?: string
          installments?: number | null
          installments_2?: number | null
          notes?: string | null
          origin?: string | null
          paid_amount?: number | null
          paid_at?: string | null
          payment_link?: string | null
          payment_method?: string | null
          payment_method_2?: string | null
          payment_mode?: string | null
          payment_received?: boolean
          payment_status?: string
          picked_items?: string | null
          pickup_point?: Json | null
          receipt_url?: string | null
          secure_token?: string | null
          short_code?: string | null
          status?: Database["public"]["Enums"]["order_status"]
          stock_skip?: boolean
          subtotal?: number
          total?: number
          tracking_code?: string | null
          transaction_nsu?: string | null
          updated_at?: string
          whatsapp_rastreio?: boolean
          whatsapp_rastreio_ultimo?: string | null
          whatsapp_template?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "orders_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_deliverer_id_fkey"
            columns: ["deliverer_id"]
            isOneToOne: false
            referencedRelation: "deliverers"
            referencedColumns: ["id"]
          },
        ]
      }
      password_reset_codes: {
        Row: {
          code_hash: string
          created_at: string
          created_by: string
          expires_at: string
          failed_attempts: number
          id: string
          used_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          code_hash: string
          created_at?: string
          created_by: string
          expires_at: string
          failed_attempts?: number
          id?: string
          used_at?: string | null
          user_id: string
        }
        Update: {
          code_hash?: string
          created_at?: string
          created_by?: string
          expires_at?: string
          failed_attempts?: number
          id?: string
          used_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      pix_charges: {
        Row: {
          amount: number
          braspay_id: string | null
          cliente_nome: string | null
          cliente_telefone: string | null
          copy_paste: string | null
          created_at: string
          end_to_end_id: string | null
          expires_at: string | null
          id: string
          idempotency_key: string
          oculto_em: string | null
          order_id: string | null
          origem: string
          paid_at: string | null
          short_code: string | null
          status: string
          stop_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          braspay_id?: string | null
          cliente_nome?: string | null
          cliente_telefone?: string | null
          copy_paste?: string | null
          created_at?: string
          end_to_end_id?: string | null
          expires_at?: string | null
          id?: string
          idempotency_key?: string
          oculto_em?: string | null
          order_id?: string | null
          origem: string
          paid_at?: string | null
          short_code?: string | null
          status?: string
          stop_id?: string | null
          updated_at?: string
        }
        Update: {
          amount?: number
          braspay_id?: string | null
          cliente_nome?: string | null
          cliente_telefone?: string | null
          copy_paste?: string | null
          created_at?: string
          end_to_end_id?: string | null
          expires_at?: string | null
          id?: string
          idempotency_key?: string
          oculto_em?: string | null
          order_id?: string | null
          origem?: string
          paid_at?: string | null
          short_code?: string | null
          status?: string
          stop_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pix_charges_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pix_charges_stop_id_fkey"
            columns: ["stop_id"]
            isOneToOne: false
            referencedRelation: "delivery_route_stops"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          ampoule_cost_price: number | null
          ampoule_list_price: number | null
          ampoule_price: number | null
          ampoule_promo_price: number | null
          ampoule_shipping_cost: number | null
          available: boolean
          brand: string
          category: string
          closed_boxes: number | null
          cost_price: number
          created_at: string
          description: string | null
          details: NonNullable<Json>
          doses_per_unit: number
          featured: boolean
          id: string
          image: string | null
          list_price: number | null
          loose_ampoules: number | null
          name: string
          price: number
          product_type: string
          promo_price: number | null
          public_visible: boolean
          related_product_ids: string[]
          shipping_cost: number
          stock: string
          stock_quantity: number | null
          subcategory: string
          units_per_box: number | null
          updated_at: string
          weeks_per_dose: number
        }
        ComputedFields: never
        Insert: {
          ampoule_cost_price?: number | null
          ampoule_list_price?: number | null
          ampoule_price?: number | null
          ampoule_promo_price?: number | null
          ampoule_shipping_cost?: number | null
          available?: boolean
          brand?: string
          category?: string
          closed_boxes?: number | null
          cost_price?: number
          created_at?: string
          description?: string | null
          details?: NonNullable<Json>
          doses_per_unit?: number
          featured?: boolean
          id?: string
          image?: string | null
          list_price?: number | null
          loose_ampoules?: number | null
          name: string
          price?: number
          product_type?: string
          promo_price?: number | null
          public_visible?: boolean
          related_product_ids?: string[]
          shipping_cost?: number
          stock?: string
          stock_quantity?: number | null
          subcategory?: string
          units_per_box?: number | null
          updated_at?: string
          weeks_per_dose?: number
        }
        Update: {
          ampoule_cost_price?: number | null
          ampoule_list_price?: number | null
          ampoule_price?: number | null
          ampoule_promo_price?: number | null
          ampoule_shipping_cost?: number | null
          available?: boolean
          brand?: string
          category?: string
          closed_boxes?: number | null
          cost_price?: number
          created_at?: string
          description?: string | null
          details?: NonNullable<Json>
          doses_per_unit?: number
          featured?: boolean
          id?: string
          image?: string | null
          list_price?: number | null
          loose_ampoules?: number | null
          name?: string
          price?: number
          product_type?: string
          promo_price?: number | null
          public_visible?: boolean
          related_product_ids?: string[]
          shipping_cost?: number
          stock?: string
          stock_quantity?: number | null
          subcategory?: string
          units_per_box?: number | null
          updated_at?: string
          weeks_per_dose?: number
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          email: string | null
          id: string
          name: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          id: string
          name?: string | null
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: string
          name?: string | null
        }
        Relationships: []
      }
      stock_movements: {
        Row: {
          ampoules_delta: number
          boxes_delta: number
          created_at: string
          created_by: string | null
          id: string
          note: string | null
          order_id: string | null
          order_item_id: string | null
          product_id: string
          reason: string
        }
        ComputedFields: never
        Insert: {
          ampoules_delta?: number
          boxes_delta?: number
          created_at?: string
          created_by?: string | null
          id?: string
          note?: string | null
          order_id?: string | null
          order_item_id?: string | null
          product_id: string
          reason: string
        }
        Update: {
          ampoules_delta?: number
          boxes_delta?: number
          created_at?: string
          created_by?: string | null
          id?: string
          note?: string | null
          order_id?: string | null
          order_item_id?: string | null
          product_id?: string
          reason?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_movements_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products_public"
            referencedColumns: ["id"]
          },
        ]
      }
      subcategories: {
        Row: {
          category_name: string
          created_at: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          category_name: string
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          category_name?: string
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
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
        Relationships: []
      }
      whatsapp_messages_log: {
        Row: {
          created_at: string
          error: string | null
          id: string
          kind: string
          ok: boolean | null
          phone: string
          ref_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error?: string | null
          id?: string
          kind: string
          ok?: boolean | null
          phone: string
          ref_id?: string | null
        }
        Update: {
          created_at?: string
          error?: string | null
          id?: string
          kind?: string
          ok?: boolean | null
          phone?: string
          ref_id?: string | null
        }
        Relationships: []
      }
      whatsapp_notifications: {
        Row: {
          created_at: string
          error: string | null
          history_id: string | null
          id: string
          ok: boolean | null
          order_id: string
          queue_id: number | null
          sent_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error?: string | null
          history_id?: string | null
          id?: string
          ok?: boolean | null
          order_id: string
          queue_id?: number | null
          sent_at?: string | null
          status: string
        }
        Update: {
          created_at?: string
          error?: string | null
          history_id?: string | null
          id?: string
          ok?: boolean | null
          order_id?: string
          queue_id?: number | null
          sent_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_notifications_history_id_fkey"
            columns: ["history_id"]
            isOneToOne: false
            referencedRelation: "order_status_history"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_notifications_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_settings: {
        Row: {
          auth_header: string
          auth_prefix: string
          body_template: string
          enabled: boolean
          endpoint: string
          followups_auto: boolean
          followups_last_run: string | null
          hook_token: string
          hook_url: string
          id: number
          msg_confirmed: string
          msg_delivered: string
          msg_delivering: string
          msg_dispatched: string
          msg_followup: string
          msg_tracking: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auth_header?: string
          auth_prefix?: string
          body_template?: string
          enabled?: boolean
          endpoint?: string
          followups_auto?: boolean
          followups_last_run?: string | null
          hook_token?: string
          hook_url?: string
          id?: number
          msg_confirmed?: string
          msg_delivered?: string
          msg_delivering?: string
          msg_dispatched?: string
          msg_followup?: string
          msg_tracking?: string
          updated_at?: string
        }
        Update: {
          auth_header?: string
          auth_prefix?: string
          body_template?: string
          enabled?: boolean
          endpoint?: string
          followups_auto?: boolean
          followups_last_run?: string | null
          hook_token?: string
          hook_url?: string
          id?: number
          msg_confirmed?: string
          msg_delivered?: string
          msg_delivering?: string
          msg_dispatched?: string
          msg_followup?: string
          msg_tracking?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      products_public: {
        Row: {
          ampoule_list_price: number | null
          ampoule_price: number | null
          ampoule_promo_price: number | null
          available: boolean | null
          brand: string | null
          category: string | null
          closed_boxes: number | null
          created_at: string | null
          description: string | null
          details: Json | null
          doses_per_unit: number | null
          featured: boolean | null
          id: string | null
          image: string | null
          list_price: number | null
          loose_ampoules: number | null
          name: string | null
          price: number | null
          product_type: string | null
          promo_price: number | null
          public_visible: boolean | null
          related_product_ids: string[] | null
          stock: string | null
          stock_quantity: number | null
          subcategory: string | null
          units_per_box: number | null
          weeks_per_dose: number | null
        }
        ComputedFields: never
        Insert: {
          ampoule_list_price?: number | null
          ampoule_price?: number | null
          ampoule_promo_price?: number | null
          available?: boolean | null
          brand?: string | null
          category?: string | null
          closed_boxes?: number | null
          created_at?: string | null
          description?: string | null
          details?: Json | null
          doses_per_unit?: number | null
          featured?: boolean | null
          id?: string | null
          image?: string | null
          list_price?: number | null
          loose_ampoules?: number | null
          name?: string | null
          price?: number | null
          product_type?: string | null
          promo_price?: number | null
          public_visible?: boolean | null
          related_product_ids?: string[] | null
          stock?: string | null
          stock_quantity?: number | null
          subcategory?: string | null
          units_per_box?: number | null
          weeks_per_dose?: number | null
        }
        Update: {
          ampoule_list_price?: number | null
          ampoule_price?: number | null
          ampoule_promo_price?: number | null
          available?: boolean | null
          brand?: string | null
          category?: string | null
          closed_boxes?: number | null
          created_at?: string | null
          description?: string | null
          details?: Json | null
          doses_per_unit?: number | null
          featured?: boolean | null
          id?: string | null
          image?: string | null
          list_price?: number | null
          loose_ampoules?: number | null
          name?: string | null
          price?: number | null
          product_type?: string | null
          promo_price?: number | null
          public_visible?: boolean | null
          related_product_ids?: string[] | null
          stock?: string | null
          stock_quantity?: number | null
          subcategory?: string | null
          units_per_box?: number | null
          weeks_per_dose?: number | null
        }
        Relationships: []
      }
    }
    Functions: {
      can_view_route: { Args: { _route_id: string }; Returns: boolean }
      confirm_order_by_token: {
        Args: {
          _address: string
          _cep?: string
          _city?: string
          _complement?: string
          _cpf?: string
          _email?: string
          _installments: number
          _name: string
          _neighborhood?: string
          _number?: string
          _payment_method: string
          _phone: string
          _reference?: string
          _state?: string
          _street?: string
          _token: string
        }
        Returns: Json
      }
      create_order_with_items: {
        Args: { p_items: Json; p_order: Json }
        Returns: string
      }
      format_person_name: { Args: { _n: string }; Returns: string }
      get_best_seller_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      get_carrier_fee: { Args: Record<PropertyKey, never>; Returns: number }
      get_order_by_token: { Args: { _token: string }; Returns: Json }
      get_order_history: { Args: { _order_id: string }; Returns: Json }
      get_route_by_token: {
        Args: { _route_id: string; _token: string }
        Returns: Json
      }
      google_duplicates_delete: {
        Args: { _resource_names: string[] }
        Returns: number
      }
      google_duplicates_scan_result: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      google_duplicates_scan_start: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_my_deliverer: { Args: { _user_id: string }; Returns: boolean }
      mark_carrier_delivered: { Args: { _order_id: string }; Returns: boolean }
      merge_clients: {
        Args: { _others: string[]; _primary: string }
        Returns: undefined
      }
      order_token_by_code: { Args: { _code: string }; Returns: string }
      pix_mark_paid: {
        Args: { _braspay_id: string; _end_to_end?: string; _paid_at?: string }
        Returns: Json
      }
      public_app_settings: { Args: Record<PropertyKey, never>; Returns: Json }
      quote_delivery_fee: {
        Args: { _city: string; _neighborhood: string; _type?: string }
        Returns: Json
      }
      route_link_by_code: { Args: { _code: string }; Returns: Json }
      route_token_valid: {
        Args: { _route_id: string; _token: string }
        Returns: boolean
      }
      set_order_pickup_by_token: {
        Args: { _point: Json; _token: string }
        Returns: undefined
      }
      start_route_by_phone: {
        Args: { _phone: string; _route_id: string }
        Returns: string
      }
      start_route_by_token: {
        Args: { _route_id: string; _token: string }
        Returns: string
      }
      stock_entry: {
        Args: {
          p_ampoules?: number
          p_boxes: number
          p_note?: string
          p_product_id: string
          p_reason?: string
        }
        Returns: undefined
      }
      stop_done_by_token: {
        Args: {
          _done: boolean
          _route_id: string
          _stop_id: string
          _token: string
        }
        Returns: undefined
      }
      stop_payment_by_token: {
        Args: {
          _installments: number
          _method: string
          _route_id: string
          _stop_id: string
          _token: string
        }
        Returns: undefined
      }
      track_order_by_code: { Args: { _code: string }; Returns: Json }
      validate_coupon: { Args: { _code: string }; Returns: Json }
      wa_enviar: {
        Args: {
          p_agendar_para?: string
          p_mensagem?: string
          p_midia_base64?: string
          p_midia_nome?: string
          p_midia_url?: string
          p_origem?: string
          p_telefone: string
          p_tipo?: string
          p_token: string
        }
        Returns: Json
      }
      wa_enviar_admin: {
        Args: {
          p_agendar_para?: string
          p_mensagem?: string
          p_midia_base64?: string
          p_midia_nome?: string
          p_midia_url?: string
          p_origem?: string
          p_telefone: string
          p_tipo?: string
        }
        Returns: Json
      }
      wa_enviar_servidor: {
        Args: { p_mensagem: string; p_origem?: string; p_telefone: string }
        Returns: Json
      }
      wa_enviar_site: {
        Args: { p_mensagem: string; p_telefone: string }
        Returns: Json
      }
      wa_ext_aba_excluir: {
        Args: { p_id: string; p_token: string }
        Returns: boolean
      }
      wa_ext_aba_marcar: {
        Args: {
          p_colocar: string[]
          p_id: string
          p_tirar: string[]
          p_token: string
        }
        Returns: Json
      }
      wa_ext_aba_salvar: {
        Args: { p_id: string; p_nome: string; p_token: string }
        Returns: string
      }
      wa_ext_abas: { Args: { p_token: string }; Returns: Json }
      wa_ext_api: { Args: { p_token: string }; Returns: Json }
      wa_ext_api_ativar: {
        Args: { p_ativo: boolean; p_token: string }
        Returns: boolean
      }
      wa_ext_api_gerar: { Args: { p_token: string }; Returns: string }
      wa_ext_automacao_ativar: {
        Args: { p_ativa: boolean; p_id: number; p_token: string }
        Returns: boolean
      }
      wa_ext_automacao_disparar: {
        Args: { p_id: number; p_telefone: string; p_token: string }
        Returns: boolean
      }
      wa_ext_automacao_excluir: {
        Args: { p_id: number; p_token: string }
        Returns: boolean
      }
      wa_ext_automacao_midia: {
        Args: { p_midia: number; p_token: string }
        Returns: Json
      }
      wa_ext_automacao_ordem: {
        Args: { p_ids: number[]; p_token: string }
        Returns: number
      }
      wa_ext_automacao_salvar: {
        Args: {
          p_ativa: boolean
          p_dados: Json
          p_emoji: string
          p_id: number
          p_nome: string
          p_token: string
        }
        Returns: number
      }
      wa_ext_automacoes: { Args: { p_token: string }; Returns: Json }
      wa_ext_cancelar_lote: {
        Args: { p_lote: number; p_token: string }
        Returns: number
      }
      wa_ext_catalogo: { Args: { p_token: string }; Returns: Json }
      wa_ext_chatbot_ativar: {
        Args: { p_ativo: boolean; p_id: number; p_token: string }
        Returns: undefined
      }
      wa_ext_chatbot_excluir: {
        Args: { p_id: number; p_token: string }
        Returns: undefined
      }
      wa_ext_chatbot_listar: { Args: { p_token: string }; Returns: Json }
      wa_ext_chatbot_salvar: {
        Args: {
          p_ativo: boolean
          p_dados: Json
          p_id: number
          p_nome: string
          p_token: string
        }
        Returns: number
      }
      wa_ext_chatbot_sessao: {
        Args: { p_telefone: string; p_token: string }
        Returns: Json
      }
      wa_ext_chatbot_sessao_salvar: {
        Args: {
          p_bloco: string
          p_estado: string
          p_evento: string
          p_fluxo: number
          p_telefone: string
          p_tentativas: number
          p_token: string
          p_vars: Json
        }
        Returns: undefined
      }
      wa_ext_cliente: {
        Args: { p_telefone: string; p_token: string }
        Returns: Json
      }
      wa_ext_cliente_salvar: {
        Args: { p_dados: Json; p_id: string; p_token: string }
        Returns: Json
      }
      wa_ext_contato_campo_salvar: {
        Args: {
          p_chave: string
          p_origem?: string
          p_telefone: string
          p_token: string
          p_valor: string
        }
        Returns: boolean
      }
      wa_ext_contato_campos: {
        Args: { p_telefone: string; p_token: string }
        Returns: Json
      }
      wa_ext_cupom: {
        Args: { p_codigo: string; p_token: string }
        Returns: Json
      }
      wa_ext_entregador_excluir: {
        Args: { p_id: string; p_token: string }
        Returns: boolean
      }
      wa_ext_entregador_salvar: {
        Args: {
          p_ativo: boolean
          p_id: string
          p_nome: string
          p_telefone: string
          p_token: string
        }
        Returns: string
      }
      wa_ext_entregas: { Args: { p_token: string }; Returns: Json }
      wa_ext_estoque: { Args: { p_token: string }; Returns: Json }
      wa_ext_expedicao: { Args: { p_token: string }; Returns: Json }
      wa_ext_expedicao_despachar: {
        Args: { p_id: string; p_rastreio?: string; p_token: string }
        Returns: Json
      }
      wa_ext_expedicao_separar: {
        Args: { p_ids: string[]; p_marcas?: string[]; p_token: string }
        Returns: number
      }
      wa_ext_followup_feito: {
        Args: { p_feito: boolean; p_pedido: string; p_token: string }
        Returns: boolean
      }
      wa_ext_historico: {
        Args: { p_limite?: number; p_lote?: number; p_token: string }
        Returns: Json
      }
      wa_ext_lote: {
        Args: {
          p_acoes: Json
          p_agendar_para?: string
          p_itens: Json
          p_nome: string
          p_ritmo?: Json
          p_token: string
        }
        Returns: Json
      }
      wa_ext_lotes: {
        Args: { p_limite?: number; p_token: string }
        Returns: Json
      }
      wa_ext_parada_feita: {
        Args: { p_feita: boolean; p_id: string; p_token: string }
        Returns: Json
      }
      wa_ext_pausar_lote: {
        Args: { p_lote: number; p_pausar?: boolean; p_token: string }
        Returns: boolean
      }
      wa_ext_pedido_criar: {
        Args: { p_cliente: Json; p_items: Json; p_order: Json; p_token: string }
        Returns: Json
      }
      wa_ext_pedido_editar: {
        Args: {
          p_id: string
          p_items: Json
          p_order: Json
          p_token: string
          p_versao: string
        }
        Returns: Json
      }
      wa_ext_pedido_enviar: {
        Args: { p_id: string; p_rastreio?: string; p_token: string }
        Returns: Json
      }
      wa_ext_pedido_extra: {
        Args: { p_id: string; p_token: string }
        Returns: Json
      }
      wa_ext_pedido_historico: {
        Args: { p_id: string; p_token: string }
        Returns: Json
      }
      wa_ext_pedido_ler: {
        Args: { p_id: string; p_token: string }
        Returns: Json
      }
      wa_ext_pedido_pagar_entrega: {
        Args: { p_id: string; p_liga?: boolean; p_token: string }
        Returns: Json
      }
      wa_ext_pedido_pago: {
        Args: { p_id: string; p_pago: boolean; p_token: string }
        Returns: boolean
      }
      wa_ext_pedido_rastreio: {
        Args: { p_id: string; p_token: string }
        Returns: Json
      }
      wa_ext_pedido_status: {
        Args: { p_id: string; p_status: string; p_token: string }
        Returns: Json
      }
      wa_ext_pedidos_lista: {
        Args: { p_busca?: string; p_limite?: number; p_token: string }
        Returns: Json
      }
      wa_ext_pegar: {
        Args: { p_limite?: number; p_so_sistema?: boolean; p_token: string }
        Returns: Json
      }
      wa_ext_ping: {
        Args: { p_numero?: string; p_token: string; p_versao?: string }
        Returns: boolean
      }
      wa_ext_pix_autorizar: { Args: { p_token: string }; Returns: boolean }
      wa_ext_pix_cliente: {
        Args: {
          p_cobranca: string
          p_nome: string
          p_telefone: string
          p_token: string
        }
        Returns: boolean
      }
      wa_ext_pix_excluir: {
        Args: { p_excluir?: boolean; p_ids: string[]; p_token: string }
        Returns: number
      }
      wa_ext_pix_lista: { Args: { p_token: string }; Returns: Json }
      wa_ext_rastreios: { Args: { p_token: string }; Returns: Json }
      wa_ext_resposta_excluir: {
        Args: { p_id: number; p_token: string }
        Returns: boolean
      }
      wa_ext_resposta_salvar: {
        Args: {
          p_categoria: string
          p_id: number
          p_midia_base64?: string
          p_midia_nome?: string
          p_texto: string
          p_tipo: string
          p_titulo: string
          p_token: string
        }
        Returns: number
      }
      wa_ext_resposta_usar: {
        Args: { p_id: number; p_token: string }
        Returns: Json
      }
      wa_ext_respostas: { Args: { p_token: string }; Returns: Json }
      wa_ext_resultado: {
        Args: {
          p_erro?: string
          p_id: number
          p_ok: boolean
          p_token: string
          p_wa_msg_id?: string
        }
        Returns: boolean
      }
      wa_ext_rota_arquivar: {
        Args: { p_id: string; p_token: string }
        Returns: boolean
      }
      wa_ext_rota_codigo: {
        Args: { p_id: string; p_token: string }
        Returns: string
      }
      wa_ext_rota_desarquivar: {
        Args: { p_id: string; p_token: string }
        Returns: boolean
      }
      wa_ext_rota_excluir: {
        Args: { p_id: string; p_token: string }
        Returns: boolean
      }
      wa_ext_rota_liberar: {
        Args: { p_id: string; p_liberar: boolean; p_token: string }
        Returns: boolean
      }
      wa_ext_rota_salvar: {
        Args: {
          p_data: string
          p_entregador: string
          p_id: string
          p_liberar?: boolean
          p_nome: string
          p_paradas: Json
          p_token: string
        }
        Returns: Json
      }
      wa_ext_rota_seguranca: {
        Args: {
          p_expira: string
          p_id: string
          p_novo_link: boolean
          p_token: string
        }
        Returns: Json
      }
      wa_ext_status_pedidos: { Args: { p_token: string }; Returns: Json }
      wa_ext_taxa_cartao: { Args: { p_token: string }; Returns: Json }
      wa_ext_taxa_cartao_salvar: {
        Args: { p_cabecalho: string; p_rodape: string; p_token: string }
        Returns: boolean
      }
      wa_status: { Args: { p_id: number; p_token?: string }; Returns: Json }
    }
    Enums: {
      app_role: "admin" | "user"
      comp_freight_type: "fixed" | "per_product" | "per_order"
      delivery_rule_type: "distance" | "fixed"
      discount_type: "none" | "amount" | "percent"
      order_status:
        | "pending"
        | "confirmed"
        | "completed"
        | "cancelled"
        | "received"
        | "separating"
        | "delivering"
        | "delivered"
        | "waiting_client"
        | "dispatched"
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
      app_role: ["admin", "user"],
      comp_freight_type: ["fixed", "per_product", "per_order"],
      delivery_rule_type: ["distance", "fixed"],
      discount_type: ["none", "amount", "percent"],
      order_status: [
        "pending",
        "confirmed",
        "completed",
        "cancelled",
        "received",
        "separating",
        "delivering",
        "delivered",
        "waiting_client",
        "dispatched",
      ],
    },
  },
} as const
