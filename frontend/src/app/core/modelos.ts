export type Perfil = 'voluntario' | 'coordenacao';

export interface Usuario {
  id: number;
  first_name: string;
  email: string;
  perfil: Perfil;
}

export interface RespostaLogin {
  token: string;
  usuario: Usuario;
}

export interface FamiliaDoDia {
  id: number;
  nome_responsavel: string;
  bairro: string;
  bairro_nome: string;
  num_moradores: number;
  // Só em quem já recebeu:
  hora?: string;
  registrado_por_nome?: string;
  origem_registro?: 'online' | 'offline';
}

export interface Contadores {
  total: number;
  ja_receberam: number;
  faltam_receber: number;
}

export interface Distribuicao {
  data: string;
  faltam_receber: FamiliaDoDia[];
  ja_receberam: FamiliaDoDia[];
  contadores: Contadores;
}

export interface NovaEntrega {
  familia: number;
  origem_registro?: 'online' | 'offline';
  registrado_no_aparelho_em?: string;
}

export interface Entrega {
  id: number;
  familia: number;
  familia_nome: string;
  data_entrega: string;
  hora_registro: string;
  registrado_por_nome: string;
  origem_registro: 'online' | 'offline';
}

export interface ErroDuplicidade {
  codigo: 'duplicidade';
  mensagem: string;
  entrega: { id: number; hora_registro: string; registrado_por_nome: string };
}
