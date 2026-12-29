export type Rol = "CLIENTE" | "ADMINISTRADOR" | "VENDEDOR";

export type MetodoPago = "MERCADO_PAGO" | "EFECTIVO";
export type TipoEntrega = "ENCUENTRO_LOCAL" | "ENVIO_EN_EL_DIA";
export type TipoItem = "CATALOGO" | "PERSONALIZADO";
export type Talle = "S" | "M" | "L" | "XL" | "XXL";
export type EstadoPedido =
  | "PENDIENTE"
  | "PAGADO"
  | "EN_PRODUCCION"
  | "ENVIADO"
  | "ENTREGADO"
  | "CANCELADO";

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
  destacado?: boolean;
  visible: boolean;
  talles: TalleProducto[];
  createdAt: string;
}

export interface CreateCatalogDto {
  nombre: string;
  descripcion?: string;
  imagenUrl?: string;
  destacado?: boolean;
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
  destacado?: boolean;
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
  estado?: EstadoPedido;
}

export interface UpdateOrderStatusDto {
  estado: EstadoPedido;
}

export interface PrecioPersonalizado {
  talle: Talle;
  precio: number | string;
  updatedAt: string;
}

export type ColorRemera = "Tiza" | "Gris humo" | "Negro";

export interface DisenioPersonalizado {
  color?: ColorRemera | null;
  id: string;
  usuarioId: string;
  imagenUrl: string;
  posicionX: number;
  posicionY: number;
  escala: number;
  talle: Talle;
  precio: number | string;
  createdAt: string;
}

export interface CreateDisenioDto {
  color: ColorRemera;
  imagenUrl: string;
  posicionX: number;
  posicionY: number;
  escala: number;
  talle: Talle;
}

export interface UploadResponse {
  url: string;
  provider: "cloudinary" | "local";
}

export interface ItemPedido {
  id: string;
  pedidoId: string;
  tipo: TipoItem;
  talleProductoId?: string | null;
  disenioPersonalizadoId?: string | null;
  cantidad: number;
  precioUnitario: number | string;
  talleProducto?: (TalleProducto & { producto?: Producto }) | null;
  disenioPersonalizado?: DisenioPersonalizado | null;
}

export interface PedidoAdmin extends Pedido {
  usuario: { email: string };
}

export interface Pedido {
  id: string;
  usuarioId: string;
  items: ItemPedido[];
  estado: EstadoPedido;
  metodoPago: MetodoPago;
  tipoEntrega: TipoEntrega;
  total: number | string;
  createdAt: string;
  updatedAt: string;
  direccionEntrega?: string | null;
  telefonoContacto?: string | null;
  mpPaymentId?: string | null;
  mpPreferenceId?: string | null;
  mpPreferenceExpiresAt?: string | null;
  ultimoMailEstado?: EstadoPedido | null;
  revisionPago?: string | null;
  revisionResueltaAt?: string | null;
}

// Autenticación
export interface AuthUser {
  id: string;
  email: string;
  nombre?: string | null;
  rol: Rol;
  /** Lo informa /auth/me: tiene que confirmar el correo para comprar. */
  debeVerificarEmail?: boolean;
}

export interface Arrepentimiento {
  id: string;
  codigo: string;
  email: string;
  numeroPedido: string | null;
  comentario: string | null;
  createdAt: string;
  resueltoAt: string | null;
  pedido: Pick<Pedido, "id" | "estado" | "metodoPago" | "total"> | null;
}

export interface AuthResponse {
  access_token: string;
  usuario: AuthUser;
}

export interface RegisterDto {
  email: string;
  password: string;
  nombre?: string;
}

export interface LoginDto {
  email: string;
  password: string;
}

// Checkout y pagos
export interface CheckoutItemDto {
  tipo: TipoItem;
  talleProductoId?: string;
  disenioPersonalizadoId?: string;
  cantidad: number;
}

export interface CreateCheckoutDto {
  items: CheckoutItemDto[];
  metodoPago: MetodoPago;
  tipoEntrega: TipoEntrega;
  localidad: string;
  direccion?: string;
  telefonoContacto: string;
}

export interface PreferenceResponse {
  pedidoId: string;
  preferenceId: string | null;
  initPoint: string | null;
  sandboxInitPoint: string | null;
  expiresAt?: string;
}

export interface PaymentSyncResponse {
  pedidoId: string;
  estado: EstadoPedido;
  estadoPago: string;
}
