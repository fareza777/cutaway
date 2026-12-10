/**
 * Consolidated macro-category groups for Library browsing.
 *
 * Raw `doc.category` strings remain untouched in content JSONs for full detail
 * on each card, while the horizontal filter strip collapses 14 sparse categories
 * (8 of which held only 1 object) into 5 balanced macro-groups.
 */

import type { TranslationKey } from '@/i18n/strings';

export type CategoryGroupId = 'Appliances' | 'Mechanics' | 'Aerospace' | 'Electronics' | 'Anatomy';

export const CATEGORY_GROUPS: { id: CategoryGroupId; labelKey: TranslationKey; members: readonly string[] }[] = [
  {
    id: 'Appliances',
    labelKey: 'group.Appliances',
    members: ['Appliances'],
  },
  {
    id: 'Mechanics',
    labelKey: 'group.Mechanics',
    members: ['Mechanical', 'Industrial', 'Agriculture', 'Construction', 'Marine', 'Robotics'],
  },
  {
    id: 'Aerospace',
    labelKey: 'group.Aerospace',
    members: ['Aerospace', 'Energy'],
  },
  {
    id: 'Electronics',
    labelKey: 'group.Electronics',
    members: ['Electronics', 'Computing', 'Optics'],
  },
  {
    id: 'Anatomy',
    labelKey: 'group.Anatomy',
    members: ['Anatomy', 'Medical'],
  },
];

export function matchesCategoryGroup(rawCategory: string, groupId: string | null): boolean {
  if (!groupId) return true;
  const group = CATEGORY_GROUPS.find((g) => g.id === groupId);
  if (!group) return rawCategory === groupId;
  return group.members.includes(rawCategory);
}
