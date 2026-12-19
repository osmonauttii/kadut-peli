export type Lang = 'fi' | 'sv';

export interface StreetFeature {
  id: number;
  fi: string;
  sv: string;
  district: string;
  districts: string[];
  /** Bridges are drawn on the map but are never asked or selectable. */
  kind: 'street' | 'bridge';
  cx: number;
  cy: number;
  paths: string[];
}

export interface DistrictFeature {
  code: string;
  paths: string[];
}

export interface ParkFeature {
  d: string;
  lvl: number;
}

export interface TurkuMapData {
  bounds: {
    width: number;
    height: number;
  };
  districts: DistrictFeature[];
  water: string[];
  parks: ParkFeature[];
  buildings: string[];
  streets: StreetFeature[];
}
