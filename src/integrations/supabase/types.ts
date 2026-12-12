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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      app_counters: {
        Row: {
          key: string
          secretaria_id: string
          value: number
        }
        ComputedFields: never
        Insert: {
          key: string
          secretaria_id?: string
          value?: number
        }
        Update: {
          key?: string
          secretaria_id?: string
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "app_counters_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
        ]
      }
      associacao_atendimentos: {
        Row: {
          area_ha: number | null
          associacao_id: string
          combustivel_litros: number | null
          created_at: string
          created_by: string | null
          data_atendimento: string
          demand_type_id: string
          horas: number | null
          id: string
          machinery_id: string | null
          observacao: string | null
          producer_id: string | null
          produtor_nome: string | null
          secretaria_id: string
          settlement_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          area_ha?: number | null
          associacao_id: string
          combustivel_litros?: number | null
          created_at?: string
          created_by?: string | null
          data_atendimento: string
          demand_type_id: string
          horas?: number | null
          id?: string
          machinery_id?: string | null
          observacao?: string | null
          producer_id?: string | null
          produtor_nome?: string | null
          secretaria_id?: string
          settlement_id?: string | null
          updated_at?: string
        }
        Update: {
          area_ha?: number | null
          associacao_id?: string
          combustivel_litros?: number | null
          created_at?: string
          created_by?: string | null
          data_atendimento?: string
          demand_type_id?: string
          horas?: number | null
          id?: string
          machinery_id?: string | null
          observacao?: string | null
          producer_id?: string | null
          produtor_nome?: string | null
          secretaria_id?: string
          settlement_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "associacao_atendimentos_associacao_id_fkey"
            columns: ["associacao_id"]
            isOneToOne: false
            referencedRelation: "associacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "associacao_atendimentos_demand_type_id_fkey"
            columns: ["demand_type_id"]
            isOneToOne: false
            referencedRelation: "demand_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "associacao_atendimentos_machinery_id_fkey"
            columns: ["machinery_id"]
            isOneToOne: false
            referencedRelation: "machinery"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "associacao_atendimentos_producer_id_fkey"
            columns: ["producer_id"]
            isOneToOne: false
            referencedRelation: "producers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "associacao_atendimentos_producer_id_fkey"
            columns: ["producer_id"]
            isOneToOne: false
            referencedRelation: "producers_cpf_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "associacao_atendimentos_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "associacao_atendimentos_settlement_id_fkey"
            columns: ["settlement_id"]
            isOneToOne: false
            referencedRelation: "settlements"
            referencedColumns: ["id"]
          },
        ]
      }
      associacao_cessoes: {
        Row: {
          associacao_id: string
          created_at: string
          created_by: string | null
          data_cessao: string
          data_devolucao: string | null
          id: string
          machinery_id: string
          observacao: string | null
          secretaria_id: string
          termo_nome: string | null
          termo_path: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          associacao_id: string
          created_at?: string
          created_by?: string | null
          data_cessao: string
          data_devolucao?: string | null
          id?: string
          machinery_id: string
          observacao?: string | null
          secretaria_id?: string
          termo_nome?: string | null
          termo_path?: string | null
          updated_at?: string
        }
        Update: {
          associacao_id?: string
          created_at?: string
          created_by?: string | null
          data_cessao?: string
          data_devolucao?: string | null
          id?: string
          machinery_id?: string
          observacao?: string | null
          secretaria_id?: string
          termo_nome?: string | null
          termo_path?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "associacao_cessoes_associacao_id_fkey"
            columns: ["associacao_id"]
            isOneToOne: false
            referencedRelation: "associacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "associacao_cessoes_machinery_id_fkey"
            columns: ["machinery_id"]
            isOneToOne: false
            referencedRelation: "machinery"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "associacao_cessoes_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
        ]
      }
      associacao_checklist_itens: {
        Row: {
          ativo: boolean
          categoria: string
          codigo: string | null
          como_obter: string | null
          created_at: string
          descricao: string | null
          id: string
          link_oficial: string | null
          nome: string
          obrigatorio: boolean
          ordem: number
          secretaria_id: string
          tem_validade: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          categoria: string
          codigo?: string | null
          como_obter?: string | null
          created_at?: string
          descricao?: string | null
          id?: string
          link_oficial?: string | null
          nome: string
          obrigatorio?: boolean
          ordem?: number
          secretaria_id?: string
          tem_validade?: boolean
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          categoria?: string
          codigo?: string | null
          como_obter?: string | null
          created_at?: string
          descricao?: string | null
          id?: string
          link_oficial?: string | null
          nome?: string
          obrigatorio?: boolean
          ordem?: number
          secretaria_id?: string
          tem_validade?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "associacao_checklist_itens_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
        ]
      }
      associacao_dispensas: {
        Row: {
          associacao_id: string
          created_at: string
          criado_por: string | null
          item_id: string
          motivo: string
          secretaria_id: string
        }
        ComputedFields: never
        Insert: {
          associacao_id: string
          created_at?: string
          criado_por?: string | null
          item_id: string
          motivo: string
          secretaria_id?: string
        }
        Update: {
          associacao_id?: string
          created_at?: string
          criado_por?: string | null
          item_id?: string
          motivo?: string
          secretaria_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "associacao_dispensas_associacao_id_fkey"
            columns: ["associacao_id"]
            isOneToOne: false
            referencedRelation: "associacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "associacao_dispensas_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "associacao_checklist_itens"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "associacao_dispensas_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
        ]
      }
      associacao_documentos: {
        Row: {
          arquivo_nome: string | null
          arquivo_path: string | null
          arquivo_tamanho: number | null
          associacao_id: string
          created_at: string
          data_emissao: string | null
          data_validade: string | null
          enviado_por: string | null
          id: string
          item_id: string | null
          numero: string | null
          observacao: string | null
          secretaria_id: string
          titulo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          arquivo_nome?: string | null
          arquivo_path?: string | null
          arquivo_tamanho?: number | null
          associacao_id: string
          created_at?: string
          data_emissao?: string | null
          data_validade?: string | null
          enviado_por?: string | null
          id?: string
          item_id?: string | null
          numero?: string | null
          observacao?: string | null
          secretaria_id?: string
          titulo: string
          updated_at?: string
        }
        Update: {
          arquivo_nome?: string | null
          arquivo_path?: string | null
          arquivo_tamanho?: number | null
          associacao_id?: string
          created_at?: string
          data_emissao?: string | null
          data_validade?: string | null
          enviado_por?: string | null
          id?: string
          item_id?: string | null
          numero?: string | null
          observacao?: string | null
          secretaria_id?: string
          titulo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "associacao_documentos_associacao_id_fkey"
            columns: ["associacao_id"]
            isOneToOne: false
            referencedRelation: "associacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "associacao_documentos_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "associacao_checklist_itens"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "associacao_documentos_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
        ]
      }
      associacoes: {
        Row: {
          cnpj: string | null
          created_at: string
          created_by: string | null
          data_fundacao: string | null
          email: string | null
          endereco: string | null
          id: string
          mandato_fim: string | null
          mandato_inicio: string | null
          nome: string
          numero_associados: number | null
          observacoes: string | null
          presidente_nome: string | null
          presidente_telefone: string | null
          secretaria_id: string
          settlement_id: string | null
          sigla: string | null
          situacao: string
          telefone: string | null
          tipo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cnpj?: string | null
          created_at?: string
          created_by?: string | null
          data_fundacao?: string | null
          email?: string | null
          endereco?: string | null
          id?: string
          mandato_fim?: string | null
          mandato_inicio?: string | null
          nome: string
          numero_associados?: number | null
          observacoes?: string | null
          presidente_nome?: string | null
          presidente_telefone?: string | null
          secretaria_id?: string
          settlement_id?: string | null
          sigla?: string | null
          situacao?: string
          telefone?: string | null
          tipo?: string
          updated_at?: string
        }
        Update: {
          cnpj?: string | null
          created_at?: string
          created_by?: string | null
          data_fundacao?: string | null
          email?: string | null
          endereco?: string | null
          id?: string
          mandato_fim?: string | null
          mandato_inicio?: string | null
          nome?: string
          numero_associados?: number | null
          observacoes?: string | null
          presidente_nome?: string | null
          presidente_telefone?: string | null
          secretaria_id?: string
          settlement_id?: string | null
          sigla?: string | null
          situacao?: string
          telefone?: string | null
          tipo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "associacoes_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "associacoes_settlement_id_fkey"
            columns: ["settlement_id"]
            isOneToOne: false
            referencedRelation: "settlements"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_log: {
        Row: {
          action: string
          actor_id: string | null
          changed_at: string
          changed_fields: string[] | null
          id: string
          new_data: Json | null
          old_data: Json | null
          record_id: string | null
          secretaria_id: string
          table_name: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          changed_at?: string
          changed_fields?: string[] | null
          id?: string
          new_data?: Json | null
          old_data?: Json | null
          record_id?: string | null
          secretaria_id?: string
          table_name: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          changed_at?: string
          changed_fields?: string[] | null
          id?: string
          new_data?: Json | null
          old_data?: Json | null
          record_id?: string | null
          secretaria_id?: string
          table_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_log_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
        ]
      }
      backup_correcoes_atendimentos: {
        Row: {
          correcao: string
          dados_antigos: NonNullable<Json>
          feito_em: string
          registro_id: string
          secretaria_id: string
          tabela: string
        }
        ComputedFields: never
        Insert: {
          correcao: string
          dados_antigos: NonNullable<Json>
          feito_em?: string
          registro_id: string
          secretaria_id?: string
          tabela: string
        }
        Update: {
          correcao?: string
          dados_antigos?: NonNullable<Json>
          feito_em?: string
          registro_id?: string
          secretaria_id?: string
          tabela?: string
        }
        Relationships: [
          {
            foreignKeyName: "backup_correcoes_atendimentos_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
        ]
      }
      backup_grade_pa_maquina: {
        Row: {
          backed_up_at: string
          old_machinery_id: string | null
          old_operator_id: string | null
          secretaria_id: string
          service_id: string
        }
        ComputedFields: never
        Insert: {
          backed_up_at?: string
          old_machinery_id?: string | null
          old_operator_id?: string | null
          secretaria_id?: string
          service_id: string
        }
        Update: {
          backed_up_at?: string
          old_machinery_id?: string | null
          old_operator_id?: string | null
          secretaria_id?: string
          service_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "backup_grade_pa_maquina_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
        ]
      }
      backup_localizacao_produtor: {
        Row: {
          alvo: string
          alvo_id: string
          backed_up_at: string
          old_latitude: number | null
          old_longitude: number | null
          secretaria_id: string
        }
        ComputedFields: never
        Insert: {
          alvo: string
          alvo_id: string
          backed_up_at?: string
          old_latitude?: number | null
          old_longitude?: number | null
          secretaria_id?: string
        }
        Update: {
          alvo?: string
          alvo_id?: string
          backed_up_at?: string
          old_latitude?: number | null
          old_longitude?: number | null
          secretaria_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "backup_localizacao_produtor_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
        ]
      }
      backup_pa_sao_vicente: {
        Row: {
          dados_antigos: NonNullable<Json>
          feito_em: string
          registro_id: string
          secretaria_id: string
          tabela: string
        }
        ComputedFields: never
        Insert: {
          dados_antigos: NonNullable<Json>
          feito_em?: string
          registro_id: string
          secretaria_id?: string
          tabela: string
        }
        Update: {
          dados_antigos?: NonNullable<Json>
          feito_em?: string
          registro_id?: string
          secretaria_id?: string
          tabela?: string
        }
        Relationships: [
          {
            foreignKeyName: "backup_pa_sao_vicente_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
        ]
      }
      backup_pc_area_05: {
        Row: {
          backed_up_at: string
          old_worked_area: number | null
          secretaria_id: string
          service_id: string
        }
        ComputedFields: never
        Insert: {
          backed_up_at?: string
          old_worked_area?: number | null
          secretaria_id?: string
          service_id: string
        }
        Update: {
          backed_up_at?: string
          old_worked_area?: number | null
          secretaria_id?: string
          service_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "backup_pc_area_05_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
        ]
      }
      backup_pc_xavante_antoniel: {
        Row: {
          backed_up_at: string
          old_machinery_id: string | null
          old_operator_id: string | null
          secretaria_id: string
          service_id: string
        }
        ComputedFields: never
        Insert: {
          backed_up_at?: string
          old_machinery_id?: string | null
          old_operator_id?: string | null
          secretaria_id?: string
          service_id: string
        }
        Update: {
          backed_up_at?: string
          old_machinery_id?: string | null
          old_operator_id?: string | null
          secretaria_id?: string
          service_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "backup_pc_xavante_antoniel_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
        ]
      }
      backup_unificacao_produtores: {
        Row: {
          desfeito_em: string | null
          id: string
          manter_id: string
          movidos: NonNullable<Json>
          removido: NonNullable<Json>
          secretaria_id: string
          unificado_em: string
          unificado_por: string | null
        }
        ComputedFields: never
        Insert: {
          desfeito_em?: string | null
          id?: string
          manter_id: string
          movidos: NonNullable<Json>
          removido: NonNullable<Json>
          secretaria_id?: string
          unificado_em?: string
          unificado_por?: string | null
        }
        Update: {
          desfeito_em?: string | null
          id?: string
          manter_id?: string
          movidos?: NonNullable<Json>
          removido?: NonNullable<Json>
          secretaria_id?: string
          unificado_em?: string
          unificado_por?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "backup_unificacao_produtores_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
        ]
      }
      backup_unificar_calcario: {
        Row: {
          dados_antigos: NonNullable<Json>
          feito_em: string
          registro_id: string
          secretaria_id: string
          tabela: string
        }
        ComputedFields: never
        Insert: {
          dados_antigos: NonNullable<Json>
          feito_em?: string
          registro_id: string
          secretaria_id?: string
          tabela: string
        }
        Update: {
          dados_antigos?: NonNullable<Json>
          feito_em?: string
          registro_id?: string
          secretaria_id?: string
          tabela?: string
        }
        Relationships: [
          {
            foreignKeyName: "backup_unificar_calcario_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
        ]
      }
      condutores: {
        Row: {
          cnh_categoria: string | null
          cnh_numero: string | null
          cnh_validade: string | null
          cpf: string | null
          created_at: string
          id: string
          is_active: boolean
          matricula: string | null
          name: string
          operator_id: string | null
          secretaria_id: string
          telefone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cnh_categoria?: string | null
          cnh_numero?: string | null
          cnh_validade?: string | null
          cpf?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          matricula?: string | null
          name: string
          operator_id?: string | null
          secretaria_id?: string
          telefone?: string | null
          updated_at?: string
        }
        Update: {
          cnh_categoria?: string | null
          cnh_numero?: string | null
          cnh_validade?: string | null
          cpf?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          matricula?: string | null
          name?: string
          operator_id?: string | null
          secretaria_id?: string
          telefone?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "condutores_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
        ]
      }
      deliveries: {
        Row: {
          completed_at: string | null
          created_at: string | null
          created_by: string | null
          delivery_date_end: string | null
          delivery_date_start: string | null
          demand_type_id: string
          id: string
          notes: string | null
          producer_id: string
          quantity: number
          secretaria_id: string
          settlement_id: string | null
          status: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string | null
          created_by?: string | null
          delivery_date_end?: string | null
          delivery_date_start?: string | null
          demand_type_id: string
          id?: string
          notes?: string | null
          producer_id: string
          quantity: number
          secretaria_id?: string
          settlement_id?: string | null
          status?: string
          updated_at?: string | null
        }
        Update: {
          completed_at?: string | null
          created_at?: string | null
          created_by?: string | null
          delivery_date_end?: string | null
          delivery_date_start?: string | null
          demand_type_id?: string
          id?: string
          notes?: string | null
          producer_id?: string
          quantity?: number
          secretaria_id?: string
          settlement_id?: string | null
          status?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "deliveries_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deliveries_demand_type_id_fkey"
            columns: ["demand_type_id"]
            isOneToOne: false
            referencedRelation: "demand_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deliveries_producer_id_fkey"
            columns: ["producer_id"]
            isOneToOne: false
            referencedRelation: "producers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deliveries_producer_id_fkey"
            columns: ["producer_id"]
            isOneToOne: false
            referencedRelation: "producers_cpf_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deliveries_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deliveries_settlement_id_fkey"
            columns: ["settlement_id"]
            isOneToOne: false
            referencedRelation: "settlements"
            referencedColumns: ["id"]
          },
        ]
      }
      delivery_documents: {
        Row: {
          created_at: string
          delivery_id: string
          file_name: string
          file_path: string
          id: string
          mime_type: string
          secretaria_id: string
          size_bytes: number | null
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          delivery_id: string
          file_name: string
          file_path: string
          id?: string
          mime_type: string
          secretaria_id?: string
          size_bytes?: number | null
          uploaded_by?: string | null
        }
        Update: {
          created_at?: string
          delivery_id?: string
          file_name?: string
          file_path?: string
          id?: string
          mime_type?: string
          secretaria_id?: string
          size_bytes?: number | null
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "delivery_documents_delivery_id_fkey"
            columns: ["delivery_id"]
            isOneToOne: false
            referencedRelation: "deliveries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "delivery_documents_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
        ]
      }
      delivery_items: {
        Row: {
          created_at: string
          delivery_id: string
          id: string
          lot_id: string
          quantity: number
          secretaria_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          delivery_id: string
          id?: string
          lot_id: string
          quantity: number
          secretaria_id?: string
        }
        Update: {
          created_at?: string
          delivery_id?: string
          id?: string
          lot_id?: string
          quantity?: number
          secretaria_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "delivery_items_delivery_id_fkey"
            columns: ["delivery_id"]
            isOneToOne: false
            referencedRelation: "deliveries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "delivery_items_lot_id_fkey"
            columns: ["lot_id"]
            isOneToOne: false
            referencedRelation: "delivery_lot_summary"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "delivery_items_lot_id_fkey"
            columns: ["lot_id"]
            isOneToOne: false
            referencedRelation: "delivery_lots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "delivery_items_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
        ]
      }
      delivery_lots: {
        Row: {
          created_at: string
          created_by: string | null
          demand_type_id: string
          id: string
          initial_quantity: number
          is_active: boolean
          lot_date: string | null
          name: string
          notes: string | null
          responsible_technician_id: string | null
          secretaria_id: string
          supplier: string | null
          termo_objeto: string | null
          unit: string
          updated_at: string
          usa_termo_padrao: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          demand_type_id: string
          id?: string
          initial_quantity: number
          is_active?: boolean
          lot_date?: string | null
          name: string
          notes?: string | null
          responsible_technician_id?: string | null
          secretaria_id?: string
          supplier?: string | null
          termo_objeto?: string | null
          unit?: string
          updated_at?: string
          usa_termo_padrao?: boolean
        }
        Update: {
          created_at?: string
          created_by?: string | null
          demand_type_id?: string
          id?: string
          initial_quantity?: number
          is_active?: boolean
          lot_date?: string | null
          name?: string
          notes?: string | null
          responsible_technician_id?: string | null
          secretaria_id?: string
          supplier?: string | null
          termo_objeto?: string | null
          unit?: string
          updated_at?: string
          usa_termo_padrao?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "delivery_lots_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "delivery_lots_demand_type_id_fkey"
            columns: ["demand_type_id"]
            isOneToOne: false
            referencedRelation: "demand_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "delivery_lots_responsible_technician_id_fkey"
            columns: ["responsible_technician_id"]
            isOneToOne: false
            referencedRelation: "responsible_technicians"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "delivery_lots_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
        ]
      }
      demand_types: {
        Row: {
          category: string | null
          charges_fuel_by_distance: boolean | null
          created_at: string | null
          description: string | null
          id: string
          is_active: boolean | null
          name: string
          operation_type: string | null
          secretaria_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          charges_fuel_by_distance?: boolean | null
          created_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          operation_type?: string | null
          secretaria_id?: string
          updated_at?: string
        }
        Update: {
          category?: string | null
          charges_fuel_by_distance?: boolean | null
          created_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          operation_type?: string | null
          secretaria_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "demand_types_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
        ]
      }
      driver_licenses: {
        Row: {
          categoria: string | null
          created_at: string
          numero: string | null
          operator_id: string
          secretaria_id: string
          updated_at: string
          validade: string | null
        }
        ComputedFields: never
        Insert: {
          categoria?: string | null
          created_at?: string
          numero?: string | null
          operator_id: string
          secretaria_id?: string
          updated_at?: string
          validade?: string | null
        }
        Update: {
          categoria?: string | null
          created_at?: string
          numero?: string | null
          operator_id?: string
          secretaria_id?: string
          updated_at?: string
          validade?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "driver_licenses_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
        ]
      }
      fleet_documents: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          doc_type: string
          file_path: string | null
          id: string
          machinery_id: string
          responsavel: string | null
          secretaria_id: string
          updated_at: string
          validade: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          doc_type: string
          file_path?: string | null
          id?: string
          machinery_id: string
          responsavel?: string | null
          secretaria_id?: string
          updated_at?: string
          validade?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          doc_type?: string
          file_path?: string | null
          id?: string
          machinery_id?: string
          responsavel?: string | null
          secretaria_id?: string
          updated_at?: string
          validade?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fleet_documents_machinery_id_fkey"
            columns: ["machinery_id"]
            isOneToOne: false
            referencedRelation: "machinery"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fleet_documents_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
        ]
      }
      fuel_usage: {
        Row: {
          created_at: string
          created_by: string | null
          fuel_type: string
          id: string
          liters: number
          reference_month: string
          secretaria_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          fuel_type: string
          id?: string
          liters?: number
          reference_month: string
          secretaria_id?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          fuel_type?: string
          id?: string
          liters?: number
          reference_month?: string
          secretaria_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fuel_usage_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
        ]
      }
      glebas: {
        Row: {
          created_at: string | null
          id: string
          name: string
          secretaria_id: string
          settlement_id: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          name: string
          secretaria_id?: string
          settlement_id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          name?: string
          secretaria_id?: string
          settlement_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "glebas_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "glebas_settlement_id_fkey"
            columns: ["settlement_id"]
            isOneToOne: false
            referencedRelation: "settlements"
            referencedColumns: ["id"]
          },
        ]
      }
      locations: {
        Row: {
          created_at: string | null
          id: string
          name: string
          secretaria_id: string
          settlement_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          name: string
          secretaria_id?: string
          settlement_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string | null
          id?: string
          name?: string
          secretaria_id?: string
          settlement_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "locations_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "locations_settlement_id_fkey"
            columns: ["settlement_id"]
            isOneToOne: false
            referencedRelation: "settlements"
            referencedColumns: ["id"]
          },
        ]
      }
      machinery: {
        Row: {
          ano_fabricacao: number | null
          ano_modelo: number | null
          capacidade_tanque: number | null
          chassis: string | null
          created_at: string | null
          fuel_type: string | null
          hodometro_atual: number | null
          horimetro_atual: number | null
          id: string
          is_active: boolean
          kind: string
          marca: string | null
          modelo: string | null
          name: string
          numero_serie: string | null
          patrimony_id: string | null
          patrimony_number: string | null
          placa: string | null
          renavam: string | null
          secretaria_id: string
          updated_at: string
          vinculo: string
          vinculo_fim: string | null
          vinculo_inicio: string | null
          vinculo_origem: string | null
        }
        ComputedFields: never
        Insert: {
          ano_fabricacao?: number | null
          ano_modelo?: number | null
          capacidade_tanque?: number | null
          chassis?: string | null
          created_at?: string | null
          fuel_type?: string | null
          hodometro_atual?: number | null
          horimetro_atual?: number | null
          id?: string
          is_active?: boolean
          kind?: string
          marca?: string | null
          modelo?: string | null
          name: string
          numero_serie?: string | null
          patrimony_id?: string | null
          patrimony_number?: string | null
          placa?: string | null
          renavam?: string | null
          secretaria_id?: string
          updated_at?: string
          vinculo?: string
          vinculo_fim?: string | null
          vinculo_inicio?: string | null
          vinculo_origem?: string | null
        }
        Update: {
          ano_fabricacao?: number | null
          ano_modelo?: number | null
          capacidade_tanque?: number | null
          chassis?: string | null
          created_at?: string | null
          fuel_type?: string | null
          hodometro_atual?: number | null
          horimetro_atual?: number | null
          id?: string
          is_active?: boolean
          kind?: string
          marca?: string | null
          modelo?: string | null
          name?: string
          numero_serie?: string | null
          patrimony_id?: string | null
          patrimony_number?: string | null
          placa?: string | null
          renavam?: string | null
          secretaria_id?: string
          updated_at?: string
          vinculo?: string
          vinculo_fim?: string | null
          vinculo_inicio?: string | null
          vinculo_origem?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "machinery_patrimony_id_fkey"
            columns: ["patrimony_id"]
            isOneToOne: false
            referencedRelation: "patrimony"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "machinery_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
        ]
      }
      machinery_maintenance: {
        Row: {
          cost: number | null
          created_at: string
          created_by: string | null
          description: string
          ended_at: string | null
          hour_meter: number | null
          id: string
          machinery_id: string
          operator_id: string | null
          secretaria_id: string
          started_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cost?: number | null
          created_at?: string
          created_by?: string | null
          description: string
          ended_at?: string | null
          hour_meter?: number | null
          id?: string
          machinery_id: string
          operator_id?: string | null
          secretaria_id?: string
          started_at: string
          updated_at?: string
        }
        Update: {
          cost?: number | null
          created_at?: string
          created_by?: string | null
          description?: string
          ended_at?: string | null
          hour_meter?: number | null
          id?: string
          machinery_id?: string
          operator_id?: string | null
          secretaria_id?: string
          started_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "machinery_maintenance_machinery_id_fkey"
            columns: ["machinery_id"]
            isOneToOne: false
            referencedRelation: "machinery"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "machinery_maintenance_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
        ]
      }
      machinery_refuels: {
        Row: {
          created_at: string
          created_by: string | null
          fuel_type: string | null
          hour_meter: number | null
          id: string
          liters: number
          machinery_id: string
          note: string | null
          price_per_liter: number | null
          receipt_path: string | null
          refueled_at: string
          secretaria_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          fuel_type?: string | null
          hour_meter?: number | null
          id?: string
          liters: number
          machinery_id: string
          note?: string | null
          price_per_liter?: number | null
          receipt_path?: string | null
          refueled_at?: string
          secretaria_id?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          fuel_type?: string | null
          hour_meter?: number | null
          id?: string
          liters?: number
          machinery_id?: string
          note?: string | null
          price_per_liter?: number | null
          receipt_path?: string | null
          refueled_at?: string
          secretaria_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "machinery_refuels_machinery_id_fkey"
            columns: ["machinery_id"]
            isOneToOne: false
            referencedRelation: "machinery"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "machinery_refuels_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
        ]
      }
      multas: {
        Row: {
          auto_infracao: string | null
          condutor_id: string | null
          condutor_identificado: boolean
          created_at: string
          created_by: string | null
          data: string | null
          data_limite_recurso: string | null
          file_path: string | null
          horario: string | null
          id: string
          infracao: string | null
          local: string | null
          machinery_id: string
          observacao: string | null
          orgao_autuador: string | null
          placa: string | null
          pontos: number | null
          secretaria_id: string
          status: string
          termo_id: string | null
          updated_at: string
          valor: number | null
          viagem_id: string | null
        }
        ComputedFields: never
        Insert: {
          auto_infracao?: string | null
          condutor_id?: string | null
          condutor_identificado?: boolean
          created_at?: string
          created_by?: string | null
          data?: string | null
          data_limite_recurso?: string | null
          file_path?: string | null
          horario?: string | null
          id?: string
          infracao?: string | null
          local?: string | null
          machinery_id: string
          observacao?: string | null
          orgao_autuador?: string | null
          placa?: string | null
          pontos?: number | null
          secretaria_id?: string
          status?: string
          termo_id?: string | null
          updated_at?: string
          valor?: number | null
          viagem_id?: string | null
        }
        Update: {
          auto_infracao?: string | null
          condutor_id?: string | null
          condutor_identificado?: boolean
          created_at?: string
          created_by?: string | null
          data?: string | null
          data_limite_recurso?: string | null
          file_path?: string | null
          horario?: string | null
          id?: string
          infracao?: string | null
          local?: string | null
          machinery_id?: string
          observacao?: string | null
          orgao_autuador?: string | null
          placa?: string | null
          pontos?: number | null
          secretaria_id?: string
          status?: string
          termo_id?: string | null
          updated_at?: string
          valor?: number | null
          viagem_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "multas_condutor_id_fkey"
            columns: ["condutor_id"]
            isOneToOne: false
            referencedRelation: "condutores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "multas_machinery_id_fkey"
            columns: ["machinery_id"]
            isOneToOne: false
            referencedRelation: "machinery"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "multas_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "multas_termo_id_fkey"
            columns: ["termo_id"]
            isOneToOne: false
            referencedRelation: "termos_responsabilidade"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "multas_viagem_id_fkey"
            columns: ["viagem_id"]
            isOneToOne: false
            referencedRelation: "viagens"
            referencedColumns: ["id"]
          },
        ]
      }
      oficio_arquivos: {
        Row: {
          acao: string
          arquivo_nome: string
          arquivo_path: string
          arquivo_tamanho: number | null
          enviado_em: string
          enviado_por: string | null
          id: string
          motivo: string | null
          oficio_id: string
          secretaria_id: string
          versao: number
        }
        ComputedFields: never
        Insert: {
          acao: string
          arquivo_nome: string
          arquivo_path: string
          arquivo_tamanho?: number | null
          enviado_em?: string
          enviado_por?: string | null
          id?: string
          motivo?: string | null
          oficio_id: string
          secretaria_id?: string
          versao: number
        }
        Update: {
          acao?: string
          arquivo_nome?: string
          arquivo_path?: string
          arquivo_tamanho?: number | null
          enviado_em?: string
          enviado_por?: string | null
          id?: string
          motivo?: string | null
          oficio_id?: string
          secretaria_id?: string
          versao?: number
        }
        Relationships: [
          {
            foreignKeyName: "oficio_arquivos_oficio_id_fkey"
            columns: ["oficio_id"]
            isOneToOne: false
            referencedRelation: "oficios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "oficio_arquivos_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
        ]
      }
      oficio_modelos: {
        Row: {
          arquivo_nome: string | null
          arquivo_path: string | null
          arquivo_tamanho: number | null
          ativo: boolean
          categoria: string
          conteudo_html: string | null
          created_at: string
          created_by: string | null
          descricao: string | null
          finalidade: string | null
          id: string
          nome: string
          secretaria_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          arquivo_nome?: string | null
          arquivo_path?: string | null
          arquivo_tamanho?: number | null
          ativo?: boolean
          categoria: string
          conteudo_html?: string | null
          created_at?: string
          created_by?: string | null
          descricao?: string | null
          finalidade?: string | null
          id?: string
          nome: string
          secretaria_id?: string
          updated_at?: string
        }
        Update: {
          arquivo_nome?: string | null
          arquivo_path?: string | null
          arquivo_tamanho?: number | null
          ativo?: boolean
          categoria?: string
          conteudo_html?: string | null
          created_at?: string
          created_by?: string | null
          descricao?: string | null
          finalidade?: string | null
          id?: string
          nome?: string
          secretaria_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "oficio_modelos_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
        ]
      }
      oficios: {
        Row: {
          ano: number
          arquivo_nome: string | null
          arquivo_path: string | null
          arquivo_tamanho: number | null
          arquivo_versao: number
          assunto: string
          categoria: string
          conteudo_atualizado_em: string | null
          conteudo_html: string | null
          created_at: string
          created_by: string | null
          data_oficio: string
          descricao: string | null
          destinatario: string
          id: string
          modelo_id: string | null
          numero: number
          secretaria_id: string
          situacao: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          ano: number
          arquivo_nome?: string | null
          arquivo_path?: string | null
          arquivo_tamanho?: number | null
          arquivo_versao?: number
          assunto: string
          categoria: string
          conteudo_atualizado_em?: string | null
          conteudo_html?: string | null
          created_at?: string
          created_by?: string | null
          data_oficio: string
          descricao?: string | null
          destinatario: string
          id?: string
          modelo_id?: string | null
          numero: number
          secretaria_id?: string
          situacao?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          ano?: number
          arquivo_nome?: string | null
          arquivo_path?: string | null
          arquivo_tamanho?: number | null
          arquivo_versao?: number
          assunto?: string
          categoria?: string
          conteudo_atualizado_em?: string | null
          conteudo_html?: string | null
          created_at?: string
          created_by?: string | null
          data_oficio?: string
          descricao?: string | null
          destinatario?: string
          id?: string
          modelo_id?: string | null
          numero?: number
          secretaria_id?: string
          situacao?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "oficios_modelo_id_fkey"
            columns: ["modelo_id"]
            isOneToOne: false
            referencedRelation: "oficio_modelos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "oficios_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
        ]
      }
      operator_demand_types: {
        Row: {
          created_at: string | null
          demand_type_id: string
          operator_id: string
          secretaria_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          demand_type_id: string
          operator_id: string
          secretaria_id?: string
        }
        Update: {
          created_at?: string | null
          demand_type_id?: string
          operator_id?: string
          secretaria_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "operator_demand_types_demand_type_id_fkey"
            columns: ["demand_type_id"]
            isOneToOne: false
            referencedRelation: "demand_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "operator_demand_types_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
        ]
      }
      operator_glebas: {
        Row: {
          created_at: string | null
          gleba_id: string
          operator_id: string
          secretaria_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          gleba_id: string
          operator_id: string
          secretaria_id?: string
        }
        Update: {
          created_at?: string | null
          gleba_id?: string
          operator_id?: string
          secretaria_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "operator_glebas_gleba_id_fkey"
            columns: ["gleba_id"]
            isOneToOne: false
            referencedRelation: "glebas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "operator_glebas_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
        ]
      }
      operator_machinery: {
        Row: {
          created_at: string | null
          machinery_id: string
          operator_id: string
          secretaria_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          machinery_id: string
          operator_id: string
          secretaria_id?: string
        }
        Update: {
          created_at?: string | null
          machinery_id?: string
          operator_id?: string
          secretaria_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "operator_machinery_machinery_id_fkey"
            columns: ["machinery_id"]
            isOneToOne: false
            referencedRelation: "machinery"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "operator_machinery_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
        ]
      }
      operator_settlements: {
        Row: {
          created_at: string | null
          operator_id: string
          secretaria_id: string
          settlement_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          operator_id: string
          secretaria_id?: string
          settlement_id: string
        }
        Update: {
          created_at?: string | null
          operator_id?: string
          secretaria_id?: string
          settlement_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "operator_settlements_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "operator_settlements_settlement_id_fkey"
            columns: ["settlement_id"]
            isOneToOne: false
            referencedRelation: "settlements"
            referencedColumns: ["id"]
          },
        ]
      }
      patrimony: {
        Row: {
          acquisition_date: string | null
          category: string | null
          chassis: string | null
          condition: string | null
          created_at: string | null
          current_value: number | null
          description: string | null
          id: string
          image_url: string | null
          image_url_2: string | null
          image_url_3: string | null
          is_active: boolean
          latitude: number | null
          location: string | null
          longitude: number | null
          name: string
          notes: string | null
          patrimony_number: string
          patrimony_number_state: string | null
          responsible_name: string | null
          responsible_phone: string | null
          secretaria_id: string
          updated_at: string
          value: number | null
          written_off: boolean
        }
        ComputedFields: never
        Insert: {
          acquisition_date?: string | null
          category?: string | null
          chassis?: string | null
          condition?: string | null
          created_at?: string | null
          current_value?: number | null
          description?: string | null
          id?: string
          image_url?: string | null
          image_url_2?: string | null
          image_url_3?: string | null
          is_active?: boolean
          latitude?: number | null
          location?: string | null
          longitude?: number | null
          name: string
          notes?: string | null
          patrimony_number: string
          patrimony_number_state?: string | null
          responsible_name?: string | null
          responsible_phone?: string | null
          secretaria_id?: string
          updated_at?: string
          value?: number | null
          written_off?: boolean
        }
        Update: {
          acquisition_date?: string | null
          category?: string | null
          chassis?: string | null
          condition?: string | null
          created_at?: string | null
          current_value?: number | null
          description?: string | null
          id?: string
          image_url?: string | null
          image_url_2?: string | null
          image_url_3?: string | null
          is_active?: boolean
          latitude?: number | null
          location?: string | null
          longitude?: number | null
          name?: string
          notes?: string | null
          patrimony_number?: string
          patrimony_number_state?: string | null
          responsible_name?: string | null
          responsible_phone?: string | null
          secretaria_id?: string
          updated_at?: string
          value?: number | null
          written_off?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "patrimony_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
        ]
      }
      patrimony_transfers: {
        Row: {
          condition: string | null
          created_at: string | null
          created_by: string | null
          id: string
          location: string | null
          notes: string | null
          patrimony_id: string
          responsible_name: string | null
          responsible_phone: string | null
          secretaria_id: string
          transferred_at: string
        }
        ComputedFields: never
        Insert: {
          condition?: string | null
          created_at?: string | null
          created_by?: string | null
          id?: string
          location?: string | null
          notes?: string | null
          patrimony_id: string
          responsible_name?: string | null
          responsible_phone?: string | null
          secretaria_id?: string
          transferred_at: string
        }
        Update: {
          condition?: string | null
          created_at?: string | null
          created_by?: string | null
          id?: string
          location?: string | null
          notes?: string | null
          patrimony_id?: string
          responsible_name?: string | null
          responsible_phone?: string | null
          secretaria_id?: string
          transferred_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "patrimony_transfers_patrimony_id_fkey"
            columns: ["patrimony_id"]
            isOneToOne: false
            referencedRelation: "patrimony"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patrimony_transfers_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
        ]
      }
      producer_demands: {
        Row: {
          created_at: string | null
          demand_type_id: string
          id: string
          producer_id: string
          secretaria_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          demand_type_id: string
          id?: string
          producer_id: string
          secretaria_id?: string
        }
        Update: {
          created_at?: string | null
          demand_type_id?: string
          id?: string
          producer_id?: string
          secretaria_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "producer_demands_demand_type_id_fkey"
            columns: ["demand_type_id"]
            isOneToOne: false
            referencedRelation: "demand_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "producer_demands_producer_id_fkey"
            columns: ["producer_id"]
            isOneToOne: false
            referencedRelation: "producers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "producer_demands_producer_id_fkey"
            columns: ["producer_id"]
            isOneToOne: false
            referencedRelation: "producers_cpf_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "producer_demands_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
        ]
      }
      producer_properties: {
        Row: {
          created_at: string
          gleba_id: string | null
          id: string
          latitude: number | null
          location_name: string | null
          longitude: number | null
          name: string | null
          producer_id: string
          secretaria_id: string
          settlement_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          gleba_id?: string | null
          id?: string
          latitude?: number | null
          location_name?: string | null
          longitude?: number | null
          name?: string | null
          producer_id: string
          secretaria_id?: string
          settlement_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          gleba_id?: string | null
          id?: string
          latitude?: number | null
          location_name?: string | null
          longitude?: number | null
          name?: string | null
          producer_id?: string
          secretaria_id?: string
          settlement_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "producer_properties_gleba_id_fkey"
            columns: ["gleba_id"]
            isOneToOne: false
            referencedRelation: "glebas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "producer_properties_producer_id_fkey"
            columns: ["producer_id"]
            isOneToOne: false
            referencedRelation: "producers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "producer_properties_producer_id_fkey"
            columns: ["producer_id"]
            isOneToOne: false
            referencedRelation: "producers_cpf_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "producer_properties_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "producer_properties_settlement_id_fkey"
            columns: ["settlement_id"]
            isOneToOne: false
            referencedRelation: "settlements"
            referencedColumns: ["id"]
          },
        ]
      }
      producer_property_photos: {
        Row: {
          created_at: string
          file_name: string
          file_path: string
          id: string
          mime_type: string
          producer_id: string
          property_id: string | null
          secretaria_id: string
          size_bytes: number | null
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_name: string
          file_path: string
          id?: string
          mime_type: string
          producer_id: string
          property_id?: string | null
          secretaria_id?: string
          size_bytes?: number | null
          uploaded_by?: string | null
        }
        Update: {
          created_at?: string
          file_name?: string
          file_path?: string
          id?: string
          mime_type?: string
          producer_id?: string
          property_id?: string | null
          secretaria_id?: string
          size_bytes?: number | null
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "producer_property_photos_producer_id_fkey"
            columns: ["producer_id"]
            isOneToOne: false
            referencedRelation: "producers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "producer_property_photos_producer_id_fkey"
            columns: ["producer_id"]
            isOneToOne: false
            referencedRelation: "producers_cpf_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "producer_property_photos_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "producer_properties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "producer_property_photos_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
        ]
      }
      producers: {
        Row: {
          caf: string | null
          cpf: string
          cpf_encrypted: string | null
          created_at: string | null
          dap_cap: string | null
          gleba_id: string | null
          id: string
          latitude: number | null
          location_id: string | null
          location_name: string | null
          longitude: number | null
          name: string
          phone: string | null
          property_name: string | null
          property_size: number | null
          secretaria_id: string
          settlement_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          caf?: string | null
          cpf: string
          cpf_encrypted?: string | null
          created_at?: string | null
          dap_cap?: string | null
          gleba_id?: string | null
          id?: string
          latitude?: number | null
          location_id?: string | null
          location_name?: string | null
          longitude?: number | null
          name: string
          phone?: string | null
          property_name?: string | null
          property_size?: number | null
          secretaria_id?: string
          settlement_id?: string | null
          updated_at?: string
        }
        Update: {
          caf?: string | null
          cpf?: string
          cpf_encrypted?: string | null
          created_at?: string | null
          dap_cap?: string | null
          gleba_id?: string | null
          id?: string
          latitude?: number | null
          location_id?: string | null
          location_name?: string | null
          longitude?: number | null
          name?: string
          phone?: string | null
          property_name?: string | null
          property_size?: number | null
          secretaria_id?: string
          settlement_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "producers_gleba_id_fkey"
            columns: ["gleba_id"]
            isOneToOne: false
            referencedRelation: "glebas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "producers_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "producers_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "producers_settlement_id_fkey"
            columns: ["settlement_id"]
            isOneToOne: false
            referencedRelation: "settlements"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          cpf: string | null
          created_at: string | null
          email: string
          id: string
          job_title: string | null
          name: string
          secretaria_id: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          cpf?: string | null
          created_at?: string | null
          email: string
          id: string
          job_title?: string | null
          name: string
          secretaria_id?: string
          updated_at?: string | null
        }
        Update: {
          avatar_url?: string | null
          cpf?: string | null
          created_at?: string | null
          email?: string
          id?: string
          job_title?: string | null
          name?: string
          secretaria_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string | null
          endpoint: string
          id: string
          p256dh: string
          secretaria_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string | null
          endpoint: string
          id?: string
          p256dh: string
          secretaria_id?: string
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string | null
          endpoint?: string
          id?: string
          p256dh?: string
          secretaria_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "push_subscriptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      responsible_technicians: {
        Row: {
          cargo: string | null
          cpf: string | null
          cpf_encrypted: string | null
          created_at: string | null
          id: string
          is_active: boolean
          name: string
          photo_url: string | null
          secretaria_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cargo?: string | null
          cpf?: string | null
          cpf_encrypted?: string | null
          created_at?: string | null
          id?: string
          is_active?: boolean
          name: string
          photo_url?: string | null
          secretaria_id?: string
          updated_at?: string
        }
        Update: {
          cargo?: string | null
          cpf?: string | null
          cpf_encrypted?: string | null
          created_at?: string | null
          id?: string
          is_active?: boolean
          name?: string
          photo_url?: string | null
          secretaria_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "responsible_technicians_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
        ]
      }
      secretarias: {
        Row: {
          ativa: boolean
          cidade: string
          created_at: string
          id: string
          nome: string
          padrao: boolean
          slug: string
        }
        ComputedFields: never
        Insert: {
          ativa?: boolean
          cidade: string
          created_at?: string
          id?: string
          nome: string
          padrao?: boolean
          slug: string
        }
        Update: {
          ativa?: boolean
          cidade?: string
          created_at?: string
          id?: string
          nome?: string
          padrao?: boolean
          slug?: string
        }
        Relationships: []
      }
      sefaz_comprovantes: {
        Row: {
          created_at: string
          file_name: string
          file_path: string
          id: string
          mes: string
          mime_type: string
          secretaria_id: string
          size_bytes: number | null
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_name: string
          file_path: string
          id?: string
          mes: string
          mime_type: string
          secretaria_id?: string
          size_bytes?: number | null
          uploaded_by?: string | null
        }
        Update: {
          created_at?: string
          file_name?: string
          file_path?: string
          id?: string
          mes?: string
          mime_type?: string
          secretaria_id?: string
          size_bytes?: number | null
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sefaz_comprovantes_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
        ]
      }
      sefaz_producers: {
        Row: {
          cpf: string | null
          cpf_encrypted: string | null
          created_at: string | null
          id: string
          location: string | null
          name: string
          phone: string | null
          secretaria_id: string
          settlement: string | null
          settlement_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cpf?: string | null
          cpf_encrypted?: string | null
          created_at?: string | null
          id?: string
          location?: string | null
          name: string
          phone?: string | null
          secretaria_id?: string
          settlement?: string | null
          settlement_id?: string | null
          updated_at?: string
        }
        Update: {
          cpf?: string | null
          cpf_encrypted?: string | null
          created_at?: string | null
          id?: string
          location?: string | null
          name?: string
          phone?: string | null
          secretaria_id?: string
          settlement?: string | null
          settlement_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sefaz_producers_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sefaz_producers_settlement_id_fkey"
            columns: ["settlement_id"]
            isOneToOne: false
            referencedRelation: "settlements"
            referencedColumns: ["id"]
          },
        ]
      }
      sefaz_services: {
        Row: {
          created_at: string | null
          id: string
          notes: string | null
          secretaria_id: string
          sefaz_producer_id: string
          service_date: string
          service_type: string
          signed_list: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          notes?: string | null
          secretaria_id?: string
          sefaz_producer_id: string
          service_date?: string
          service_type: string
          signed_list?: boolean
          updated_at?: string
        }
        Update: {
          created_at?: string | null
          id?: string
          notes?: string | null
          secretaria_id?: string
          sefaz_producer_id?: string
          service_date?: string
          service_type?: string
          signed_list?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sefaz_services_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sefaz_services_sefaz_producer_id_fkey"
            columns: ["sefaz_producer_id"]
            isOneToOne: false
            referencedRelation: "sefaz_producers"
            referencedColumns: ["id"]
          },
        ]
      }
      service_photos: {
        Row: {
          accuracy_m: number | null
          captured_at: string | null
          created_at: string | null
          event_type: string | null
          id: string
          latitude: number | null
          longitude: number | null
          note: string | null
          odometer_km: number | null
          secretaria_id: string
          service_id: string
          storage_path: string | null
        }
        ComputedFields: never
        Insert: {
          accuracy_m?: number | null
          captured_at?: string | null
          created_at?: string | null
          event_type?: string | null
          id?: string
          latitude?: number | null
          longitude?: number | null
          note?: string | null
          odometer_km?: number | null
          secretaria_id?: string
          service_id: string
          storage_path?: string | null
        }
        Update: {
          accuracy_m?: number | null
          captured_at?: string | null
          created_at?: string | null
          event_type?: string | null
          id?: string
          latitude?: number | null
          longitude?: number | null
          note?: string | null
          odometer_km?: number | null
          secretaria_id?: string
          service_id?: string
          storage_path?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "service_photos_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_photos_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      services: {
        Row: {
          appointment_date: string | null
          cancellation_reason: string | null
          cancelled_at: string | null
          completed_at: string | null
          completion_notes: string | null
          comunicado_emitido: boolean
          created_at: string | null
          created_by: string | null
          dam_issued: boolean
          dam_issued_at: string | null
          dam_paid: boolean
          dam_paid_at: string | null
          dam_receipt_url: string | null
          dam_value: number | null
          delivered_at: string | null
          demand_type_id: string
          distance_km: number | null
          fuel_consumption_per_km: number | null
          fuel_liters: number | null
          id: string
          input_quantity: number | null
          latitude: number | null
          limestone_order_url: string | null
          limestone_paid: boolean | null
          limestone_quantity: number | null
          loaded_at: string | null
          loading_order_url: string | null
          location_id: string | null
          longitude: number | null
          machinery_id: string | null
          notes: string | null
          operator_id: string | null
          position: number | null
          priority: string
          producer_id: string
          property_id: string | null
          purpose: string | null
          responsible_technician_id: string | null
          restituicao_confirmada_em: string | null
          restituicao_confirmada_por: string | null
          restituicao_motivo: string | null
          restituicao_oficio: string | null
          restituicao_oficio_id: string | null
          restituicao_solicitada_em: string | null
          restituicao_status: string | null
          restituicao_valor: number | null
          scheduled_date: string
          secretaria_id: string
          settlement_id: string | null
          started_at: string | null
          status: string
          sync_status: string | null
          updated_at: string | null
          worked_area: number | null
          worked_hours: number | null
        }
        ComputedFields: never
        Insert: {
          appointment_date?: string | null
          cancellation_reason?: string | null
          cancelled_at?: string | null
          completed_at?: string | null
          completion_notes?: string | null
          comunicado_emitido?: boolean
          created_at?: string | null
          created_by?: string | null
          dam_issued?: boolean
          dam_issued_at?: string | null
          dam_paid?: boolean
          dam_paid_at?: string | null
          dam_receipt_url?: string | null
          dam_value?: number | null
          delivered_at?: string | null
          demand_type_id: string
          distance_km?: number | null
          fuel_consumption_per_km?: number | null
          fuel_liters?: number | null
          id?: string
          input_quantity?: number | null
          latitude?: number | null
          limestone_order_url?: string | null
          limestone_paid?: boolean | null
          limestone_quantity?: number | null
          loaded_at?: string | null
          loading_order_url?: string | null
          location_id?: string | null
          longitude?: number | null
          machinery_id?: string | null
          notes?: string | null
          operator_id?: string | null
          position?: number | null
          priority?: string
          producer_id: string
          property_id?: string | null
          purpose?: string | null
          responsible_technician_id?: string | null
          restituicao_confirmada_em?: string | null
          restituicao_confirmada_por?: string | null
          restituicao_motivo?: string | null
          restituicao_oficio?: string | null
          restituicao_oficio_id?: string | null
          restituicao_solicitada_em?: string | null
          restituicao_status?: string | null
          restituicao_valor?: number | null
          scheduled_date: string
          secretaria_id?: string
          settlement_id?: string | null
          started_at?: string | null
          status?: string
          sync_status?: string | null
          updated_at?: string | null
          worked_area?: number | null
          worked_hours?: number | null
        }
        Update: {
          appointment_date?: string | null
          cancellation_reason?: string | null
          cancelled_at?: string | null
          completed_at?: string | null
          completion_notes?: string | null
          comunicado_emitido?: boolean
          created_at?: string | null
          created_by?: string | null
          dam_issued?: boolean
          dam_issued_at?: string | null
          dam_paid?: boolean
          dam_paid_at?: string | null
          dam_receipt_url?: string | null
          dam_value?: number | null
          delivered_at?: string | null
          demand_type_id?: string
          distance_km?: number | null
          fuel_consumption_per_km?: number | null
          fuel_liters?: number | null
          id?: string
          input_quantity?: number | null
          latitude?: number | null
          limestone_order_url?: string | null
          limestone_paid?: boolean | null
          limestone_quantity?: number | null
          loaded_at?: string | null
          loading_order_url?: string | null
          location_id?: string | null
          longitude?: number | null
          machinery_id?: string | null
          notes?: string | null
          operator_id?: string | null
          position?: number | null
          priority?: string
          producer_id?: string
          property_id?: string | null
          purpose?: string | null
          responsible_technician_id?: string | null
          restituicao_confirmada_em?: string | null
          restituicao_confirmada_por?: string | null
          restituicao_motivo?: string | null
          restituicao_oficio?: string | null
          restituicao_oficio_id?: string | null
          restituicao_solicitada_em?: string | null
          restituicao_status?: string | null
          restituicao_valor?: number | null
          scheduled_date?: string
          secretaria_id?: string
          settlement_id?: string | null
          started_at?: string | null
          status?: string
          sync_status?: string | null
          updated_at?: string | null
          worked_area?: number | null
          worked_hours?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "services_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "services_demand_type_id_fkey"
            columns: ["demand_type_id"]
            isOneToOne: false
            referencedRelation: "demand_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "services_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "services_machinery_id_fkey"
            columns: ["machinery_id"]
            isOneToOne: false
            referencedRelation: "machinery"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "services_operator_id_fkey"
            columns: ["operator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "services_producer_id_fkey"
            columns: ["producer_id"]
            isOneToOne: false
            referencedRelation: "producers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "services_producer_id_fkey"
            columns: ["producer_id"]
            isOneToOne: false
            referencedRelation: "producers_cpf_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "services_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "producer_properties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "services_responsible_technician_id_fkey"
            columns: ["responsible_technician_id"]
            isOneToOne: false
            referencedRelation: "responsible_technicians"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "services_restituicao_oficio_id_fkey"
            columns: ["restituicao_oficio_id"]
            isOneToOne: false
            referencedRelation: "oficios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "services_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "services_settlement_id_fkey"
            columns: ["settlement_id"]
            isOneToOne: false
            referencedRelation: "settlements"
            referencedColumns: ["id"]
          },
        ]
      }
      settlements: {
        Row: {
          created_at: string | null
          id: string
          latitude: number | null
          longitude: number | null
          name: string
          secretaria_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          latitude?: number | null
          longitude?: number | null
          name: string
          secretaria_id?: string
          updated_at?: string
        }
        Update: {
          created_at?: string | null
          id?: string
          latitude?: number | null
          longitude?: number | null
          name?: string
          secretaria_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "settlements_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
        ]
      }
      termos_responsabilidade: {
        Row: {
          condutor_id: string
          created_at: string
          created_by: string | null
          data_fim: string | null
          data_inicio: string | null
          destino: string | null
          file_path: string | null
          id: string
          machinery_id: string
          observacao: string | null
          origem: string | null
          secretaria_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          condutor_id: string
          created_at?: string
          created_by?: string | null
          data_fim?: string | null
          data_inicio?: string | null
          destino?: string | null
          file_path?: string | null
          id?: string
          machinery_id: string
          observacao?: string | null
          origem?: string | null
          secretaria_id?: string
          updated_at?: string
        }
        Update: {
          condutor_id?: string
          created_at?: string
          created_by?: string | null
          data_fim?: string | null
          data_inicio?: string | null
          destino?: string | null
          file_path?: string | null
          id?: string
          machinery_id?: string
          observacao?: string | null
          origem?: string | null
          secretaria_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "termos_responsabilidade_condutor_id_fkey"
            columns: ["condutor_id"]
            isOneToOne: false
            referencedRelation: "condutores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "termos_responsabilidade_machinery_id_fkey"
            columns: ["machinery_id"]
            isOneToOne: false
            referencedRelation: "machinery"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "termos_responsabilidade_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string | null
          id: string
          is_active: boolean
          role: Database["public"]["Enums"]["app_role"]
          secretaria_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          is_active?: boolean
          role: Database["public"]["Enums"]["app_role"]
          secretaria_id?: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          is_active?: boolean
          role?: Database["public"]["Enums"]["app_role"]
          secretaria_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
        ]
      }
      viagem_pontos: {
        Row: {
          created_at: string
          created_by: string | null
          fonte: string
          id: string
          km: number | null
          latitude: number
          local: string | null
          longitude: number
          observacao: string | null
          precisao_m: number | null
          registrado_em: string
          secretaria_id: string
          tipo: string
          updated_at: string
          viagem_id: string
          foto_path: string | null
          pelo_condutor: boolean
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          fonte?: string
          id?: string
          km?: number | null
          latitude: number
          local?: string | null
          longitude: number
          observacao?: string | null
          precisao_m?: number | null
          registrado_em?: string
          secretaria_id?: string
          tipo: string
          updated_at?: string
          viagem_id: string
          foto_path?: string | null
          pelo_condutor?: boolean
        }
        Update: {
          created_at?: string
          created_by?: string | null
          fonte?: string
          id?: string
          km?: number | null
          latitude?: number
          local?: string | null
          longitude?: number
          observacao?: string | null
          precisao_m?: number | null
          registrado_em?: string
          secretaria_id?: string
          tipo?: string
          updated_at?: string
          viagem_id?: string
          foto_path?: string | null
          pelo_condutor?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "viagem_pontos_viagem_id_fkey"
            columns: ["viagem_id"]
            isOneToOne: false
            referencedRelation: "viagens"
            referencedColumns: ["id"]
          },
        ]
      }
      viagens: {
        Row: {
          condutor_id: string | null
          created_at: string
          created_by: string | null
          data_retorno: string | null
          data_saida: string | null
          destino: string | null
          finalidade: string | null
          id: string
          machinery_id: string
          nad: string | null
          observacao: string | null
          origem: string | null
          secretaria_id: string
          status: string
          termo_id: string | null
          updated_at: string
          aprovado_em: string | null
          aprovado_por: string | null
          chegada_em: string | null
          km_chegada: number | null
          km_saida: number | null
          motivo_recusa: string | null
          retorno_previsto: string | null
          saida_em: string | null
          saida_prevista: string | null
          solicitado_por: string | null
        }
        ComputedFields: never
        Insert: {
          condutor_id?: string | null
          created_at?: string
          created_by?: string | null
          data_retorno?: string | null
          data_saida?: string | null
          destino?: string | null
          finalidade?: string | null
          id?: string
          machinery_id: string
          nad?: string | null
          observacao?: string | null
          origem?: string | null
          secretaria_id?: string
          status?: string
          termo_id?: string | null
          updated_at?: string
          aprovado_em?: string | null
          aprovado_por?: string | null
          chegada_em?: string | null
          km_chegada?: number | null
          km_saida?: number | null
          motivo_recusa?: string | null
          retorno_previsto?: string | null
          saida_em?: string | null
          saida_prevista?: string | null
          solicitado_por?: string | null
        }
        Update: {
          condutor_id?: string | null
          created_at?: string
          created_by?: string | null
          data_retorno?: string | null
          data_saida?: string | null
          destino?: string | null
          finalidade?: string | null
          id?: string
          machinery_id?: string
          nad?: string | null
          observacao?: string | null
          origem?: string | null
          secretaria_id?: string
          status?: string
          termo_id?: string | null
          updated_at?: string
          aprovado_em?: string | null
          aprovado_por?: string | null
          chegada_em?: string | null
          km_chegada?: number | null
          km_saida?: number | null
          motivo_recusa?: string | null
          retorno_previsto?: string | null
          saida_em?: string | null
          saida_prevista?: string | null
          solicitado_por?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "viagens_condutor_id_fkey"
            columns: ["condutor_id"]
            isOneToOne: false
            referencedRelation: "condutores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "viagens_machinery_id_fkey"
            columns: ["machinery_id"]
            isOneToOne: false
            referencedRelation: "machinery"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "viagens_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "viagens_termo_id_fkey"
            columns: ["termo_id"]
            isOneToOne: false
            referencedRelation: "termos_responsabilidade"
            referencedColumns: ["id"]
          },
        ]
      }
      vitrine_documentos: {
        Row: {
          created_at: string
          created_by: string | null
          file_path: string | null
          fornecedor_id: string
          id: string
          numero: string | null
          observacao: string | null
          secretaria_id: string
          situacao: string
          tipo: string
          updated_at: string
          validade: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          file_path?: string | null
          fornecedor_id: string
          id?: string
          numero?: string | null
          observacao?: string | null
          secretaria_id?: string
          situacao?: string
          tipo: string
          updated_at?: string
          validade?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          file_path?: string | null
          fornecedor_id?: string
          id?: string
          numero?: string | null
          observacao?: string | null
          secretaria_id?: string
          situacao?: string
          tipo?: string
          updated_at?: string
          validade?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "vitrine_documentos_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "vitrine_fornecedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vitrine_documentos_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
        ]
      }
      vitrine_fornecedores: {
        Row: {
          aceita_contato: boolean
          created_at: string
          created_by: string | null
          data_nascimento: string | null
          email: string | null
          genero: string | null
          id: string
          latitude: number | null
          localidade: string | null
          longitude: number | null
          nome: string
          observacao_interna: string | null
          origem: string
          perfis: string[]
          producer_id: string | null
          programas: string[]
          secretaria_id: string
          settlement_id: string | null
          status: string
          telefone: string | null
          updated_at: string
          validado_em: string | null
          validado_por: string | null
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          aceita_contato?: boolean
          created_at?: string
          created_by?: string | null
          data_nascimento?: string | null
          email?: string | null
          genero?: string | null
          id?: string
          latitude?: number | null
          localidade?: string | null
          longitude?: number | null
          nome: string
          observacao_interna?: string | null
          origem?: string
          perfis?: string[]
          producer_id?: string | null
          programas?: string[]
          secretaria_id?: string
          settlement_id?: string | null
          status?: string
          telefone?: string | null
          updated_at?: string
          validado_em?: string | null
          validado_por?: string | null
          whatsapp?: string | null
        }
        Update: {
          aceita_contato?: boolean
          created_at?: string
          created_by?: string | null
          data_nascimento?: string | null
          email?: string | null
          genero?: string | null
          id?: string
          latitude?: number | null
          localidade?: string | null
          longitude?: number | null
          nome?: string
          observacao_interna?: string | null
          origem?: string
          perfis?: string[]
          producer_id?: string | null
          programas?: string[]
          secretaria_id?: string
          settlement_id?: string | null
          status?: string
          telefone?: string | null
          updated_at?: string
          validado_em?: string | null
          validado_por?: string | null
          whatsapp?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "vitrine_fornecedores_producer_id_fkey"
            columns: ["producer_id"]
            isOneToOne: false
            referencedRelation: "producers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vitrine_fornecedores_producer_id_fkey"
            columns: ["producer_id"]
            isOneToOne: false
            referencedRelation: "producers_cpf_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vitrine_fornecedores_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vitrine_fornecedores_settlement_id_fkey"
            columns: ["settlement_id"]
            isOneToOne: false
            referencedRelation: "settlements"
            referencedColumns: ["id"]
          },
        ]
      }
      vitrine_ofertas: {
        Row: {
          ativo: boolean
          capacidade_mensal: number | null
          created_at: string
          created_by: string | null
          embalagem: string | null
          emite_nota: boolean | null
          entrega_propria: boolean | null
          forma: string | null
          fornecedor_id: string
          frequencia: string | null
          id: string
          meses: number[]
          observacao: string | null
          preco: number | null
          preco_atualizado_em: string | null
          preco_entregue: boolean
          preco_inclui: string[]
          produto_id: string
          programa: string | null
          qtd_aceita: number | null
          qtd_mensal: number | null
          registro_sanitario: string | null
          secretaria_id: string
          situacao: string
          situacao_em: string | null
          situacao_por: string | null
          unidade: string
          updated_at: string
          validade_dias: number | null
          variedade_id: string | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          capacidade_mensal?: number | null
          created_at?: string
          created_by?: string | null
          embalagem?: string | null
          emite_nota?: boolean | null
          entrega_propria?: boolean | null
          forma?: string | null
          fornecedor_id: string
          frequencia?: string | null
          id?: string
          meses?: number[]
          observacao?: string | null
          preco?: number | null
          preco_atualizado_em?: string | null
          preco_entregue?: boolean
          preco_inclui?: string[]
          produto_id: string
          programa?: string | null
          qtd_aceita?: number | null
          qtd_mensal?: number | null
          registro_sanitario?: string | null
          secretaria_id?: string
          situacao?: string
          situacao_em?: string | null
          situacao_por?: string | null
          unidade?: string
          updated_at?: string
          validade_dias?: number | null
          variedade_id?: string | null
        }
        Update: {
          ativo?: boolean
          capacidade_mensal?: number | null
          created_at?: string
          created_by?: string | null
          embalagem?: string | null
          emite_nota?: boolean | null
          entrega_propria?: boolean | null
          forma?: string | null
          fornecedor_id?: string
          frequencia?: string | null
          id?: string
          meses?: number[]
          observacao?: string | null
          preco?: number | null
          preco_atualizado_em?: string | null
          preco_entregue?: boolean
          preco_inclui?: string[]
          produto_id?: string
          programa?: string | null
          qtd_aceita?: number | null
          qtd_mensal?: number | null
          registro_sanitario?: string | null
          secretaria_id?: string
          situacao?: string
          situacao_em?: string | null
          situacao_por?: string | null
          unidade?: string
          updated_at?: string
          validade_dias?: number | null
          variedade_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "vitrine_ofertas_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "vitrine_fornecedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vitrine_ofertas_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "vitrine_produtos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vitrine_ofertas_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vitrine_ofertas_variedade_id_fkey"
            columns: ["variedade_id"]
            isOneToOne: false
            referencedRelation: "vitrine_variedades"
            referencedColumns: ["id"]
          },
        ]
      }
      vitrine_precos_hist: {
        Row: {
          id: string
          oferta_id: string
          preco: number | null
          preco_entregue: boolean | null
          registrado_em: string
          registrado_por: string | null
          secretaria_id: string
          unidade: string | null
        }
        ComputedFields: never
        Insert: {
          id?: string
          oferta_id: string
          preco?: number | null
          preco_entregue?: boolean | null
          registrado_em?: string
          registrado_por?: string | null
          secretaria_id?: string
          unidade?: string | null
        }
        Update: {
          id?: string
          oferta_id?: string
          preco?: number | null
          preco_entregue?: boolean | null
          registrado_em?: string
          registrado_por?: string | null
          secretaria_id?: string
          unidade?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "vitrine_precos_hist_oferta_id_fkey"
            columns: ["oferta_id"]
            isOneToOne: false
            referencedRelation: "vitrine_ofertas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vitrine_precos_hist_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
        ]
      }
      vitrine_produtos: {
        Row: {
          ativo: boolean
          categoria: string
          created_at: string
          id: string
          nome: string
          secretaria_id: string
          unidade_padrao: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          categoria: string
          created_at?: string
          id?: string
          nome: string
          secretaria_id?: string
          unidade_padrao?: string
        }
        Update: {
          ativo?: boolean
          categoria?: string
          created_at?: string
          id?: string
          nome?: string
          secretaria_id?: string
          unidade_padrao?: string
        }
        Relationships: [
          {
            foreignKeyName: "vitrine_produtos_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
        ]
      }
      vitrine_variedades: {
        Row: {
          ativo: boolean
          created_at: string
          id: string
          nome: string
          produto_id: string
          secretaria_id: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          created_at?: string
          id?: string
          nome: string
          produto_id: string
          secretaria_id?: string
        }
        Update: {
          ativo?: boolean
          created_at?: string
          id?: string
          nome?: string
          produto_id?: string
          secretaria_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vitrine_variedades_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "vitrine_produtos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vitrine_variedades_secretaria_id_fkey"
            columns: ["secretaria_id"]
            isOneToOne: false
            referencedRelation: "secretarias"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      delivery_lot_summary: {
        Row: {
          created_at: string | null
          created_by: string | null
          demand_type_category: string | null
          demand_type_id: string | null
          demand_type_name: string | null
          finalized_quantity: number | null
          id: string | null
          initial_quantity: number | null
          is_active: boolean | null
          lot_date: string | null
          name: string | null
          notes: string | null
          remaining_quantity: number | null
          reserved_quantity: number | null
          responsible_technician_id: string | null
          supplier: string | null
          termo_objeto: string | null
          unit: string | null
          usa_termo_padrao: boolean | null
          used_quantity: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "delivery_lots_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "delivery_lots_demand_type_id_fkey"
            columns: ["demand_type_id"]
            isOneToOne: false
            referencedRelation: "demand_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "delivery_lots_responsible_technician_id_fkey"
            columns: ["responsible_technician_id"]
            isOneToOne: false
            referencedRelation: "responsible_technicians"
            referencedColumns: ["id"]
          },
        ]
      }
      producers_cpf_view: {
        Row: {
          cpf_display: string | null
          created_at: string | null
          dap_cap: string | null
          id: string | null
          latitude: number | null
          location_id: string | null
          location_name: string | null
          longitude: number | null
          name: string | null
          phone: string | null
          property_name: string | null
          property_size: number | null
          settlement_id: string | null
        }
        ComputedFields: never
        Insert: {
          cpf_display?: never
          created_at?: string | null
          dap_cap?: string | null
          id?: string | null
          latitude?: number | null
          location_id?: string | null
          location_name?: string | null
          longitude?: number | null
          name?: string | null
          phone?: string | null
          property_name?: string | null
          property_size?: number | null
          settlement_id?: string | null
        }
        Update: {
          cpf_display?: never
          created_at?: string | null
          dap_cap?: string | null
          id?: string | null
          latitude?: number | null
          location_id?: string | null
          location_name?: string | null
          longitude?: number | null
          name?: string | null
          phone?: string | null
          property_name?: string | null
          property_size?: number | null
          settlement_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "producers_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "producers_settlement_id_fkey"
            columns: ["settlement_id"]
            isOneToOne: false
            referencedRelation: "settlements"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      condutor_registrar_ponto: {
        Args: {
          _id: string
          _viagem_id: string
          _tipo: string
          _quando: string
          _latitude: number
          _longitude: number
          _precisao_m?: number | null
          _foto_path?: string | null
          _local?: string | null
          _observacao?: string | null
        }
        Returns: string
      }
      meu_condutor_id: {
        Args: Record<PropertyKey, never>
        Returns: string | null
      }
      minhas_viagens: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          status: string
          saida_prevista: string | null
          retorno_previsto: string | null
          origem: string | null
          destino: string | null
          finalidade: string | null
          saida_em: string | null
          chegada_em: string | null
          veiculo: string
          placa: string | null
          pontos: Json
        }[]
      }
      registrar_ponto_viagem: {
        Args: {
          _viagem_id: string
          _tipo: string
          _quando: string
          _latitude: number
          _longitude: number
          _fonte?: string
          _precisao_m?: number | null
          _local?: string | null
          _km?: number | null
          _observacao?: string | null
        }
        Returns: string
      }
      admin_producer_cpfs: {
        Args: Record<PropertyKey, never>
        Returns: {
          cpf: string
          id: string
        }[]
      }
      admin_profile_cpfs: {
        Args: Record<PropertyKey, never>
        Returns: {
          cpf: string
          id: string
        }[]
      }
      batch_update_service_positions: {
        Args: { updates: Json }
        Returns: undefined
      }
      bootstrap_first_admin: { Args: { _user_id: string }; Returns: boolean }
      coordenada_propriedade_do_atendimento: {
        Args: { _service_id: string }
        Returns: {
          lat: number
          lng: number
        }[]
      }
      coordenada_valida: {
        Args: { _lat: number; _lng: number }
        Returns: boolean
      }
      copiar_localizacao_para_propriedade: {
        Args: { _service_id: string }
        Returns: boolean
      }
      cpf_digitos: { Args: { _v: string }; Returns: string }
      cpf_formatado: { Args: { _v: string }; Returns: string }
      custo_maquinas: {
        Args: { _fim: string; _inicio: string }
        Returns: {
          atendimentos: number
          categoria: string
          custo_combustivel: number
          custo_hora: number
          custo_manutencao: number
          custo_total: number
          hectares: number
          horas: number
          litros: number
          litros_atendimentos: number
          litros_hora: number
          litros_sem_preco: number
          machinery_id: string
          manutencoes: number
          manutencoes_sem_custo: number
          nome: string
        }[]
      }
      decrypt_cpf: { Args: { encrypted_cpf: string }; Returns: string }
      demanda_pontos: {
        Args: { _demand_type_id?: string }
        Returns: {
          abertos: number
          latitude: number
          longitude: number
        }[]
      }
      demanda_por_assentamento: {
        Args: { _demand_type_id?: string; _fim: string; _inicio: string }
        Returns: {
          abertos: number
          concluidos: number
          espera_max_dias: number
          espera_media_dias: number
          horas_pedidas: number
          horas_trabalhadas: number
          latitude: number
          longitude: number
          nome: string
          posicao: string
          settlement_id: string
        }[]
      }
      desfazer_unificacao: { Args: { _backup_id: string }; Returns: Json }
      encrypt_cpf: { Args: { plain_cpf: string }; Returns: string }
      has_any_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_coordenador: { Args: { _uid: string }; Returns: boolean }
      mask_cpf: { Args: { plain_cpf: string }; Returns: string }
      minha_secretaria: { Args: Record<PropertyKey, never>; Returns: string }
      next_comunicado_dam: { Args: Record<PropertyKey, never>; Returns: number }
      nome_normalizado: { Args: { _v: string }; Returns: string }
      operator_shares_service: {
        Args: {
          _demand_type_id: string
          _producer_id: string
          _property_id: string
          _settlement_id: string
          _uid: string
        }
        Returns: boolean
      }
      pode_gerir_associacoes: { Args: { _uid: string }; Returns: boolean }
      pode_gerir_oficios: { Args: { _uid: string }; Returns: boolean }
      produtores_parecidos: {
        Args: {
          _cpf?: string
          _ignorar_id?: string
          _nome: string
          _settlement_id?: string
          _telefone?: string
        }
        Returns: {
          id: string
          motivo: string
          name: string
          settlement_name: string
        }[]
      }
      proximo_numero_oficio: { Args: { _ano: number }; Returns: number }
      registrar_arquivo_oficio: {
        Args: {
          _motivo?: string
          _nome: string
          _oficio_id: string
          _path: string
          _tamanho: number
        }
        Returns: number
      }
      secretaria_do_usuario: { Args: { _uid: string }; Returns: string }
      secretarias_visiveis: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      transparencia_resumo: { Args: { _ano: number }; Returns: Json }
      unificar_produtores: {
        Args: { _manter: string; _remover: string }
        Returns: Json
      }
    }
    Enums: {
      app_role: "admin" | "operator" | "motorista"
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
      app_role: ["admin", "operator", "motorista"],
    },
  },
} as const
