import {
  BriefcaseBusiness,
  CarFront,
  CircleDot,
  GraduationCap,
  Hospital,
  Leaf,
  Mosque,
  ShoppingBag,
  TrainFront,
  UsersRound,
  Utensils,
  type LucideIcon,
} from "lucide-react";
import type { PlaceCategory } from "@/lib/places/schema";

// Keep in sync with CATEGORY_ICON_NAMES in scripts/gen-category-icons.mjs (tested).
export const CATEGORY_ICONS: Record<PlaceCategory, LucideIcon> = {
  mosque: Mosque,
  musalla: UsersRound,
  restaurant_cafe: Utensils,
  shop_mall: ShoppingBag,
  university_school: GraduationCap,
  workplace: BriefcaseBusiness,
  rest_area: CarFront,
  transport_hub: TrainFront,
  hospital: Hospital,
  multifaith_room: Leaf,
  other: CircleDot,
};

export function CategoryIcon({
  category,
  className,
}: {
  category: PlaceCategory;
  className?: string;
}) {
  const Icon = CATEGORY_ICONS[category];
  return <Icon aria-hidden="true" className={className} />;
}
