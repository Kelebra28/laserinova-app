/** Material y medidas de un producto del catálogo, tal como el bot se los puede decir al cliente. */
export function productSpecs(p: { provider: string | null; material: string | null; measurements: string | null }) {
  // En Promoopcion `measurements` sale de package.dimensions (el empaque, no el artículo): no se le dice al cliente.
  const medidas = p.provider === 'Promoopcion' ? '' : p.measurements?.trim();
  return {
    material: p.material?.trim() || null,
    medidas: medidas || null,
  };
}

/** Renglones para el pie de una foto; omite el dato que no exista. */
export function productSpecsLines(p: Parameters<typeof productSpecs>[0]): string[] {
  const { material, medidas } = productSpecs(p);
  return [
    ...(material ? [`🧱 Material: ${material}`] : []),
    ...(medidas ? [`📏 Medidas: ${medidas}`] : []),
  ];
}
