// A small mark on the maps for where the donkeycorn is, and only once it is hers: a white head with a horn, and a thin rim in the colors of the ring.
const RIM = ['#ff7a8a', '#ffb45e', '#f3e36a', '#7fd98c', '#6cc4f0', '#a58bf0', '#ff7a8a'];
/** x, y: where, r: how big, in pixels of the canvas. */
export function hornMark(g, x, y, r) {
  g.save(); g.translate(x, y); g.lineJoin = g.lineCap = 'round'; let rim = '#e58fc4'; if (g.createConicGradient) { rim = g.createConicGradient(-Math.PI / 2, 0, 0); RIM.forEach((c, i) => rim.addColorStop(i / (RIM.length - 1), c)); }
  const horn = () => { g.beginPath(); g.moveTo(r * 1.15, -r * 2.25); g.lineTo(r * 1.0, -r * 0.45); g.lineTo(-r * 0.05, -r * 0.95); g.closePath(); }, head = () => { g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); };
  g.strokeStyle = '#2f2438'; g.lineWidth = r * 0.95; head(); g.stroke(); g.lineWidth = r * 0.42; horn(); g.stroke(); g.fillStyle = '#fff2c4'; g.fill(); head(); g.fillStyle = '#ffffff'; g.fill(); g.strokeStyle = rim; g.lineWidth = r * 0.52; g.stroke(); g.restore();
}
