import {SnowTown} from './SnowTown';
import React from 'react';
import {Exterior} from './Exterior';
import {Factory} from './Factory';
import {Hallway} from './Hallway';
import {IndustrialCorridor} from './IndustrialCorridor';
import {Bedroom} from './Bedroom';
import {Coast} from './Coast';
import {Sanctuary} from './Bunker';
import {LivingRoom} from './LivingRoom';
import {SecurityOffice} from './SecurityOffice';
import {Sky, SkyEye} from './Sky';
import {Suburb} from './Suburb';
import {Subway} from './Subway';
import {LastCity} from '../../productions/the-last-city/world';

/**
 * Environment registry. A scene's `environment.type` picks the component and
 * `environment.params` is passed through. Register new locations here.
 */
export const environments: Record<string, React.FC<{params?: any}>> = {
  hallway: Hallway,
  exterior: Exterior,
  securityOffice: SecurityOffice,
  industrialCorridor: IndustrialCorridor,
  livingRoom: LivingRoom,
  bedroom: Bedroom,
  factory: Factory,
  suburb: Suburb,
  sanctuary: Sanctuary,
  coast: Coast,
  sky: Sky,
  snowTown: SnowTown,
  skyEye: SkyEye,
  subway: Subway,
  lastCity: LastCity,
};
