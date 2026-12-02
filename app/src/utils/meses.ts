/**
 * «2026-10-20» → «20 oct 2026» (o «oct 2026» sin día). `meses` son las abreviaturas del idioma
 * de la interfaz (`t.meses`).
 */
export function fechaCorta(iso: string, meses: readonly string[], conDia = true) {
  const [anio, mes, dia] = iso.split('-').map(Number);
  const texto = `${meses[mes - 1]} ${anio}`;
  return conDia ? `${dia} ${texto}` : texto;
}

/** Fecha ISO de hace `n` meses respecto a `hasta` (YYYY-MM-DD). */
export function haceMeses(hasta: string, n: number) {
  const [anio, mes, dia] = hasta.split('-').map(Number);
  return new Date(Date.UTC(anio, mes - 1 - n, dia)).toISOString().slice(0, 10);
}
