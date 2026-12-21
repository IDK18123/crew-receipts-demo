import React from 'react';
import {Exterior} from './Exterior';
import {Hallway} from './Hallway';
import {IndustrialCorridor} from './IndustrialCorridor';
import {SecurityOffice} from './SecurityOffice';

/**
 * Environment registry. A scene's `environment.type` picks the component and
 * `environment.params` is passed through. Register new locations here.
 */
export const environments: Record<string, React.FC<{params?: any}>> = {
  hallway: Hallway,
  exterior: Exterior,
  securityOffice: SecurityOffice,
  industrialCorridor: IndustrialCorridor,
};
