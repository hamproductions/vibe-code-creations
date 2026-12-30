// The covers are kept as shapes in the coordinates of the photo, never as a picture of the screen. So a phone that is
// turned, a page that moves and Undo cannot shift, blur or lose them. Every step holds all covers of that moment.
export default function createHistory() {
  let steps = [[]];
  const covers = () => steps[steps.length - 1];
  return {
    covers,
    add(...shapes) {
      if (shapes.length) steps.push([...covers(), ...shapes]);
    },
    remove(shape) {
      steps.push(covers().filter((other) => other !== shape));
    },
    // `sameStep` belongs to a key that is held down: Undo takes back the whole way.
    replace(shape, changed, sameStep) {
      const next = covers().map((other) => (other === shape ? changed : other));
      if (sameStep) steps[steps.length - 1] = next;
      else steps.push(next);
    },
    clear() {
      if (covers().length) steps.push([]);
    },
    undo() {
      if (steps.length > 1) steps.pop();
    },
    canUndo: () => steps.length > 1,
    reset() {
      steps = [[]];
    }
  };
}

export const rectanglesOf = (covers) => covers.filter(({ kind }) => kind === "rectangle");

// Draws what brush, eraser and face search have marked. `scale` leads from the photo to the canvas.
export function paintBrush(ctx, covers, scale, left = 0, top = 0) {
  for (const cover of covers) {
    if (cover.kind === "rectangle") continue;
    ctx.save();
    ctx.globalCompositeOperation = cover.erase ? "destination-out" : "source-over";
    ctx.fillStyle = "rgb(0, 123, 255)";
    ctx.strokeStyle = "rgb(0, 123, 255)";
    const points = cover.points.map(([x, y]) => [x * scale - left, y * scale - top]);
    ctx.beginPath();
    ctx.arc(points[0][0], points[0][1], (cover.size * scale) / 2, 0, Math.PI * 2);
    ctx.fill();
    if (points.length > 1) {
      ctx.lineWidth = cover.size * scale;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(points[0][0], points[0][1]);
      for (const [x, y] of points.slice(1)) ctx.lineTo(x, y);
      ctx.stroke();
    }
    ctx.restore();
  }
}
