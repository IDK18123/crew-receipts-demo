import type { MaterialCommunityIcons } from '@expo/vector-icons';
import type React from 'react';
import type { Category } from './types';

export const CAT_ICON: Record<Category, React.ComponentProps<typeof MaterialCommunityIcons>['name']> = {
  fuel: 'gas-station',
  materials: 'tools',
  other: 'receipt',
};
