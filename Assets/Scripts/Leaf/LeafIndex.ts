// LeafIndex.ts — registers the Room Mix LEAF scenarios (one per done criterion).
// Attached to a root "LeafIndex" SceneObject in the scene.

import {scenariosIndex} from "Leaf.lspkg/Scenarios/decorator/ScenarioIndexDecorator"
import {ScenarioMetadata} from "Leaf.lspkg/Scenarios/scenario/ScenarioMetadata"

import {RoomMixC1AllPlayScenario} from "./RoomMixC1AllPlayScenario"
import {RoomMixC2DragStaysScenario} from "./RoomMixC2DragStaysScenario"
import {RoomMixC3DistanceVolumeScenario} from "./RoomMixC3DistanceVolumeScenario"
import {RoomMixC4AimAndPulseScenario} from "./RoomMixC4AimAndPulseScenario"
import {RoomMixC5GatherScenario} from "./RoomMixC5GatherScenario"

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
  ]
}
