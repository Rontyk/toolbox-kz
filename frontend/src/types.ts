export type Unit = "HOUR" | "DAY";
export type CellStatus = "AVAILABLE" | "RENTED" | "MAINTENANCE";
export type Stage = "PAID" | "PICKED" | "RETURNED";

export interface Item {
  id: number;
  name: string;
  category: string;
  description: string;
  icon: string;
  priceHour: number;
  priceDay: number;
  itemValue: number;
  condition: string;
  accessories: string;
  availableCount: number;
}

export interface Location {
  cellId: number;
  number: number;
  status: CellStatus;
  lockerId: number;
  lockerName: string;
  city: string;
  address: string;
  busy: { from: string; to: string }[];
}

export interface ItemDetails {
  item: Item;
  locations: Location[];
}

export interface Locker {
  id: number;
  name: string;
  city: string;
  address: string;
  lat: number | null;
  lng: number | null;
  availableItems: number;
  totalCells: number;
}

export interface Cell {
  id: number;
  number: number;
  status: CellStatus;
  item: Item | null;
}

export interface LockerDetails {
  id: number;
  name: string;
  city: string;
  address: string;
  cells: Cell[];
}

export interface Rental {
  id: number;
  itemName: string;
  icon: string;
  priceHour: number;
  lockerId: number;
  lockerName: string;
  lockerAddress: string;
  city: string;
  cellNumber: number;
  startAt: string;
  dueAt: string;
  pickupUntil: string;
  pickedUpAt: string | null;
  returnedAt: string | null;
  status: "ACTIVE" | "RETURNED";
  stage: Stage;
  pickupCode: string;
  basePrice: number;
  protectionFee: number;
  itemValue: number;
  extraFee: number;
  totalCharged: number | null;
  debt: number;
  booked: boolean;
  refunded: boolean;
  pickupExpired: boolean;
  overdue: boolean;
  overdueHours: number;
  overdueFee: number;
}

export interface Unlocked {
  action: "PICKUP" | "RETURN";
  cellNumber: number;
  itemName: string;
  icon: string;
  message: string;
}

export interface Qr {
  payload: string;
  dataUrl: string;
  rental: Rental;
}

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: "USER" | "ADMIN";
  iinLast4: string | null;
  needsDocuments: boolean;
  debt: number;
}

export interface StatsRow {
  name: string;
  rentals: number;
  revenue: number;
}

export interface Stats {
  totals: { revenue: number; active: number; total: number; users: number; utilization: number; debt: number };
  byItem: StatsRow[];
  byLocker: StatsRow[];
}

export interface AdminRental {
  rental: Rental;
  userName: string;
  userEmail: string;
}

export interface AdminUser extends User {
  rentals: number;
  createdAt: string;
}
