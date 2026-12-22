import { applySufixFilter, SUFIX_DEFAULTS, sufixFilter } from "@iso-engine/asset/sufix.ts";

// ------------------------------------------------------------
// COLOR FILTER FUNCTION
// ------------------------------------------------------------

/*
import {
  Canvas,
  CanvasRenderingContext2D,
  createCanvas,
  ImageData,
} from "jsr:@gfx/canvas@0.5.6";
import { log } from "@iso-engine/core/log.ts";
*/

type CanvasType = OffscreenCanvas;

function createCanvas(width: number, height: number) {
  return new OffscreenCanvas(width, height);
}
// OffscreenCanvasRenderingContext2D;

export const RANGE_HEIGHT = [...Array(8)].map((_, x) => x * .5);
export const RANGE_HUE = [...Array(36)].map((_, x) => x * 10);
export const RANGE_SATURATION = [...Array(50)].map((_, x) => x * 5 + 5);
export const RANGE_BRIGHTNESS = [...Array(50)].map((_, x) => x * 5 + 5);
export const RANGE_CONTRAST = [...Array(50)].map((_, x) => x * 5 + 5);
export const RANGE_INVERT = [0, 1];
export const RANGE_SHADOW = [
  "",
  " drop-shadow(-3px -3px 3px #FFF) drop-shadow(3px -3px 3px #FFF)",
  " drop-shadow(-3px -3px 5px #FFF) drop-shadow(3px -3px 5px #FFF)",
  " drop-shadow(-3px -3px 8px #FFF) drop-shadow(3px -3px 8px #FFF)",
];

export interface CanvaEffectConf {
  hue: number;
  saturation: number;
  brightness: number;
  contrast: number;
}
export interface CanvaEffectConfEtl {
  hue: number;
  saturation: number;
  brightness: number;
  contrast: number;
}

export const CANVAS_FILTER_DEFAULT_IDX = SUFIX_DEFAULTS;

export const canvasFilterIdxToValue = (
  conf: CanvaEffectConf,
): CanvaEffectConfEtl => {
  return {
    hue: RANGE_HUE[conf.hue],
    contrast: RANGE_CONTRAST[conf.contrast],
    saturation: RANGE_SATURATION[conf.saturation],
    brightness: RANGE_BRIGHTNESS[conf.brightness],
  };
};

export const canvasFilterValueToStr = (conf: CanvaEffectConf) => {
  return "" +
    (conf.hue != 0 ? `_H${conf.hue}` : "") +
    (conf.contrast != 100 ? `_C${conf.contrast}` : "") +
    (conf.saturation != 100 ? `_S${conf.saturation}` : "") +
    (conf.brightness != 100 ? `_B${conf.brightness}` : "");
};

/** The game's reading of a key's `#…` part: `@iso-engine/asset/sufix.ts` (shared with the tools' previews). */
export const canvasFilterStrToValue = (str: string): CanvaEffectConf => sufixFilter(str);

// ------------------------

/** The colour variation of `source` (null: nothing to change). The pixel transform is the engine's. */
export const colorVariation = (
  source: CanvasType,
  cFilter: CanvaEffectConf,
) => {
  if (!source) return null;
  const ctx = source.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  const imageData = ctx.getImageData(0, 0, source.width, source.height);
  if (!applySufixFilter(imageData.data, cFilter)) return null;
  const canvasN = createCanvas(source.width, source.height);
  const ctxN = canvasN.getContext("2d");
  if (!ctxN) return null;
  ctxN.putImageData(imageData, 0, 0);
  return canvasN;
};

function __applyInvertColors(imageData: ImageData) {
  const pixels = imageData.data;

  for (let i = 0; i < pixels.length; i += 4) {
    pixels[i] = 255 - pixels[i]; // Red
    pixels[i + 1] = 255 - pixels[i + 1]; // Green
    pixels[i + 2] = 255 - pixels[i + 2]; // Blue
    // Keep alpha channel unchanged
  }

  return imageData;
}

