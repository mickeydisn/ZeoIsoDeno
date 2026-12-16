/** The building grown by place_building, set by the menu. */
export class BuildingState {
  private activeBuildingConfigId: string = "lab_pipe_a"; // a buildingConfigRegistry id
  private buildingGrowLoop: number = 20;

  setBuildingConfig(id: string): void {
    this.activeBuildingConfigId = id;
  }

  getBuildingConfigId(): string {
    return this.activeBuildingConfigId;
  }

  setBuildingParams(growLoop: number): void {
    this.buildingGrowLoop = growLoop;
  }

  getBuildingParams(): { growLoop: number } {
    return {
      growLoop: this.buildingGrowLoop,
    };
  }
}
