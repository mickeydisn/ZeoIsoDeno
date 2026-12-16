/** The asset placed by place_asset, set by `setActiveAsset` / `getAsset`. */
export class AssetState {
  private activeAssetId: string | null = null;

  setActiveAssetId(assetId: string): void {
    this.activeAssetId = assetId;
  }

  getActiveAssetId(): string | null {
    return this.activeAssetId;
  }
}
