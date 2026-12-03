import type { AudioManager } from './audio';
import type { AvatarSpec } from './avatar';
import type { BuildingId, MaterialId, WorkshopId } from './ids';
import type { ItemFormat } from './items';
import type { PlannedRequest } from './planner';
import type { TaskRunner } from './runner';
import type { StrandId } from './strands';
/**
 * `shared` must not import React (02 §2), so the lazily loaded component type is a parameter.
 * apps/web uses `WorkshopDefinition<React.ComponentType<WorkshopProps>>`.
 */
export interface WorkshopDefinition<TComponent = unknown> {
    id: WorkshopId;
    name: string;
    formats: ItemFormat[];
    strands: StrandId[];
    building: BuildingId;
    produces: MaterialId[];
    load: () => Promise<{
        default: TComponent;
    }>;
}
export type WorkshopExitReason = 'completed' | 'child-exit' | 'wind-down';
export interface WorkshopProps {
    request: PlannedRequest;
    runner: TaskRunner;
    avatar: AvatarSpec;
    audio: AudioManager;
    onExit(reason: 'completed' | 'child-exit' | 'wind-down'): void;
}
//# sourceMappingURL=workshop.d.ts.map