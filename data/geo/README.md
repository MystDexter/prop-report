# Borough outlines

`london-boroughs.json` holds the 33 London boroughs, one feature per borough with `borough` (name) and `code` (ONS code) properties. The names match the ONS rent data exactly; a test checks this.

- Source: Office for National Statistics, *Local Authority Districts (December 2025) Boundaries UK BSC* (super generalised, 200 m, clipped to the coastline), from the ONS Open Geography Portal. Contains OS data © Crown copyright and database right 2025. Source: Office for National Statistics licensed under the Open Government Licence v3.0.
- Processing (`npm run geo -- path/to/file.geojson`): keeps the boroughs whose codes start with `E09`, rounds coordinates to 4 decimal places, and multiplies longitudes by cos(51.5°) so a flat projection keeps London's proportions.

To update after new boundaries are published, download the BSC GeoJSON for all UK districts from the ONS Open Geography Portal and run the command above.
