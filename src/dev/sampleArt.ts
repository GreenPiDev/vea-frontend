// DEV ONLY — abstract stand-in paintings drawn on a canvas, so the dev rooms need no image files or backend.

function random(seed: number) {
  let s = seed * 7919;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

export function paintSample(seed: number, aspect: number): string {
  const height = 768;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(height * aspect);
  canvas.height = height;
  const c = canvas.getContext("2d")!;
  const r = random(seed);
  const hue = r() * 360;
  c.fillStyle = `hsl(${hue} 60% 42%)`;
  c.fillRect(0, 0, canvas.width, height);
  for (let i = 0; i < 70; i++) {
    c.fillStyle = `hsl(${hue + (r() - 0.5) * 190} ${50 + r() * 45}% ${18 + r() * 58}% / ${0.45 + r() * 0.5})`;
    c.save();
    c.translate(r() * canvas.width, r() * height);
    c.rotate(r() * Math.PI);
    const size = 30 + r() * 190;
    c.beginPath();
    if (r() > 0.5) c.ellipse(0, 0, size, size * (0.25 + r() * 0.75), 0, 0, Math.PI * 2);
    else c.rect(-size, -size / 5, size * 2, size / 2.5);
    c.fill();
    c.restore();
  }
  return canvas.toDataURL("image/jpeg", 0.9);
}
