export interface TalleProducto {
  id: string;
  talle: string;
  precio: number | string;
  stock: number;
}

export interface Producto {
  id: string;
  nombre: string;
  descripcion?: string;
  imagenUrl?: string;
  visible: boolean;
  talles: TalleProducto[];
  createdAt: string;
}

export interface CreateCatalogDto {
  nombre: string;
  descripcion?: string;
  imagenUrl?: string;
  visible?: boolean;
  talles?: CreateTalleProductoDto[];
}

export interface CreateTalleProductoDto {
  talle: string;
  precio: number;
  stock?: number;
}

export interface UpdateCatalogDto {
  nombre?: string;
  descripcion?: string;
  imagenUrl?: string;
  visible?: boolean;
  talles?: UpdateTalleProductoDto[];
}

export interface UpdateTalleProductoDto {
  talle?: string;
  precio?: number;
  stock?: number;
}

export interface SetProductVisibilityDto {
  visible: boolean;
}

export interface FilterOrdersDto {
  estado?: string;
}

export interface UpdateOrderStatusDto {
  estado: string;
}

export interface ItemPedido {
  id: string;
  pedidoId: string;
  tipo: string;
  talleProductoId?: string;
  disenioPersonalizadoId?: string;
  cantidad: number;
  precioUnitario: number;
}

export interface Pedido {
  id: string;
  usuarioId: string;
  items: ItemPedido[];
  estado: string;
  metodoPago: string;
  tipoEntrega: string;
  total: number;
  createdAt: string;
  updatedAt: string;
}