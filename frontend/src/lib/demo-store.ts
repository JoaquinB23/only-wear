export interface DemoSize {
  /** id del TalleProducto en el backend (solo en datos reales del catálogo). */
  id?: string;
  label: string;
  price: number;
  stock: number;
}

export interface DemoProduct {
  id: string;
  name: string;
  description: string;
  category: string;
  image: string;
  visible: boolean;
  sizes: DemoSize[];
}

export type OrderStatus =
  | "PENDIENTE"
  | "PAGADO"
  | "EN_PRODUCCION"
  | "ENVIADO"
  | "ENTREGADO";

export interface DemoOrder {
  id: string;
  date: string;
  total: number;
  items: { name: string; quantity: number }[];
  status: OrderStatus;
}

export interface DemoSnapshot {
  products: DemoProduct[];
  orders: DemoOrder[];
}

const initialSnapshot: DemoSnapshot = {
  products: [
    {
      id: "remera-esencial",
      name: "Remera Esencial",
      description: "Una prenda de todos los días, hecha para durar. Algodón suave, calce relajado y un diseño que combina con todo.",
      category: "Básicos",
      image: "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=1000&q=85",
      visible: true,
      sizes: [
        { label: "S", price: 24900, stock: 12 },
        { label: "M", price: 24900, stock: 18 },
        { label: "L", price: 25900, stock: 9 },
      ],
    },
    {
      id: "campera-urbana",
      name: "Campera Urbana",
      description: "Una capa liviana para acompañarte en cualquier plan. Silueta contemporánea, bolsillos funcionales y terminaciones cuidadas.",
      category: "Abrigos",
      image: "https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=1000&q=85",
      visible: true,
      sizes: [
        { label: "S", price: 78900, stock: 5 },
        { label: "M", price: 78900, stock: 8 },
        { label: "L", price: 82900, stock: 4 },
      ],
    },
    {
      id: "denim-recto",
      name: "Jean Recto",
      description: "Denim de textura auténtica y corte recto. Un clásico versátil que gana carácter con cada uso.",
      category: "Pantalones",
      image: "https://images.unsplash.com/photo-1542272604-787c3835535d?auto=format&fit=crop&w=1000&q=85",
      visible: true,
      sizes: [
        { label: "28", price: 64900, stock: 6 },
        { label: "30", price: 64900, stock: 10 },
        { label: "32", price: 67900, stock: 7 },
      ],
    },
    {
      id: "buzo-norte",
      name: "Buzo Norte",
      description: "Abrigo cómodo con interior suave y volumen equilibrado. Ideal para sumar una capa cálida sin perder estilo.",
      category: "Abrigos",
      image: "https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=1000&q=85",
      visible: true,
      sizes: [
        { label: "S", price: 58900, stock: 7 },
        { label: "M", price: 58900, stock: 11 },
        { label: "L", price: 61900, stock: 5 },
      ],
    },
    {
      id: "camisa-lino",
      name: "Camisa de Lino",
      description: "Lino liviano con una caída natural y fresca. Una silueta relajada para vestir con sencillez durante todo el año.",
      category: "Camisas",
      image: "https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&w=1000&q=85",
      visible: true,
      sizes: [
        { label: "S", price: 54900, stock: 4 },
        { label: "M", price: 54900, stock: 8 },
        { label: "L", price: 57900, stock: 6 },
      ],
    },
    {
      id: "remera-pesada",
      name: "Remera Heavy",
      description: "Algodón de mayor gramaje, estructura marcada y un calce amplio. Un básico con presencia propia.",
      category: "Básicos",
      image: "https://images.unsplash.com/photo-1618354691373-d851c5c3a990?auto=format&fit=crop&w=1000&q=85",
      visible: true,
      sizes: [
        { label: "S", price: 32900, stock: 0 },
        { label: "M", price: 32900, stock: 0 },
        { label: "L", price: 34900, stock: 0 },
      ],
    },
    {
      id: "remera-oversize",
      name: "Remera Oversize",
      description: "Una remera de calce amplio en algodón suave color grafito. Cómoda, simple y lista para todos los días.",
      category: "Básicos",
      image: "https://images.unsplash.com/photo-1562157873-818bc0726f68?auto=format&fit=crop&w=1000&q=85",
      visible: true,
      sizes: [
        { label: "S", price: 29900, stock: 8 },
        { label: "M", price: 29900, stock: 12 },
        { label: "L", price: 31900, stock: 7 },
      ],
    },
    {
      id: "remera-oversize",
      name: "Remera Oversize",
      description: "Una remera de calce amplio en algodón suave color grafito. Cómoda, simple y lista para todos los días.",
      category: "Básicos",
      image: "https://images.unsplash.com/photo-1562157873-818bc0726f68?auto=format&fit=crop&w=1000&q=85",
      visible: true,
      sizes: [
        { label: "S", price: 29900, stock: 8 },
        { label: "M", price: 29900, stock: 12 },
        { label: "L", price: 31900, stock: 7 },
      ],
    },
  ],
  orders: [
    {
      id: "OW-2048",
      date: "2026-10-25T15:32:00.000Z",
      total: 103800,
      items: [
        { name: "Campera Urbana", quantity: 1 },
        { name: "Remera Esencial", quantity: 1 },
      ],
      status: "PENDIENTE",
    },
    {
      id: "OW-2047",
      date: "2026-10-24T11:18:00.000Z",
      total: 64900,
      items: [{ name: "Jean Recto", quantity: 1 }],
      status: "PAGADO",
    },
    {
      id: "OW-2046",
      date: "2026-10-23T17:45:00.000Z",
      total: 113800,
      items: [
        { name: "Buzo Norte", quantity: 1 },
        { name: "Remera Esencial", quantity: 2 },
      ],
      status: "EN_PRODUCCION",
    },
    {
      id: "OW-2045",
      date: "2026-10-22T09:10:00.000Z",
      total: 54900,
      items: [{ name: "Camisa de Lino", quantity: 1 }],
      status: "ENVIADO",
    },
    {
      id: "OW-2044",
      date: "2026-10-20T13:05:00.000Z",
      total: 78900,
      items: [{ name: "Campera Urbana", quantity: 1 }],
      status: "ENTREGADO",
    },
  ],
};

