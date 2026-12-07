// LeafIndex.ts — registers the Room Mix LEAF scenarios (one per done criterion).
// Attached to a root "LeafIndex" SceneObject in the scene.

import {scenariosIndex} from "Leaf.lspkg/Scenarios/decorator/ScenarioIndexDecorator"
import {ScenarioMetadata} from "Leaf.lspkg/Scenarios/scenario/ScenarioMetadata"

import {RoomMixC1AllPlayScenario} from "./RoomMixC1AllPlayScenario"
import {RoomMixC2DragStaysScenario} from "./RoomMixC2DragStaysScenario"
import {RoomMixC3DistanceVolumeScenario} from "./RoomMixC3DistanceVolumeScenario"
import {RoomMixC4AimAndPulseScenario} from "./RoomMixC4AimAndPulseScenario"
import {RoomMixC5GatherScenario} from "./RoomMixC5GatherScenario"
import {RoomMixC7PerPartPulseScenario} from "./RoomMixC7PerPartPulseScenario"
import {RoomMixC8LabelFollowsOrbScenario} from "./RoomMixC8LabelFollowsOrbScenario"
import {RoomMixC9HuesAndHoverScenario} from "./RoomMixC9HuesAndHoverScenario"
import {RoomMixC10ManipFlagsScenario} from "./RoomMixC10ManipFlagsScenario"
import {RoomMixC11SpatialAudioScenario} from "./RoomMixC11SpatialAudioScenario"
import {RoomMixC12StemsInTimeScenario} from "./RoomMixC12StemsInTimeScenario"
import {RoomMixC14RayHitsOrbFirstScenario} from "./RoomMixC14RayHitsOrbFirstScenario"

@component
export class LeafIndex extends BaseScriptComponent {
  @scenariosIndex
  static scenariosIndex: ScenarioMetadata[] = [
    {
      id: "roommix-c1-all-play",
      typename: RoomMixC1AllPlayScenario.getTypeName(),
    },
    {
      id: "roommix-c2-drag-stays",
      typename: RoomMixC2DragStaysScenario.getTypeName(),
    },
    {
      id: "roommix-c3-distance-volume",
      typename: RoomMixC3DistanceVolumeScenario.getTypeName(),
    },
    {
      id: "roommix-c4-aim-and-pulse",
      typename: RoomMixC4AimAndPulseScenario.getTypeName(),
    },
    {
      id: "roommix-c5-gather",
      typename: RoomMixC5GatherScenario.getTypeName(),
    },
    {
      id: "roommix-c7-per-part-pulse",
      typename: RoomMixC7PerPartPulseScenario.getTypeName(),
    },
    {
      id: "roommix-c8-label-follows-orb",
      typename: RoomMixC8LabelFollowsOrbScenario.getTypeName(),
    },
    {
      id: "roommix-c9-hues-and-hover",
      typename: RoomMixC9HuesAndHoverScenario.getTypeName(),
    },
    {
      id: "roommix-c10-manip-flags",
      typename: RoomMixC10ManipFlagsScenario.getTypeName(),
    },
    {
      id: "roommix-c11-spatial-audio",
      typename: RoomMixC11SpatialAudioScenario.getTypeName(),
    },
    {
      id: "roommix-c12-stems-in-time",
      typename: RoomMixC12StemsInTimeScenario.getTypeName(),
    },
    {
      id: "roommix-c14-ray-hits-orb-first",
      typename: RoomMixC14RayHitsOrbFirstScenario.getTypeName(),
    },
  ]
}
