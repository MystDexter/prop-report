# Borough outlines

`london-boroughs.json` holds simplified outlines of the 33 London boroughs, one feature per borough with a `borough` property that matches the ONS borough names.

- Source: `london_boroughs.geojson` from the [radoi90/housequest-data](https://github.com/radoi90/housequest-data) repository on GitHub, itself derived from public London borough boundaries.
- Processing: simplified with shapely (`simplify(0.0006, preserve_topology=True)`), coordinates rounded to 4 decimal places, and longitudes multiplied by cos(51.5°) so a flat projection keeps London's proportions.

Before publishing widely, consider swapping in the ONS Open Geography Portal "Local Authority Districts" boundaries (Open Government Licence) to have an authoritative, clearly licensed source.