let snapshot = initialSnapshot;
const listeners = new Set<() => void>();

const orderTransitions: Record<OrderStatus, OrderStatus | null> = {
  PENDIENTE: "PAGADO",
  PAGADO: "EN_PRODUCCION",
  EN_PRODUCCION: "ENVIADO",
  ENVIADO: "ENTREGADO",
  ENTREGADO: null,
};

export function subscribeDemoStore(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getDemoSnapshot(): DemoSnapshot {
  return snapshot;
}

function publish(nextSnapshot: DemoSnapshot): void {
  snapshot = nextSnapshot;
  listeners.forEach((listener) => listener());
}

export function saveDemoProduct(product: DemoProduct): void {
  const exists = snapshot.products.some((item) => item.id === product.id);
  const products = exists
    ? snapshot.products.map((item) => (item.id === product.id ? product : item))
    : [product, ...snapshot.products];

  publish({ ...snapshot, products });
}

export function toggleDemoProductVisibility(id: string): void {
  const products = snapshot.products.map((product) =>
    product.id === id ? { ...product, visible: !product.visible } : product,
  );
  publish({ ...snapshot, products });
}

export function nextOrderStatus(status: OrderStatus): OrderStatus | null {
  return orderTransitions[status];
}

export function advanceDemoOrder(id: string): boolean {
  let updated = false;
  const orders = snapshot.orders.map((order) => {
    const nextStatus = orderTransitions[order.status];
    if (order.id !== id || !nextStatus) return order;
    updated = true;
    return { ...order, status: nextStatus };
  });

  if (updated) publish({ ...snapshot, orders });
  return updated;
}
