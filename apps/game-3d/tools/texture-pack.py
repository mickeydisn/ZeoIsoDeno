"""
Builds the texture pack of the buildings from 2 x 2 grids of pictures (textures-1.png ...), each
quarter one material, the quarters separated by a magenta line. Each quarter is cut out, its
lighting flattened, made tileable, neutralised (the game's palette tints it) and its relief
(normal) and occlusion are guessed from the luminance.

  python texture-pack.py <folder of the grids> [out folder]
  python texture-pack.py --demo <folder>      writes noise grids of the same form there, to test

Needs Pillow and numpy (Pillow is already used by cut-icons.py).
"""
import json, pathlib, sys
import numpy as np
from PIL import Image

HERE = pathlib.Path(__file__).parent
CONF = json.loads((HERE / "texture-pack.json").read_text(encoding="utf-8"))
SIZE = CONF["size"]
COLS = 4  # layers side by side: one column of 36 would pass the largest picture WebP can hold
TRIM = 10  # pixels dropped round each quarter: the magenta line and its halo


def quarters(img):
    w, h = img.size
    for j in range(2):
        for i in range(2):
            yield img.crop((i * w // 2 + TRIM, j * h // 2 + TRIM, (i + 1) * w // 2 - TRIM, (j + 1) * h // 2 - TRIM))


def blur(a, radius):
    """A wrapping gaussian blur, by Fourier."""
    fy, fx = np.fft.fftfreq(a.shape[0])[:, None], np.fft.fftfreq(a.shape[1])[None, :]
    g = np.exp(-2 * (np.pi * radius) ** 2 * (fx ** 2 + fy ** 2))
    return np.real(np.fft.ifft2(np.fft.fft2(a) * g))


def tileable(a):
    """Lays the picture, moved by half, over its own borders through a ragged mask: no seam, no mirror."""
    n = a.shape[0]
    moved = np.roll(a, (n // 2, n // 2), (0, 1))
    x = np.abs(np.linspace(-1, 1, n))
    edge = np.maximum(x[None, :], x[:, None])  # 0 in the middle, 1 on the border
    rag = blur(np.random.RandomState(7).rand(n, n), 9)
    rag = (rag - rag.mean()) / rag.std()
    # near the border, the moved picture (continuous there); in the middle, the picture itself
    w = np.clip((edge + 0.06 * rag - 0.66) / 0.22, 0, 1)[..., None]
    out = a * (1 - w) + moved * w
    # the moved picture has its own seams in its middle cross: fill them with the unmoved one
    cross = np.minimum(x[None, :], x[:, None])
    k = (np.clip((0.12 + 0.03 * rag - cross) / 0.08, 0, 1) * np.clip(w[..., 0] * 2, 0, 1))[..., None]
    other = np.roll(a, (n // 4 + 3, n // 4 + 3), (0, 1))
    return out * (1 - k) + other * k


def prepare(quarter, conf):
    a = np.asarray(quarter.convert("RGB").resize((SIZE, SIZE), Image.LANCZOS), dtype=np.float64) / 255
    lum = a @ [0.299, 0.587, 0.114]
    # flatten the large differences of light
    a = a * (lum.mean() / np.maximum(blur(lum, SIZE / 8), 0.02))[..., None]
    a = tileable(a)
    lum = a @ [0.299, 0.587, 0.114]
    mean = lum.mean()
    # neutralised: mid grey on average, a part of its own hue kept
    own = a / np.maximum(lum, 0.02)[..., None]
    grey = np.clip(0.5 + (lum - mean) / max(mean, 0.05) * 0.5 * conf["contrast"], 0.04, 1)
    albedo = np.clip(grey[..., None] * (1 + (own - 1) * conf["color"]), 0, 1)
    # relief: the luminance as a height
    height = blur(lum, 1.0) - blur(lum, 24)
    height /= max(height.std(), 1e-4)
    gx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) * 0.5 * conf["relief"]
    gy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) * 0.5 * conf["relief"]
    length = np.sqrt(gx ** 2 + gy ** 2 + 1)
    occlusion = np.clip(1 + (blur(height, 1) - blur(height, 8)) * 0.3, 0.35, 1)
    data = np.stack([-gx / length * 0.5 + 0.5, gy / length * 0.5 + 0.5, occlusion], -1)
    return albedo, data


def build(src, out):
    layers, albedos, datas = [], [], []
    for n, ids in enumerate(CONF["grids"], 1):
        path = next((q for q in (src / f"textures-{n}.png", src / f"textures-{n}.jpg") if q.exists()), None)
        if not path:
            print(f"missing textures-{n}: {', '.join(ids)} keep the drawn pattern")
            continue
        for name, quarter in zip(ids, quarters(Image.open(path))):
            conf = {**CONF["defaults"], **CONF["layers"].get(name, {})}
            albedo, data = prepare(quarter, conf)
            layers.append({"id": name, "scale": conf["scale"]})
            albedos.append(albedo)
            datas.append(data)
    if not layers:
        sys.exit("no picture found")
    out.mkdir(parents=True, exist_ok=True)
    for file, stack, quality in (("albedo.webp", albedos, 72), ("relief.webp", datas, 62)):
        rows = -(-len(stack) // COLS)
        atlas = np.zeros((rows * SIZE, COLS * SIZE, 3))
        for i, layer in enumerate(stack):
            y, x = i // COLS * SIZE, i % COLS * SIZE
            atlas[y:y + SIZE, x:x + SIZE] = layer
        Image.fromarray((atlas * 255).astype(np.uint8)).save(out / file, quality=quality, method=6)
    kinds = {kind: i for kind, name in CONF["kinds"].items() for i, l in enumerate(layers) if l["id"] == name}
    (out / "pack.json").write_text(json.dumps({"size": SIZE, "cols": COLS, "layers": layers, "kinds": kinds}), encoding="utf-8")
    total = sum(f.stat().st_size for f in out.glob("*.webp"))
    print(f"{len(layers)} layers, {total / 1e6:.2f} MB in {out}")
    if total > 8e6:
        sys.exit("over 8 MB")


def demo(folder):
    """Noise grids of the same form as the painted ones."""
    folder.mkdir(parents=True, exist_ok=True)
    rnd = np.random.RandomState(1)
    for n in range(1, len(CONF["grids"]) + 1):
        img = np.zeros((1024, 1024, 3))
        for k, (j, i) in enumerate(((0, 0), (0, 1), (1, 0), (1, 1))):
            coarse = blur(rnd.rand(512, 512), 6 + 3 * k)
            streak = blur(np.repeat(rnd.rand(1, 512), 512, 0), 2 + k)
            v = (coarse - coarse.mean()) / coarse.std() * 0.1 + (streak - 0.5) * 0.3 + (rnd.rand(512, 512) - 0.5) * 0.15
            img[j * 512:(j + 1) * 512, i * 512:(i + 1) * 512] = np.clip(v[..., None] + [0.45, 0.36, 0.28], 0, 1)
        img[509:515, :] = img[:, 509:515] = [1, 0, 1]
        Image.fromarray((img * 255).astype(np.uint8)).save(folder / f"textures-{n}.png")


if __name__ == "__main__":
    if sys.argv[1] == "--demo":
        demo(pathlib.Path(sys.argv[2]))
    else:
        build(pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2] if len(sys.argv) > 2 else HERE.parent / "web" / "textures"))
