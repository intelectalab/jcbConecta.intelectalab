import {
  ArrowRightLeft, BadgeCheck, Banknote, BarChart3, Bot, Boxes, CalendarRange, Circle, ClipboardCheck, Crown, Factory, FileText, Gift, Handshake, Heart, Home,
  LayoutDashboard, LifeBuoy, MapPinned, Megaphone, MessageCircle, MessageSquare, MessageSquareWarning, Package, PackageCheck, PackageOpen, Receipt, ScrollText,
  Settings, ShieldCheck, Ship, ShoppingCart, Star, Trash2, Truck, UserCog, Users, UsersRound, Wallet, Warehouse,
} from 'lucide-react'

/** Iconos del menú por nombre (columna modulos.icono). Cada entrega agrega los suyos. */
const ICONOS = {
  ArrowRightLeft, BadgeCheck, Banknote, BarChart3, Bot, Boxes, CalendarRange, ClipboardCheck, Crown, Factory, FileText, Gift, Handshake, Heart, Home,
  LayoutDashboard, LifeBuoy, MapPinned, Megaphone, MessageCircle, MessageSquare, MessageSquareWarning, Package, PackageCheck, PackageOpen, Receipt, ScrollText,
  Settings, ShieldCheck, Ship, ShoppingCart, Star, Trash2, Truck, UserCog, Users, UsersRound, Wallet, Warehouse,
}

export const iconoPorNombre = (nombre) => ICONOS[nombre] ?? Circle
