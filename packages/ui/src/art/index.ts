// Art kit (05 §11, U02): SVG React components parameterised by state, painted with the design
// tokens. See README.md for the conventions and the "Art Gallery" Storybook for every piece.
// Styles: import "@number-island/ui/art.css" after theme.css (idle loops).

export * from './buildings';
export * from './characters';
export { type ArtProps, ArtSvg, type ArtSvgProps } from './core/ArtSvg';
// What a picture really draws (its shapes and their strokes), for fitting it to a place.
export { inkBox } from './core/inkBox';
export { hashSeed, paint, SHADE_OF, STROKE, seededRandom } from './core/paint';
export {
  BUILDING_STAGES,
  type BuildingArt,
  type BuildingArtProps,
  type BuildingStage,
  type ItemArt,
} from './core/types';
export * from './decor';
export * from './effects';
export * from './guides';
export {
  type Box,
  gridToScene,
  HALO_REACH,
  HORIZON_Y,
  ISLAND_LAYOUT,
  landCrop,
  landLoops,
  landPlots,
  type OrganicOptions,
  organicPath,
  type Point as ScenePoint,
  plotBox,
  plotCenter,
  plotKey,
  roadLayout,
  roundedPath,
  SCENE_H,
  SCENE_W,
  type StonePlacement,
  smoothPath,
  TERRAIN_KINDS,
  type TerrainKind,
  terrainOf,
  traceOutline,
} from './island/geometry';
export { IslandLand, type IslandLandProps } from './island/IslandLand';
export {
  CAMERA_MAX_Y,
  clampCamera,
  IslandScene,
  type IslandSceneProps,
  islandRoadPlan,
  PARALLAX,
  roadMarkBoxes,
} from './island/IslandScene';
export { NumberedRoad, type NumberedRoadProps } from './island/NumberedRoad';
export { PlotMarker, type PlotMarkerProps, type PlotMarkerState } from './island/PlotMarker';
export {
  type Blocked,
  type DetailItem,
  PlotDetail,
  plotDetailItems,
} from './island/plotDetail';
export {
  ROAD_STONE_SCALE,
  ROAD_STONE_STATES,
  RoadStone,
  RoadStoneMark,
  type RoadStoneMarkProps,
  type RoadStoneProps,
  type RoadStoneState,
  roadStoneBox,
  STONE_NUMERAL,
  type StoneExtent,
  stoneExtent,
  stoneMetrics,
} from './island/RoadStone';
export {
  boxesTouch,
  MAP_STONE_SCALE,
  NEXT_HIT_RADIUS,
  type PlannedStone,
  planRoad,
  type RoadBead,
  type RoadPlan,
  type RoadPlanInput,
  type RoadSign,
  roadFootprint,
  roadShape,
  SIGN_NUMERAL,
  STONE_CLEARANCE,
} from './island/roadPlan';
export { Sea, type SeaProps } from './island/Sea';
export { CLOUD_BANK_RISE, Cloud, Sky, type SkyProps } from './island/Sky';
export { SunsetShore } from './island/SunsetShore';
export {
  TerrainTile,
  type TerrainTileProps,
  TILE_KINDS,
  type TileKind,
} from './island/TerrainTile';
export {
  GiftParcelArt,
  type GiftParcelArtProps,
  TREAT_DESIGN,
  TreasureChestArt,
  type TreasureChestArtProps,
} from './island/HomeTreats';
export {
  JAR_DESIGN,
  JAR_MAX_PLACES,
  WeeklyJarArt,
  type WeeklyJarArtProps,
} from './island/WeeklyJar';
export { WelcomeIsland, type WelcomeIslandProps } from './island/WelcomeIsland';
export { ShoreSky } from './island/WorkshopShore';
export * from './materials';
export {
  type ArtGroup,
  artIds,
  buildingArtFor,
  decorArtFor,
  lookupArt,
  materialArtFor,
  registeredArt,
} from './registry';
