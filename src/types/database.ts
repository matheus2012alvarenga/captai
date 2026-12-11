// Tipos gerados a partir do banco (Supabase MCP → generate_typescript_types).
// Regenerar sempre que uma migration mudar o schema.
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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      campaigns: {
        Row: {
          concluida_em: string | null
          contexto_json: Json
          created_at: string
          filtros_json: Json
          followups_json: Json
          id: string
          instance_ids: string[]
          intervalo_max: number
          intervalo_min: number
          janela_json: Json
          lote_tamanho: number
          nome: string
          pausa_motivo: string | null
          sem_site: boolean
          status: string
          templates_json: Json
          total_leads: number
          updated_at: string
          user_id: string
        }
        Insert: {
          concluida_em?: string | null
          contexto_json: Json
          created_at?: string
          filtros_json: Json
          followups_json?: Json
          id?: string
          instance_ids: string[]
          intervalo_max?: number
          intervalo_min?: number
          janela_json: Json
          lote_tamanho?: number
          nome: string
          pausa_motivo?: string | null
          sem_site?: boolean
          status?: string
          templates_json: Json
          total_leads?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          concluida_em?: string | null
          contexto_json?: Json
          created_at?: string
          filtros_json?: Json
          followups_json?: Json
          id?: string
          instance_ids?: string[]
          intervalo_max?: number
          intervalo_min?: number
          janela_json?: Json
          lote_tamanho?: number
          nome?: string
          pausa_motivo?: string | null
          sem_site?: boolean
          status?: string
          templates_json?: Json
          total_leads?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      leads: {
        Row: {
          origem: string
          email: string | null
          proxima_tarefa: string | null
          proxima_tarefa_em: string | null
          score_motivos: string[]
          fechado_em: string | null
          etapa_em: string
          abordado_em: string | null
          bairro: string | null
          campaign_id: string | null
          cidade: string | null
          company_cnpj: string | null
          conversation_id: string | null
          created_at: string
          etapa_crm: string
          id: string
          nome_empresa: string | null
          notas: string | null
          respondeu_em: string | null
          score: number
          tags: string[]
          telefone: string
          updated_at: string
          user_id: string
          valor_estimado: number | null
        }
        Insert: {
          origem?: string
          email?: string | null
          proxima_tarefa?: string | null
          proxima_tarefa_em?: string | null
          score_motivos?: string[]
          fechado_em?: string | null
          etapa_em?: string
          abordado_em?: string | null
          bairro?: string | null
          campaign_id?: string | null
          cidade?: string | null
          company_cnpj?: string | null
          conversation_id?: string | null
          created_at?: string
          etapa_crm?: string
          id?: string
          nome_empresa?: string | null
          notas?: string | null
          respondeu_em?: string | null
          score?: number
          tags?: string[]
          telefone: string
          updated_at?: string
          user_id: string
          valor_estimado?: number | null
        }
        Update: {
          origem?: string
          email?: string | null
          proxima_tarefa?: string | null
          proxima_tarefa_em?: string | null
          score_motivos?: string[]
          fechado_em?: string | null
          etapa_em?: string
          abordado_em?: string | null
          bairro?: string | null
          campaign_id?: string | null
          cidade?: string | null
          company_cnpj?: string | null
          conversation_id?: string | null
          created_at?: string
          etapa_crm?: string
          id?: string
          nome_empresa?: string | null
          notas?: string | null
          respondeu_em?: string | null
          score?: number
          tags?: string[]
          telefone?: string
          updated_at?: string
          user_id?: string
          valor_estimado?: number | null
        }
        Relationships: [
          { foreignKeyName: "leads_conversation_id_fkey"; columns: ["conversation_id"]; isOneToOne: false; referencedRelation: "conversations"; referencedColumns: ["id"] },
          { foreignKeyName: "leads_campaign_id_fkey"; columns: ["campaign_id"]; isOneToOne: false; referencedRelation: "campaigns"; referencedColumns: ["id"] },
        ]
      }
      cidades_disponiveis: {
        Row: {
          atualizado_em: string
          municipio: string
          municipio_ibge: number
          total: number
          uf: string
        }
        Insert: {
          atualizado_em?: string
          municipio: string
          municipio_ibge: number
          total: number
          uf: string
        }
        Update: {
          atualizado_em?: string
          municipio?: string
          municipio_ibge?: number
          total?: number
          uf?: string
        }
        Relationships: []
      }
      conversations: {
        Row: {
          assumida: boolean
          classificacao: string | null
          classificacao_manual: boolean
          classificacao_motivo: string | null
          classificada_em: string | null
          company_cnpj: string | null
          contato_nome: string | null
          created_at: string
          id: string
          instance_id: string
          nao_lidas: number
          telefone: string
          ultima_mensagem: string | null
          ultima_mensagem_em: string | null
          updated_at: string
          user_id: string
          wa_jid: string | null
        }
        Insert: {
          assumida?: boolean
          classificacao?: string | null
          classificacao_manual?: boolean
          classificacao_motivo?: string | null
          classificada_em?: string | null
          company_cnpj?: string | null
          contato_nome?: string | null
          created_at?: string
          id?: string
          instance_id: string
          nao_lidas?: number
          telefone: string
          ultima_mensagem?: string | null
          ultima_mensagem_em?: string | null
          updated_at?: string
          user_id: string
          wa_jid?: string | null
        }
        Update: {
          assumida?: boolean
          classificacao?: string | null
          classificacao_manual?: boolean
          classificacao_motivo?: string | null
          classificada_em?: string | null
          company_cnpj?: string | null
          contato_nome?: string | null
          created_at?: string
          id?: string
          instance_id?: string
          nao_lidas?: number
          telefone?: string
          ultima_mensagem?: string | null
          ultima_mensagem_em?: string | null
          updated_at?: string
          user_id?: string
          wa_jid?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "conversations_instance_id_fkey"
            columns: ["instance_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_instances"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          classificacao: string | null
          conteudo: string
          conversation_id: string
          created_at: string
          direcao: string
          entregue_em: string | null
          enviada_em: string | null
          erro: string | null
          id: string
          instance_id: string
          lida_em: string | null
          status: string
          user_id: string
          wa_message_id: string | null
        }
        Insert: {
          classificacao?: string | null
          conteudo?: string
          conversation_id: string
          created_at?: string
          direcao: string
          entregue_em?: string | null
          enviada_em?: string | null
          erro?: string | null
          id?: string
          instance_id: string
          lida_em?: string | null
          status?: string
          user_id: string
          wa_message_id?: string | null
        }
        Update: {
          classificacao?: string | null
          conteudo?: string
          conversation_id?: string
          created_at?: string
          direcao?: string
          entregue_em?: string | null
          enviada_em?: string | null
          erro?: string | null
          id?: string
          instance_id?: string
          lida_em?: string | null
          status?: string
          user_id?: string
          wa_message_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_instance_id_fkey"
            columns: ["instance_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_instances"
            referencedColumns: ["id"]
          },
        ]
      }
      opt_outs: {
        Row: {
          conversation_id: string | null
          created_at: string
          motivo: string | null
          origem: string
          telefone: string
          user_id: string | null
        }
        Insert: {
          conversation_id?: string | null
          created_at?: string
          motivo?: string | null
          origem?: string
          telefone: string
          user_id?: string | null
        }
        Update: {
          conversation_id?: string | null
          created_at?: string
          motivo?: string | null
          origem?: string
          telefone?: string
          user_id?: string | null
        }
        Relationships: []
      }
      quick_replies: {
        Row: { created_at: string; id: string; texto: string; titulo: string; user_id: string }
        Insert: { created_at?: string; id?: string; texto: string; titulo: string; user_id: string }
        Update: { created_at?: string; id?: string; texto?: string; titulo?: string; user_id?: string }
        Relationships: []
      }
      send_queue: {
        Row: {
          campaign_id: string | null
          followup_index: number
          is_template: boolean
          variaveis: Json | null
          agendado_para: string
          created_at: string
          erro: string | null
          id: string
          instance_id: string
          lead_id: string | null
          mensagem: string
          message_id: string | null
          processado_em: string | null
          status: string
          telefone: string
          tentativas: number
          tipo: string
          user_id: string
        }
        Insert: {
          campaign_id?: string | null
          followup_index?: number
          is_template?: boolean
          variaveis?: Json | null
          agendado_para?: string
          created_at?: string
          erro?: string | null
          id?: string
          instance_id: string
          lead_id?: string | null
          mensagem: string
          message_id?: string | null
          processado_em?: string | null
          status?: string
          telefone: string
          tentativas?: number
          tipo?: string
          user_id: string
        }
        Update: {
          campaign_id?: string | null
          followup_index?: number
          is_template?: boolean
          variaveis?: Json | null
          agendado_para?: string
          created_at?: string
          erro?: string | null
          id?: string
          instance_id?: string
          lead_id?: string | null
          mensagem?: string
          message_id?: string | null
          processado_em?: string | null
          status?: string
          telefone?: string
          tentativas?: number
          tipo?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "send_queue_instance_id_fkey"
            columns: ["instance_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_instances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "send_queue_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_instances: {
        Row: {
          aquecimento_dia: number
          conectado_em: string | null
          created_at: string
          enviados_dia: string | null
          enviados_hoje: number
          id: string
          limite_diario: number
          nome: string
          numero: string | null
          qr_atualizado_em: string | null
          qr_code: string | null
          status: string
          ultimo_envio_em: string | null
          ultimo_erro: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          aquecimento_dia?: number
          conectado_em?: string | null
          created_at?: string
          enviados_dia?: string | null
          enviados_hoje?: number
          id?: string
          limite_diario?: number
          nome?: string
          numero?: string | null
          qr_atualizado_em?: string | null
          qr_code?: string | null
          status?: string
          ultimo_envio_em?: string | null
          ultimo_erro?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          aquecimento_dia?: number
          conectado_em?: string | null
          created_at?: string
          enviados_dia?: string | null
          enviados_hoje?: number
          id?: string
          limite_diario?: number
          nome?: string
          numero?: string | null
          qr_atualizado_em?: string | null
          qr_code?: string | null
          status?: string
          ultimo_envio_em?: string | null
          ultimo_erro?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      worker_status: {
        Row: {
          id: string
          instancias_ativas: number
          versao: string | null
          visto_em: string
        }
        Insert: {
          id?: string
          instancias_ativas?: number
          versao?: string | null
          visto_em?: string
        }
        Update: {
          id?: string
          instancias_ativas?: number
          versao?: string | null
          visto_em?: string
        }
        Relationships: []
      }
      cnae_aliases: {
        Row: {
          categoria: string
          cnaes: string[]
          nome: string
          slug: string
          termos: string[]
        }
        Insert: {
          categoria: string
          cnaes: string[]
          nome: string
          slug: string
          termos: string[]
        }
        Update: {
          categoria?: string
          cnaes?: string[]
          nome?: string
          slug?: string
          termos?: string[]
        }
        Relationships: []
      }
      companies: {
        Row: {
          atualizado_em: string
          bairro: string | null
          cep: string | null
          cnae_principal: string
          cnpj: string
          data_abertura: string | null
          ddd1: number | null
          ddd2: number | null
          email: string | null
          has_website: boolean | null
          website_url: string | null
          site_motivo: string | null
          site_verificado_em: string | null
          is_celular: boolean
          logradouro: string | null
          matriz: boolean
          municipio: string
          municipio_ibge: number | null
          nome_fantasia: string | null
          numero: string | null
          porte: string | null
          razao_social: string | null
          ref_mes: string
          telefone: string
          telefone1: string | null
          telefone2: string | null
          uf: string
        }
        Insert: {
          atualizado_em?: string
          bairro?: string | null
          cep?: string | null
          cnae_principal: string
          cnpj: string
          data_abertura?: string | null
          ddd1?: number | null
          ddd2?: number | null
          email?: string | null
          has_website?: boolean | null
          website_url?: string | null
          site_motivo?: string | null
          site_verificado_em?: string | null
          is_celular?: boolean
          logradouro?: string | null
          matriz?: boolean
          municipio: string
          municipio_ibge?: number | null
          nome_fantasia?: string | null
          numero?: string | null
          porte?: string | null
          razao_social?: string | null
          ref_mes: string
          telefone: string
          telefone1?: string | null
          telefone2?: string | null
          uf: string
        }
        Update: {
          atualizado_em?: string
          bairro?: string | null
          cep?: string | null
          cnae_principal?: string
          cnpj?: string
          data_abertura?: string | null
          ddd1?: number | null
          ddd2?: number | null
          email?: string | null
          has_website?: boolean | null
          website_url?: string | null
          site_motivo?: string | null
          site_verificado_em?: string | null
          is_celular?: boolean
          logradouro?: string | null
          matriz?: boolean
          municipio?: string
          municipio_ibge?: number | null
          nome_fantasia?: string | null
          numero?: string | null
          porte?: string | null
          razao_social?: string | null
          ref_mes?: string
          telefone?: string
          telefone1?: string | null
          telefone2?: string | null
          uf?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          diferencial: string | null
          empresa: string | null
          id: string
          nome: string | null
          o_que_vende: string | null
          oferta: string | null
          onboarding_completo: boolean
          onboarding_passo: number
          ticket_medio: number | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          diferencial?: string | null
          empresa?: string | null
          id: string
          nome?: string | null
          o_que_vende?: string | null
          oferta?: string | null
          onboarding_completo?: boolean
          onboarding_passo?: number
          ticket_medio?: number | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          diferencial?: string | null
          empresa?: string | null
          id?: string
          nome?: string | null
          o_que_vende?: string | null
          oferta?: string | null
          onboarding_completo?: boolean
          onboarding_passo?: number
          ticket_medio?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      receita_imports: {
        Row: {
          concluido_em: string
          id: number
          iniciado_em: string
          ref_mes: string
          removidas: number
          tamanho_mb: number | null
          total: number
          ufs: string[]
        }
        Insert: {
          concluido_em?: string
          id?: never
          iniciado_em: string
          ref_mes: string
          removidas?: number
          tamanho_mb?: number | null
          total: number
          ufs: string[]
        }
        Update: {
          concluido_em?: string
          id?: never
          iniciado_em?: string
          ref_mes?: string
          removidas?: number
          tamanho_mb?: number | null
          total?: number
          ufs?: string[]
        }
        Relationships: []
      }
      search_preferences: {
        Row: {
          abertura: string
          bairros: string[]
          excluir_abordadas: boolean
          municipio: string | null
          municipio_ibge: number | null
          nicho: string | null
          portes: string[]
          sem_site: boolean
          so_celular: boolean
          so_matriz: boolean
          uf: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          abertura?: string
          bairros?: string[]
          excluir_abordadas?: boolean
          municipio?: string | null
          municipio_ibge?: number | null
          nicho?: string | null
          portes?: string[]
          sem_site?: boolean
          so_celular?: boolean
          so_matriz?: boolean
          uf?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          abertura?: string
          bairros?: string[]
          excluir_abordadas?: boolean
          municipio?: string | null
          municipio_ibge?: number | null
          nicho?: string | null
          portes?: string[]
          sem_site?: boolean
          so_celular?: boolean
          so_matriz?: boolean
          uf?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      stripe_events: {
        Row: {
          id: string
          received_at: string
          type: string
        }
        Insert: {
          id: string
          received_at?: string
          type: string
        }
        Update: {
          id?: string
          received_at?: string
          type?: string
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          cancel_at_period_end: boolean
          cortesia: boolean
          created_at: string
          current_period_end: string | null
          id: string
          intervalo: string | null
          plano: string | null
          price_id: string | null
          status: string
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          trial_end: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          cancel_at_period_end?: boolean
          cortesia?: boolean
          created_at?: string
          current_period_end?: string | null
          id?: string
          intervalo?: string | null
          plano?: string | null
          price_id?: string | null
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          trial_end?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          cancel_at_period_end?: boolean
          cortesia?: boolean
          created_at?: string
          current_period_end?: string | null
          id?: string
          intervalo?: string | null
          plano?: string | null
          price_id?: string | null
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          trial_end?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      usage: {
        Row: {
          created_at: string
          empresas_usadas: number
          id: string
          mensagens_enviadas: number
          periodo: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          empresas_usadas?: number
          id?: string
          mensagens_enviadas?: number
          periodo?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          empresas_usadas?: number
          id?: string
          mensagens_enviadas?: number
          periodo?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      campaign_create: {
        Args: {
          p_aberta_ate: string | null
          p_aberta_desde: string | null
          p_bairros: string[]
          p_cnaes: string[]
          p_contexto: Json
          p_excluir_abordadas: boolean
          p_filtros: Json
          p_followups: Json
          p_instance_ids: string[]
          p_intervalo_max: number
          p_intervalo_min: number
          p_janela: Json
          p_limite_empresas: number
          p_lote: number
          p_max_campanhas: number
          p_municipio_ibge: number
          p_nome: string
          p_portes: string[]
          p_quantidade: number
          p_sem_site?: boolean
          p_so_celular: boolean
          p_so_matriz: boolean
          p_templates: Json
          p_user: string
        }
        Returns: { campaign_id: string; total: number }[]
      }
      campaign_metrics: {
        Args: never
        Returns: {
          campaign_id: string
          enviadas: number
          entregues: number
          falhas: number
          followups_agendados: number
          interessados: number
          lidas: number
          pendentes: number
          processadas: number
          proximo_followup: string | null
          respondidas: number
          sem_whatsapp: number
          com_site: number
          total: number
          ultimo_envio: string | null
        }[]
      }
      campaign_set_status: { Args: { p_acao: string; p_id: string }; Returns: undefined }
      worker_campaign_refresh: { Args: { p_campaign: string }; Returns: string }
      worker_campaign_sent: { Args: { p_conversation: string; p_item: string; p_message: string }; Returns: undefined }
      worker_lead_replied: { Args: { p_conversation: string }; Returns: number }
      worker_campaign_skip_site: { Args: { p_item: string; p_url: string | null }; Returns: undefined }
      worker_claim_site_checks: {
        Args: { p_limit?: number }
        Returns: { cnpj: string; nome_fantasia: string | null; razao_social: string | null; email: string | null; telefone: string }[]
      }
      worker_save_site_check: { Args: { p_cnpj: string; p_has: boolean | null; p_url: string | null; p_motivo: string }; Returns: undefined }
      site_enqueue: { Args: { p_cnpjs: string[]; p_prioridade?: number }; Returns: number }
      sites_enqueue_search: {
        Args: { p_municipio_ibge: number; p_cnaes: string[]; p_bairros?: string[]; p_so_celular?: boolean; p_limit?: number }
        Returns: number
      }
      worker_classify_message: { Args: { p_message: string; p_class: string; p_motivo: string | null }; Returns: string | null }
      inbox_set_classificacao: { Args: { p_conversation: string; p_class: string }; Returns: undefined }
      inbox_mark_read: { Args: { p_conversation: string }; Returns: undefined }
      inbox_set_assumida: { Args: { p_conversation: string; p_assumida: boolean }; Returns: number }
      contacts_import: { Args: { p_rows: Json }; Returns: { inseridos: number; repetidos: number; bloqueados: number }[] }
      crm_dashboard: { Args: Record<PropertyKey, never>; Returns: Json }
      crm_stage_counts: { Args: { p_campaign?: string | null; p_busca?: string | null }; Returns: { etapa: string; total: number; valor: number }[] }
      inbox_send: { Args: { p_conversation: string; p_texto: string }; Returns: string }
      br_phone_variants: { Args: { p: string }; Returns: string[] }
      worker_next_campaign_item: {
        Args: { p_instance: string }
        Returns: {
          campaign_id: string | null
          followup_index: number
          is_template: boolean
          variaveis: Json | null
          agendado_para: string
          created_at: string
          erro: string | null
          id: string
          instance_id: string
          lead_id: string | null
          mensagem: string
          message_id: string | null
          processado_em: string | null
          status: string
          telefone: string
          tentativas: number
          tipo: string
          user_id: string
        }[]
        SetofOptions: { from: "*"; to: "send_queue"; isOneToOne: false; isSetofReturn: true }
      }
      worker_pending_campaign_items: { Args: { p_instance: string }; Returns: number }
      refresh_cidades_disponiveis: { Args: never; Returns: number }
      whatsapp_create_instance: { Args: { p_nome?: string }; Returns: string }
      whatsapp_limite_instancias: { Args: { p_user: string }; Returns: number }
      whatsapp_remove: { Args: { p_id: string }; Returns: undefined }
      whatsapp_rename: { Args: { p_id: string; p_nome: string }; Returns: undefined }
      whatsapp_request_logout: { Args: { p_id: string }; Returns: undefined }
      whatsapp_request_qr: { Args: { p_id: string }; Returns: undefined }
      whatsapp_send_test: { Args: { p_id: string; p_telefone: string; p_texto: string }; Returns: string }
      worker_claim_queue: {
        Args: { p_instance_ids: string[]; p_limit?: number }
        Returns: {
          campaign_id: string | null
          followup_index: number
          is_template: boolean
          variaveis: Json | null
          agendado_para: string
          created_at: string
          erro: string | null
          id: string
          instance_id: string
          lead_id: string | null
          mensagem: string
          message_id: string | null
          processado_em: string | null
          status: string
          telefone: string
          tentativas: number
          tipo: string
          user_id: string
        }[]
        SetofOptions: { from: "*"; to: "send_queue"; isOneToOne: false; isSetofReturn: true }
      }
      worker_count_send: { Args: { p_instance: string }; Returns: number }
      companies_delete_stale: {
        Args: { p_ref_mes: string; p_ufs: string[] }
        Returns: number
      }
      consume_usage: {
        Args: {
          p_empresas?: number
          p_limite_empresas?: number
          p_mensagens?: number
          p_user_id: string
        }
        Returns: {
          ok: boolean
          total_empresas: number
          total_mensagens: number
        }[]
      }
      has_active_subscription: { Args: never; Returns: boolean }
      list_bairros: {
        Args: { p_cnaes?: string[]; p_limit?: number; p_municipio_ibge: number }
        Returns: {
          bairro: string
          total: number
        }[]
      }
      list_cidades_disponiveis: {
        Args: never
        Returns: {
          municipio: string
          municipio_ibge: number
          total: number
          uf: string
        }[]
      }
      receita_storage_stats: {
        Args: never
        Returns: {
          banco_mb: number
          companies_linhas: number
          companies_mb: number
        }[]
      }
      search_companies: {
        Args: {
          p_aberta_ate?: string
          p_aberta_desde?: string
          p_bairros?: string[]
          p_cnaes: string[]
          p_excluir_cnpjs?: string[]
          p_limit?: number
          p_municipio_ibge: number
          p_offset?: number
          p_portes?: string[]
          p_sem_site?: boolean
          p_so_celular?: boolean
          p_so_matriz?: boolean
        }
        Returns: {
          bairro: string
          cep: string
          cnae_principal: string
          cnpj: string
          data_abertura: string
          email: string
          has_website: boolean | null
          website_url: string | null
          is_celular: boolean
          logradouro: string
          matriz: boolean
          municipio: string
          nome_fantasia: string
          numero: string
          porte: string
          razao_social: string
          telefone: string
          total: number
          uf: string
        }[]
      }
    }
    Enums: {
      [_ in never]: never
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