function __applyDropShadow(
  imageData: ImageData,
  shadowOffsetX: number,
  shadowOffsetY: number,
  shadowBlur: number,
  shadowColor: number[],
) {
  const { width, height, data } = imageData;
  const shadowData = new Uint8ClampedArray(data);

  /*
  // Function to blend two colors
  function blendColors(topColor: number, bottomColor: number) {
    const alpha = topColor / 255;
    return Math.round(topColor + (bottomColor - topColor) * alpha);
  }
  */
  // Apply drop shadow
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const index = (y * width + x) * 4;
      const alpha = data[index + 3];

      // Calculate shadow position
      const shadowX = x + shadowOffsetX;
      const shadowY = y + shadowOffsetY;

      // Check if shadow pixel is within bounds
      if (shadowX >= 0 && shadowX < width && shadowY >= 0 && shadowY < height) {
        const shadowIndex = (shadowY * width + shadowX) * 4;

        // Blend shadow color with existing pixel color
        for (let i = 0; i < 3; i++) {
          shadowData[shadowIndex + i] = shadowColor[i];
        }
        shadowData[shadowIndex + 3] = alpha; // Preserve original alpha
      }
    }
  }

  // Apply blur to the shadow
  const blurredImageData = __applyBlur(
    data,
    width,
    height,
    shadowBlur,
  );
  // Merge blurred shadow with original image
  for (let i = 0; i < data.length; i += 4) {
    const shadowAlpha = blurredImageData.data[i + 3];
    const alpha = data[i + 3];
    if (alpha == 0 && shadowAlpha != 0) {
      for (let j = 0; j < 4; j++) {
        data[i + j] = blurredImageData.data[i + j];
      }
    }
  }

  return imageData;
}

function __applyBlur(
  imageData: Uint8ClampedArray,
  width: number,
  height: number,
  blurRadius: number,
) {
  // Gaussian kernel generation function
  function generateGaussianKernel(sigma: number) {
    const size = Math.ceil(sigma * 3) * 2 + 1;
    const kernel = new Array(size);
    const sigma22 = 2 * sigma * sigma;
    const sqrtPiSigma2 = Math.sqrt(Math.PI * sigma22);

    let sum = 0;
    for (
      let y = -Math.floor(size / 2), i = 0;
      y <= Math.floor(size / 2);
      y++, i++
    ) {
      kernel[i] = Math.exp(-y * y / sigma22) / sqrtPiSigma2;
      sum += kernel[i];
    }

    // Normalize the kernel
    for (let i = 0; i < size; i++) {
      kernel[i] /= sum;
    }

    return kernel;
  }

  // Convolution function to apply kernel
  function convolve(
    kernel: number[],
    src: Uint8ClampedArray,
    dst: Uint8ClampedArray,
    width: number,
    height: number,
  ) {
    const half = Math.floor(kernel.length / 2);

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        let r = 0, g = 0, b = 0, a = 0;

        for (let i = -half; i <= half; i++) {
          const index = (y * width + Math.min(Math.max(x + i, 0), width - 1)) *
            4;
          const weight = kernel[i + half];

          r += src[index] * weight;
          g += src[index + 1] * weight;
          b += src[index + 2] * weight;
          a += src[index + 3] * weight;
        }

        const pixelIndex = (y * width + x) * 4;
        dst[pixelIndex] = Math.round(r);
        dst[pixelIndex + 1] = Math.round(g);
        dst[pixelIndex + 2] = Math.round(b);
        dst[pixelIndex + 3] = Math.round(a);
      }
    }
  }

  // Generate Gaussian kernel
  const kernel = generateGaussianKernel(blurRadius);

  // Clone the original image data
  const blurredData = new Uint8ClampedArray(imageData);

  // Apply horizontal blur
  convolve(kernel, imageData, blurredData, width, height);

  // Apply vertical blur
  convolve(kernel, blurredData, imageData, height, width);

  return { data: imageData };
}

// -------------------------
