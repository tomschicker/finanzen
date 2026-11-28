import {
  Baby, Book, Briefcase, Bus, Car, Circle, CircleEllipsis, CirclePlus, Coffee, Dog, Dumbbell, Fuel, Gamepad2, Gift,
  GraduationCap, HandCoins, HeartPulse, Home, Landmark, Music, PiggyBank, Plane, Receipt, Shield, Shirt, ShoppingCart,
  Smartphone, Sparkles, Ticket, TrendingUp, Tv, Undo2, Utensils, Wrench, Zap, type LucideIcon,
} from 'lucide-react';

export const ICONS: Record<string, LucideIcon> = {
  home: Home, 'shopping-cart': ShoppingCart, car: Car, shield: Shield, tv: Tv, ticket: Ticket,
  'heart-pulse': HeartPulse, shirt: Shirt, coffee: Coffee, 'graduation-cap': GraduationCap, gift: Gift,
  'piggy-bank': PiggyBank, 'circle-ellipsis': CircleEllipsis, briefcase: Briefcase, 'hand-coins': HandCoins,
  'undo-2': Undo2, 'trending-up': TrendingUp, 'circle-plus': CirclePlus, utensils: Utensils, plane: Plane,
  baby: Baby, dog: Dog, dumbbell: Dumbbell, smartphone: Smartphone, zap: Zap, fuel: Fuel, bus: Bus, book: Book,
  music: Music, gamepad: Gamepad2, wrench: Wrench, landmark: Landmark, receipt: Receipt, sparkles: Sparkles, circle: Circle,
};

export function CategoryIcon({ icon, color, size = 'md' }: { icon: string; color: string; size?: 'sm' | 'md' | 'lg' }) {
  const Icon = ICONS[icon] ?? Circle;
  const box = size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-12 w-12' : 'h-10 w-10';
  const ic = size === 'sm' ? 16 : size === 'lg' ? 24 : 20;
  return (
    <span className={`inline-flex shrink-0 items-center justify-center rounded-full ${box}`} style={{ backgroundColor: `${color}22`, color }}>
      <Icon size={ic} aria-hidden />
    </span>
  );
}
