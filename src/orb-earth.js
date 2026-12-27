//earth.js
//require core.js, time.js
import { heliocentricXYZ } from './orb-vsop87a-evaluate.js';
import { bindSeries, seriesTable } from './orb-vsop87a-registry.js';

export class Earth {
  constructor(options = {}){
    this.vsop_options = options;
    bindSeries(this, 'Earth', options);
  }
  xyz = (date) => heliocentricXYZ(seriesTable(this), date);
  radec = (date) => {
    return null;
  }
}
