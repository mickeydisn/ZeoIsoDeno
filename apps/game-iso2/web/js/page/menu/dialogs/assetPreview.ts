/** The "_NE" pictures of the assets, put in the lines of a list. */
import type { ScreenMessageHandler } from "../../screen/index.ts";

/** One loader for each list: it frees the address of the picture loaded before. */
export function assetPreviewLoader(handler: ScreenMessageHandler): (item: Element, imageName: string) => void {
  let currentBlobUrl: string | null = null;

  return (item, imageName) => {
    handler.sendMessageWithResponse({
      action: "getAsset",
      assetId: imageName + "_NE",
    }).then((data: any) => {
      const newUrl = data?.result?.blobUrl;
      if (!newUrl) return;

      const img = new Image();
      img.onload = () => {
        if (currentBlobUrl) URL.revokeObjectURL(currentBlobUrl);
        currentBlobUrl = newUrl;
      };
      img.src = newUrl;
      img.classList.add("asset-preview-img");
      item.innerHTML = "";
      item.appendChild(img);
    });
  };
}
