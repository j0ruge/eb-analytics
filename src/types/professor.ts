export interface Professor {
  id: string;
  doc_id: string | null; // CPF limpo (11 dígitos) ou null quando não informado
  name: string;
  created_at: string;
}
