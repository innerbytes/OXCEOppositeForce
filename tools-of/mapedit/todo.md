# Backlog

## Base editor functionality

- [ ] Visualize spawn points and their inspector
  - each spawn point displays as its own colored cursor with id number
  - clicking on it shows inspector panel with id and other editor properties (connections, etc). Beware here to show the OXCE supported properties, not limit to the vanilla editor ones.
- [ ] Visualize the nav nodes and their inspector
  - can show connections lines. Can be toggled on and off
  - for the sides connection lines the NWSE directions should be indicated too for each fragment. Make sure the arrow keys navigation matches the indicated directions.
- [ ] Add custom spawn points and edit their properties
  - those spawn points show with different colors and can be edited
  - node connections editing for the custom spawn points is not needed
  - some additional visual indication for large unit spawn points on where the placement would happen
  - validations (valid placement and path), make sure the spawn point will work ok with OXCE rules.
- [ ] Saving and integration with the rule engine
  - add a system to bound the save data to the mod rule file, so it automatically loads the correct rul files with custom spawn points and saves to it
  - might be good idea to add snapshot tests against spawn-point related OXCE cpp files. So if they change in future, the editor logic can be checked.
  - simplifying the OXCE-OF cpp rules to support the new system for custom spawn points

## Extend spawn points with unit types and finalization

- [ ] Add unit type support
- [ ] Use our scanning samples to test the system

## Finalizing and providing the needed spawn points on fragments

- editor helps to evaluate how many spawn points we need and if we gained necessary counts for all the possible fragments combinations
